#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if [ -d "/Library/Java/JavaVirtualMachines/jdk-21.jdk/Contents/Home" ]; then
  export JAVA_HOME="/Library/Java/JavaVirtualMachines/jdk-21.jdk/Contents/Home"
  export PATH="$JAVA_HOME/bin:$PATH"
fi

if [ -d "/opt/homebrew/share/android-commandlinetools" ]; then
  export ANDROID_HOME="/opt/homebrew/share/android-commandlinetools"
elif [ -d "$HOME/Library/Android/sdk" ]; then
  export ANDROID_HOME="$HOME/Library/Android/sdk"
else
  echo "Installing Android command-line tools via Homebrew..."
  brew install --cask android-commandlinetools
  export ANDROID_HOME="/opt/homebrew/share/android-commandlinetools"
fi

export ANDROID_SDK_ROOT="$ANDROID_HOME"

SDKMANAGER=""
if command -v sdkmanager >/dev/null 2>&1; then
  SDKMANAGER="$(command -v sdkmanager)"
elif [ -x "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" ]; then
  SDKMANAGER="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
elif [ -x "$ANDROID_HOME/bin/sdkmanager" ]; then
  SDKMANAGER="$ANDROID_HOME/bin/sdkmanager"
fi

NDK_VER="27.1.12297006"
if [ -d "$ANDROID_HOME/ndk/$NDK_VER" ] && [ ! -f "$ANDROID_HOME/ndk/$NDK_VER/source.properties" ]; then
  echo "Removing incomplete NDK $NDK_VER folder..."
  rm -rf "$ANDROID_HOME/ndk/$NDK_VER"
fi

if [ -n "$SDKMANAGER" ]; then
  yes | "$SDKMANAGER" --sdk_root="$ANDROID_HOME" --licenses >/dev/null 2>&1 || true
  if [ ! -f "$ANDROID_HOME/ndk/$NDK_VER/source.properties" ] || [ ! -d "$ANDROID_HOME/platform-tools" ]; then
    echo "Installing platform-tools + NDK $NDK_VER (first-time setup, please wait)..."
    "$SDKMANAGER" --sdk_root="$ANDROID_HOME" "platform-tools" "ndk;$NDK_VER"
  fi
fi

echo "Using JAVA_HOME=$JAVA_HOME"
echo "Using ANDROID_HOME=$ANDROID_HOME"

mkdir -p "$HOME/.android"
KS_FILE="$HOME/.android/finley-release.keystore"
KS_ENV="$HOME/.android/finley-keystore.env"
if [ ! -f "$KS_FILE" ] || [ ! -f "$KS_ENV" ]; then
  rm -f "$KS_FILE" "$KS_ENV"
  GEN_PASS="$(openssl rand -hex 16)"
  keytool -genkeypair -v -storetype PKCS12 \
    -keystore "$KS_FILE" -alias finley \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$GEN_PASS" -keypass "$GEN_PASS" \
    -dname "CN=Finley Wealth Tracker, OU=Mobile, O=Finley, L=Bengaluru, S=KA, C=IN"
  cat > "$KS_ENV" <<EOF
FINLEY_STORE_FILE="$KS_FILE"
FINLEY_KEY_ALIAS="finley"
FINLEY_STORE_PASSWORD="$GEN_PASS"
FINLEY_KEY_PASSWORD="$GEN_PASS"
EOF
  chmod 600 "$KS_ENV" "$KS_FILE"
fi
set -a
source "$KS_ENV"
set +a

npx expo prebuild --platform android --clean --no-install

cd android
chmod +x gradlew
./gradlew assembleRelease bundleRelease

APK_SRC="app/build/outputs/apk/release/app-release.apk"
AAB_SRC="app/build/outputs/bundle/release/app-release.aab"
cp "$APK_SRC" "$HOME/Downloads/finley.apk"
cp "$AAB_SRC" "$HOME/Downloads/finley-playstore.aab"

echo ""
echo "Signed Play-Store-ready APK + AAB built successfully!"
echo "1) Direct APK (phone install): $HOME/Downloads/finley.apk"
echo "2) Google Play Store AAB:      $HOME/Downloads/finley-playstore.aab"
echo "3) Signing keystore (keep safe): $KS_FILE"
