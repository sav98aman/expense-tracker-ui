const fs = require('node:fs');
const path = require('node:path');
const { withAndroidManifest, withDangerousMod, withMainActivity, withMainApplication } = require('expo/config-plugins');

function smsModuleSource(pkg) {
  return `package ${pkg}

import android.Manifest
import android.content.BroadcastReceiver
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Telephony
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

class FinleySmsModule(private val reactCtx: ReactApplicationContext) : ReactContextBaseJavaModule(reactCtx) {
  private var receiver: BroadcastReceiver? = null

  override fun getName(): String = "FinleySms"

  @ReactMethod
  fun addListener(eventName: String) {}

  @ReactMethod
  fun removeListeners(count: Int) {}

  @ReactMethod
  fun readInbox(sinceMs: Double, limit: Int, promise: Promise) {
    val hasPerm = ContextCompat.checkSelfPermission(reactCtx, Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED
    if (!hasPerm) {
      promise.reject("PERMISSION_DENIED", "READ_SMS permission not granted")
      return
    }
    try {
      val result = Arguments.createArray()
      val cursor = reactCtx.contentResolver.query(
        Telephony.Sms.Inbox.CONTENT_URI,
        arrayOf("body", "date"),
        "date >= ?",
        arrayOf(sinceMs.toLong().toString()),
        "date DESC"
      )
      cursor?.use { c ->
        val bodyIdx = c.getColumnIndex("body")
        val dateIdx = c.getColumnIndex("date")
        var count = 0
        while (c.moveToNext() && count < limit) {
          val item = Arguments.createMap()
          item.putString("body", if (bodyIdx >= 0) c.getString(bodyIdx) ?: "" else "")
          item.putDouble("dateMs", if (dateIdx >= 0) c.getLong(dateIdx).toDouble() else 0.0)
          result.pushMap(item)
          count++
        }
      }
      promise.resolve(result)
    } catch (se: SecurityException) {
      promise.reject("SECURITY_DENIED", "Android denied SMS access. Allow restricted settings -> Permissions -> SMS in App Info.", se)
    } catch (e: Exception) {
      promise.reject("SMS_READ_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun startListening() {
    if (receiver != null) return
    val hasPerm = ContextCompat.checkSelfPermission(reactCtx, Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED
    if (!hasPerm) return

    val br = object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
        val combinedBody = StringBuilder()
        var ts = System.currentTimeMillis().toDouble()
        for (msg in messages) {
          combinedBody.append(msg.displayMessageBody ?: "")
          ts = msg.timestampMillis.toDouble()
        }
        val payload = Arguments.createMap()
        val bodyStr = combinedBody.toString()
        if (FinleySmsReceiver.markAndCheckDuplicate(bodyStr)) return
        payload.putString("body", bodyStr)
        payload.putDouble("dateMs", ts)
        reactCtx
          .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit("FinleySmsReceived", payload)
      }
    }

    val filter = IntentFilter(Telephony.Sms.Intents.SMS_RECEIVED_ACTION)
    val broadcastPerm = Manifest.permission.BROADCAST_SMS
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        reactCtx.registerReceiver(br, filter, broadcastPerm, null, Context.RECEIVER_EXPORTED)
      } else {
        reactCtx.registerReceiver(br, filter, broadcastPerm, null)
      }
      receiver = br
      FinleySmsReceiver.isForegroundListening = true
    } catch (_: Exception) {
      receiver = null
      FinleySmsReceiver.isForegroundListening = false
    }
  }

  @ReactMethod
  fun stopListening() {
    FinleySmsReceiver.isForegroundListening = false
    receiver?.let {
      try {
        reactCtx.unregisterReceiver(it)
      } catch (_: Exception) {}
    }
    receiver = null
  }

  @ReactMethod
  fun readClipboard(promise: Promise) {
    try {
      val cm = reactCtx.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
      val clip = cm?.primaryClip
      val text = if (clip != null && clip.itemCount > 0) {
        clip.getItemAt(0).coerceToText(reactCtx)?.toString() ?: ""
      } else {
        ""
      }
      promise.resolve(text)
    } catch (e: Exception) {
      promise.reject("CLIPBOARD_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun consumeSharedText(promise: Promise) {
    try {
      val act = reactCtx.currentActivity
      val intent = act?.intent
      if (intent != null && intent.action == Intent.ACTION_SEND && intent.type?.startsWith("text/") == true) {
        val shared = intent.getStringExtra(Intent.EXTRA_TEXT) ?: ""
        intent.action = Intent.ACTION_MAIN
        intent.removeExtra(Intent.EXTRA_TEXT)
        promise.resolve(shared)
      } else {
        promise.resolve("")
      }
    } catch (e: Exception) {
      promise.resolve("")
    }
  }

  @ReactMethod
  fun setSessionJson(raw: String) {
    try {
      reactCtx
        .getSharedPreferences("finley_session_prefs", Context.MODE_PRIVATE)
        .edit()
        .putString("session_v1", raw)
        .commit()
    } catch (_: Exception) {}
  }

  @ReactMethod
  fun getSessionJson(promise: Promise) {
    try {
      val v = reactCtx
        .getSharedPreferences("finley_session_prefs", Context.MODE_PRIVATE)
        .getString("session_v1", "") ?: ""
      promise.resolve(v)
    } catch (_: Exception) {
      promise.resolve("")
    }
  }

  @ReactMethod
  fun clearSessionJson() {
    try {
      reactCtx
        .getSharedPreferences("finley_session_prefs", Context.MODE_PRIVATE)
        .edit()
        .remove("session_v1")
        .commit()
    } catch (_: Exception) {}
  }

  @ReactMethod
  fun setStorageItem(key: String, value: String, promise: Promise) {
    try {
      val ok = reactCtx
        .getSharedPreferences("finley_firebase_auth_prefs", Context.MODE_PRIVATE)
        .edit()
        .putString(key, value)
        .commit()
      promise.resolve(ok)
    } catch (e: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun getStorageItem(key: String, promise: Promise) {
    try {
      val prefs = reactCtx.getSharedPreferences("finley_firebase_auth_prefs", Context.MODE_PRIVATE)
      if (!prefs.contains(key)) {
        promise.resolve(null)
      } else {
        promise.resolve(prefs.getString(key, null))
      }
    } catch (_: Exception) {
      promise.resolve(null)
    }
  }

  @ReactMethod
  fun removeStorageItem(key: String, promise: Promise) {
    try {
      val ok = reactCtx
        .getSharedPreferences("finley_firebase_auth_prefs", Context.MODE_PRIVATE)
        .edit()
        .remove(key)
        .commit()
      promise.resolve(ok)
    } catch (_: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun hasSmsConsent(uid: String, promise: Promise) {
    try {
      val savedUid = reactCtx
        .getSharedPreferences("finley_session_prefs", Context.MODE_PRIVATE)
        .getString("sms_consent_uid", "") ?: ""
      promise.resolve(uid.isNotBlank() && savedUid == uid)
    } catch (_: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun setSmsConsent(uid: String, granted: Boolean, promise: Promise) {
    try {
      if (uid.isBlank()) {
        promise.resolve(false)
        return
      }
      val prefs = reactCtx.getSharedPreferences("finley_session_prefs", Context.MODE_PRIVATE)
      val editor = prefs.edit()
      if (granted) {
        editor.putString("sms_consent_uid", uid)
      } else if (prefs.getString("sms_consent_uid", "") == uid) {
        editor.remove("sms_consent_uid")
      }
      promise.resolve(editor.commit())
    } catch (_: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun setApiUrl(url: String) {
    try {
      reactCtx
        .getSharedPreferences("finley_session_prefs", Context.MODE_PRIVATE)
        .edit()
        .putString("api_url", url)
        .apply()
    } catch (_: Exception) {}
  }
}
`;
}

