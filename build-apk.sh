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
  if [ ! -f "$ANDROID_HOME/ndk/$NDK_VER/source.properties" ] || [ ! -d "$ANDROID_HOME/platforms/android-37" ]; then
    echo "Installing Android SDK 37 + NDK $NDK_VER (first-time setup, please wait)..."
    "$SDKMANAGER" --sdk_root="$ANDROID_HOME" "platform-tools" "platforms;android-37" "build-tools;37.0.0" "ndk;$NDK_VER"
  fi
fi

echo "Using JAVA_HOME=$JAVA_HOME"
echo "Using ANDROID_HOME=$ANDROID_HOME"

npx expo prebuild --platform android --clean --no-install

cd android
chmod +x gradlew
./gradlew assembleRelease

APK_SRC="app/build/outputs/apk/release/app-release.apk"
cp "$APK_SRC" "$HOME/Downloads/finley.apk"

echo ""
echo "APK built successfully!"
echo "1) Project APK: /Users/aman/expense-tracker/mobile/android/$APK_SRC"
echo "2) Ready to share on WhatsApp: $HOME/Downloads/finley.apk"
