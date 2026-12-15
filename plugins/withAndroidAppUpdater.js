const fs = require('node:fs');
const path = require('node:path');
const { withAndroidManifest, withDangerousMod, withMainApplication } = require('expo/config-plugins');

function updaterModuleSource(pkg) {
  return `package ${pkg}

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.BufferedInputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class FinleyUpdaterModule(private val reactCtx: ReactApplicationContext) : ReactContextBaseJavaModule(reactCtx) {
  private val executor = Executors.newSingleThreadExecutor()

  override fun getName(): String = "FinleyUpdater"

  @ReactMethod
  fun addListener(eventName: String) {}

  @ReactMethod
  fun removeListeners(count: Int) {}

  private fun emitProgress(phase: String, progress: Int, downloaded: Long, total: Long, message: String = "") {
    try {
      val map = Arguments.createMap().apply {
        putString("phase", phase)
        putInt("progress", progress)
        putDouble("downloadedBytes", downloaded.toDouble())
        putDouble("totalBytes", total.toDouble())
        putString("message", message)
      }
      reactCtx
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("finleyApkProgress", map)
    } catch (_: Exception) {}
  }

  @ReactMethod
  fun canRequestPackageInstalls(promise: Promise) {
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        promise.resolve(reactCtx.packageManager.canRequestPackageInstalls())
      } else {
        promise.resolve(true)
      }
    } catch (_: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun openInstallPermissionSettings(promise: Promise) {
    try {
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
          data = Uri.parse("package:\${reactCtx.packageName}")
        }
      } else {
        Intent(Settings.ACTION_SECURITY_SETTINGS)
      }
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      reactCtx.startActivity(intent)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("OPEN_SETTINGS_ERR", e.message ?: "Could not open install settings")
    }
  }

  private fun openConnectionFollowingRedirects(rawUrl: String): HttpURLConnection {
    var currentUrl = rawUrl
    var hops = 0
    while (hops < 6) {
      val conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
        instanceFollowRedirects = false
        connectTimeout = 15000
        readTimeout = 30000
        setRequestProperty("User-Agent", "FinleyUpdater/1.0 Android")
      }
      val code = conn.responseCode
      if (code in 300..399) {
        val location = conn.getHeaderField("Location")
        conn.disconnect()
        if (location.isNullOrBlank()) {
          throw IllegalStateException("Redirect without location")
        }
        currentUrl = URL(URL(currentUrl), location).toString()
        hops++
        continue
      }
      return conn
    }
    throw IllegalStateException("Too many redirects while downloading APK")
  }

  @ReactMethod
  fun downloadAndInstallApk(apkUrl: String, promise: Promise) {
    if (apkUrl.isBlank()) {
      promise.reject("INVALID_URL", "APK download URL is missing.")
      return
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !reactCtx.packageManager.canRequestPackageInstalls()) {
      promise.reject("INSTALL_PERMISSION_REQUIRED", "Enable 'Allow from this source' for Finley to install APK updates.")
      return
    }

    executor.execute {
      var conn: HttpURLConnection? = null
      try {
        emitProgress("downloading", 0, 0L, 0L, "Connecting...")
        conn = openConnectionFollowingRedirects(apkUrl.trim())
        val code = conn.responseCode
        if (code < 200 || code >= 300) {
          throw IllegalStateException("Download failed with HTTP \$code")
        }

        val totalBytes = conn.contentLengthLong.coerceAtLeast(0L)
        val updatesDir = File(reactCtx.cacheDir, "updates").apply { mkdirs() }
        val targetFile = File(updatesDir, "finley-update.apk")
        val tmpFile = File(updatesDir, "finley-update.apk.part")
        if (tmpFile.exists()) tmpFile.delete()

        val buf = ByteArray(16 * 1024)
        var downloaded = 0L
        var lastPct = -1

        BufferedInputStream(conn.inputStream).use { input ->
          FileOutputStream(tmpFile).use { output ->
            while (true) {
              val read = input.read(buf)
              if (read == -1) break
              output.write(buf, 0, read)
              downloaded += read
              val pct = if (totalBytes > 0L) ((downloaded * 100L) / totalBytes).toInt().coerceIn(0, 100) else 0
              if (pct != lastPct) {
                lastPct = pct
                emitProgress("downloading", pct, downloaded, totalBytes, "Downloading update...")
              }
            }
          }
        }

        if (!tmpFile.exists() || tmpFile.length() < 100_000L) {
          tmpFile.delete()
          throw IllegalStateException("Downloaded file is not a valid APK package.")
        }

        // Verify APK ZIP magic header ('PK')
        val magic = ByteArray(2)
        tmpFile.inputStream().use { it.read(magic) }
        if (magic[0] != 0x50.toByte() || magic[1] != 0x4B.toByte()) {
          tmpFile.delete()
          throw IllegalStateException("URL returned a webpage instead of an .apk file. Use a direct .apk download link.")
        }

        if (targetFile.exists()) targetFile.delete()
        if (!tmpFile.renameTo(targetFile)) {
          tmpFile.copyTo(targetFile, overwrite = true)
          tmpFile.delete()
        }

        emitProgress("installing", 100, downloaded, downloaded, "Opening Android installer...")
        val authority = "\${reactCtx.packageName}.finleyupdater.fileprovider"
        val apkUri = FileProvider.getUriForFile(reactCtx, authority, targetFile)
        val installIntent = Intent(Intent.ACTION_VIEW).apply {
          setDataAndType(apkUri, "application/vnd.android.package-archive")
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        reactCtx.startActivity(installIntent)
        emitProgress("done", 100, downloaded, downloaded, "Installer launched")
        promise.resolve(true)
      } catch (e: Exception) {
        val msg = e.message ?: "Could not download or launch APK update"
        emitProgress("error", 0, 0L, 0L, msg)
        promise.reject("APK_UPDATE_ERROR", msg)
      } finally {
        conn?.disconnect()
      }
    }
  }
}
`;
}