function smsReceiverSource(pkg) {
  return `package ${pkg}

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Telephony
import androidx.core.content.ContextCompat
import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors

class FinleySmsReceiver : BroadcastReceiver() {
  companion object {
    @Volatile var isForegroundListening = false
    private val recentBodies = ConcurrentHashMap<String, Long>()
    private val executor = Executors.newSingleThreadExecutor()
    private val DEBIT_RE = Regex("\\\\b(debited|spent|paid|sent|withdrawn|purchase|charged|txn of|trxn|payment of|deducted)\\\\b", RegexOption.IGNORE_CASE)
    private val IGNORE_RE = Regex("\\\\b(otp|one time password|verification code|do not share|will expire|avail(?:able)? bal(?:ance)? only|statement is ready|due date|emi reminder)\\\\b", RegexOption.IGNORE_CASE)

    fun markAndCheckDuplicate(rawBody: String): Boolean {
      val norm = rawBody.trim().lowercase().replace(Regex("\\\\s+"), " ")
      if (norm.isEmpty()) return true
      val now = System.currentTimeMillis()
      val prev = recentBodies[norm]
      if (prev != null && now - prev < 60_000L) return true
      recentBodies[norm] = now
      if (recentBodies.size > 50) {
        for ((k, ts) in recentBodies) {
          if (now - ts > 60_000L) recentBodies.remove(k)
        }
      }
      return false
    }
  }

  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
    if (isForegroundListening) return
    val hasPerm = ContextCompat.checkSelfPermission(context, Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED
      || ContextCompat.checkSelfPermission(context, Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED
    if (!hasPerm) return

    val prefs = context.getSharedPreferences("finley_session_prefs", Context.MODE_PRIVATE)
    val sessionRaw = prefs.getString("session_v1", "") ?: ""
    if (sessionRaw.isEmpty()) return
    val session = try { JSONObject(sessionRaw) } catch (_: Exception) { return }
    val userUid = session.optJSONObject("user")?.optString("uid", "") ?: ""
    val consentUid = prefs.getString("sms_consent_uid", "") ?: ""
    if (userUid.isBlank() || consentUid != userUid) return
    val token = session.optString("token", "")
    if (token.isEmpty()) return

    val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
    if (messages.isEmpty()) return

    val bodyBuilder = StringBuilder()
    var tsMs = System.currentTimeMillis()
    for (msg in messages) {
      bodyBuilder.append(msg.displayMessageBody ?: "")
      if (msg.timestampMillis > 0) tsMs = msg.timestampMillis
    }
    val body = bodyBuilder.toString().trim()
    if (body.isEmpty()) return
    if (!DEBIT_RE.containsMatchIn(body)) return
    if (IGNORE_RE.containsMatchIn(body)) return
    if (markAndCheckDuplicate(body)) return

    val apiUrl = (prefs.getString("api_url", "") ?: "").ifEmpty { "https://expense-tracker-wu45.onrender.com" }.trimEnd('/')

    val dateStr = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(tsMs))
    val timeStr = SimpleDateFormat("h:mm a", Locale.US).format(Date(tsMs))

    val pending = goAsync()
    executor.execute {
      var conn: HttpURLConnection? = null
      try {
        val url = URL("$apiUrl/api/sms/parse")
        conn = (url.openConnection() as HttpURLConnection).apply {
          requestMethod = "POST"
          connectTimeout = 10000
          readTimeout = 15000
          doOutput = true
          setRequestProperty("Content-Type", "application/json")
          setRequestProperty("Authorization", "Bearer $token")
        }
        val payload = JSONObject().apply {
          put("message", body)
          put("fallbackDate", dateStr)
          put("fallbackTime", timeStr)
          put("autoSave", true)
        }
        OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
          writer.write(payload.toString())
        }
        conn.responseCode
      } catch (_: Exception) {
      } finally {
        conn?.disconnect()
        pending.finish()
      }
    }
  }
}
`;
}

function smsPackageSource(pkg) {
  return `package ${pkg}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class FinleySmsPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(FinleySmsModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
`;
}

module.exports = function withAndroidSms(config) {
  config = withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest['uses-permission'] = manifest['uses-permission'] || [];
    const needed = ['android.permission.READ_SMS', 'android.permission.RECEIVE_SMS'];
    for (const perm of needed) {
      const exists = manifest['uses-permission'].some((p) => p.$?.['android:name'] === perm);
      if (!exists) {
        manifest['uses-permission'].push({ $: { 'android:name': perm } });
      }
    }

    const app = manifest.application?.[0];
    if (app) {
      app.receiver = app.receiver || [];
      const hasSmsReceiver = app.receiver.some((r) => r.$?.['android:name'] === '.FinleySmsReceiver');
      if (!hasSmsReceiver) {
        app.receiver.push({
          $: {
            'android:name': '.FinleySmsReceiver',
            'android:enabled': 'true',
            'android:exported': 'true',
            'android:permission': 'android.permission.BROADCAST_SMS',
          },
          'intent-filter': [
            {
              $: { 'android:priority': '999' },
              action: [{ $: { 'android:name': 'android.provider.Telephony.SMS_RECEIVED' } }],
            },
          ],
        });
      }
    }
    const mainActivity = app?.activity?.find((a) => a.$?.['android:name'] === '.MainActivity');
    if (mainActivity) {
      mainActivity['intent-filter'] = mainActivity['intent-filter'] || [];
      const hasSend = mainActivity['intent-filter'].some((f) =>
        (f.action || []).some((a) => a.$?.['android:name'] === 'android.intent.action.SEND')
      );
      if (!hasSend) {
        mainActivity['intent-filter'].push({
          action: [{ $: { 'android:name': 'android.intent.action.SEND' } }],
          category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
          data: [{ $: { 'android:mimeType': 'text/plain' } }],
        });
      }
    }
    return cfg;
  });

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const pkg = cfg.android?.package || 'com.finley.app';
      const javaDir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'java', ...pkg.split('.'));
      fs.mkdirSync(javaDir, { recursive: true });
      fs.writeFileSync(path.join(javaDir, 'FinleySmsModule.kt'), smsModuleSource(pkg));
      fs.writeFileSync(path.join(javaDir, 'FinleySmsPackage.kt'), smsPackageSource(pkg));
      fs.writeFileSync(path.join(javaDir, 'FinleySmsReceiver.kt'), smsReceiverSource(pkg));

      const proguardPath = path.join(cfg.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      if (fs.existsSync(proguardPath)) {
        const currentRules = fs.readFileSync(proguardPath, 'utf8');
        const keepBlock = `\n# FinleySms native bridge\n-keep class ${pkg}.FinleySmsModule { *; }\n-keep class ${pkg}.FinleySmsPackage { *; }\n-keep class ${pkg}.FinleySmsReceiver { *; }\n`;
        if (!currentRules.includes(`${pkg}.FinleySmsReceiver`)) {
          fs.writeFileSync(proguardPath, `${currentRules}${keepBlock}`);
        }
      }
      return cfg;
    },
  ]);

  config = withMainApplication(config, (cfg) => {
    const pkg = cfg.android?.package || 'com.finley.app';
    let src = cfg.modResults.contents;
    const importLine = `import ${pkg}.FinleySmsPackage`;
    if (!src.includes(importLine)) {
      src = src.replace(/^(package [^\n]+\n)/, `$1\n${importLine}\n`);
    }
    if (!src.includes('FinleySmsPackage()')) {
      src = src.replace(
        'PackageList(this).packages.apply {',
        'PackageList(this).packages.apply {\n              add(FinleySmsPackage())'
      );
    }
    cfg.modResults.contents = src;
    return cfg;
  });

  config = withMainActivity(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (!src.includes('import android.content.Intent')) {
      src = src.replace(/^(package [^\n]+\n)/, `$1\nimport android.content.Intent\n`);
    }
    if (!src.includes('override fun onNewIntent(')) {
      src = src.replace(
        'override fun onCreate(savedInstanceState: Bundle?) {',
        'override fun onNewIntent(intent: Intent) {\n    super.onNewIntent(intent)\n    setIntent(intent)\n  }\n\n  override fun onCreate(savedInstanceState: Bundle?) {'
      );
    }
    cfg.modResults.contents = src;
    return cfg;
  });

  return config;
};