function updaterPackageSource(pkg) {
  return `package ${pkg}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class FinleyUpdaterPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(FinleyUpdaterModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
`;
}

const FILE_PATHS_XML = `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <cache-path name="finley_updates" path="updates/" />
</paths>
`;

module.exports = function withAndroidAppUpdater(config) {
  config = withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest['uses-permission'] = manifest['uses-permission'] || [];
    const perm = 'android.permission.REQUEST_INSTALL_PACKAGES';
    if (!manifest['uses-permission'].some((p) => p.$?.['android:name'] === perm)) {
      manifest['uses-permission'].push({ $: { 'android:name': perm } });
    }

    const app = manifest.application?.[0];
    if (app) {
      app.provider = app.provider || [];
      const authority = '${applicationId}.finleyupdater.fileprovider';
      const hasProvider = app.provider.some((p) => p.$?.['android:authorities'] === authority);
      if (!hasProvider) {
        app.provider.push({
          $: {
            'android:name': 'androidx.core.content.FileProvider',
            'android:authorities': authority,
            'android:exported': 'false',
            'android:grantUriPermissions': 'true',
          },
          'meta-data': [
            {
              $: {
                'android:name': 'android.support.FILE_PROVIDER_PATHS',
                'android:resource': '@xml/finley_updater_paths',
              },
            },
          ],
        });
      }
    }
    return cfg;
  });

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const pkg = cfg.android?.package || 'com.finley.expensetracker';
      const javaDir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        ...pkg.split('.')
      );
      fs.mkdirSync(javaDir, { recursive: true });
      fs.writeFileSync(path.join(javaDir, 'FinleyUpdaterModule.kt'), updaterModuleSource(pkg));
      fs.writeFileSync(path.join(javaDir, 'FinleyUpdaterPackage.kt'), updaterPackageSource(pkg));

      const xmlDir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
      fs.mkdirSync(xmlDir, { recursive: true });
      fs.writeFileSync(path.join(xmlDir, 'finley_updater_paths.xml'), FILE_PATHS_XML);

      const proguardPath = path.join(cfg.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      if (fs.existsSync(proguardPath)) {
        const currentRules = fs.readFileSync(proguardPath, 'utf8');
        const keepBlock = `\n# FinleyUpdater native bridge\n-keep class ${pkg}.FinleyUpdaterModule { *; }\n-keep class ${pkg}.FinleyUpdaterPackage { *; }\n`;
        if (!currentRules.includes(`${pkg}.FinleyUpdaterModule`)) {
          fs.writeFileSync(proguardPath, `${currentRules}${keepBlock}`);
        }
      }
      return cfg;
    },
  ]);

  config = withMainApplication(config, (cfg) => {
    const pkg = cfg.android?.package || 'com.finley.expensetracker';
    let src = cfg.modResults.contents;
    const importLine = `import ${pkg}.FinleyUpdaterPackage`;
    if (!src.includes(importLine)) {
      src = src.replace(/^(package [^\n]+\n)/, `$1\n${importLine}\n`);
    }
    if (!src.includes('FinleyUpdaterPackage()')) {
      src = src.replace(
        'PackageList(this).packages.apply {',
        'PackageList(this).packages.apply {\n              add(FinleyUpdaterPackage())'
      );
    }
    cfg.modResults.contents = src;
    return cfg;
  });

  return config;
};
