import { NativeEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { formatTime12h, isDuplicateSmsTransaction, parseBankSmsClient } from '../utils/smsParser';

const FinleySms = NativeModules.FinleySms;

function toLocalIsoDate(ms) {
  const d = ms ? new Date(ms) : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isNativeSmsSupported() {
  return Platform.OS === 'android' && Boolean(FinleySms);
}

export async function hasSmsConsent(uid) {
  if (!isNativeSmsSupported() || !uid || typeof FinleySms.hasSmsConsent !== 'function') return false;
  try {
    return Boolean(await FinleySms.hasSmsConsent(uid));
  } catch {
    return false;
  }
}

export async function setSmsConsent(uid, granted) {
  if (!isNativeSmsSupported() || !uid || typeof FinleySms.setSmsConsent !== 'function') return false;
  try {
    return Boolean(await FinleySms.setSmsConsent(uid, Boolean(granted)));
  } catch {
    return false;
  }
}

export async function requestSmsPermission() {
  if (Platform.OS !== 'android') {
    return { granted: false, reason: 'Automatic SMS reading is only supported on Android.' };
  }
  if (!FinleySms) {
    return {
      granted: false,
      needsApk: true,
      reason: 'Expo Go blocks READ_SMS permission. Build the Android APK (npm run apk) for automatic SMS capture, or use + -> Auto SMS.',
    };
  }

  try {
    const alreadyRead = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS);
    if (alreadyRead) {
      const recvRes = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECEIVE_SMS).catch(() => 'denied');
      return {
        granted: true,
        liveSupported: recvRes === PermissionsAndroid.RESULTS.GRANTED,
        reason: 'SMS permission granted — auto-logging active',
      };
    }

    const res = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.READ_SMS,
      PermissionsAndroid.PERMISSIONS.RECEIVE_SMS,
    ]);
    const readStatus = res[PermissionsAndroid.PERMISSIONS.READ_SMS];
    const recvStatus = res[PermissionsAndroid.PERMISSIONS.RECEIVE_SMS];
    const readOk = readStatus === PermissionsAndroid.RESULTS.GRANTED;
    const recvOk = recvStatus === PermissionsAndroid.RESULTS.GRANTED;

    return {
      granted: readOk,
      blockedByAndroid: !readOk,
      neverAskAgain: readStatus === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN,
      liveSupported: recvOk,
      reason: readOk
        ? 'SMS permission granted — auto-logging active'
        : 'Android denied SMS access. Open App Info -> Allow restricted settings -> Permissions -> SMS -> Allow.',
    };
  } catch (err) {
    return {
      granted: false,
      blockedByAndroid: true,
      reason: err?.message || 'Android denied SMS access. Open App Info -> Allow restricted settings -> Permissions -> SMS -> Allow.',
    };
  }
}

export async function checkSmsPermissionGranted() {
  if (!isNativeSmsSupported()) return false;
  try {
    return await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS);
  } catch {
    return false;
  }
}

export async function scanInboxAndAutoLog({
  categories,
  existingIds,
  existingTransactions = [],
  saveTx,
  onFinishBatch,
  daysBack = 7,
}) {
  if (!isNativeSmsSupported()) return { added: 0, scanned: 0 };
  const hasPerm = await checkSmsPermissionGranted();
  if (!hasPerm) return { added: 0, scanned: 0 };

  try {
    const sinceMs = Date.now() - daysBack * 24 * 60 * 60 * 1000;
    const messages = await FinleySms.readInbox(sinceMs, 100);
    const sessionSeen = [...existingTransactions];
    let added = 0;
    let failed = 0;

    for (const sms of messages || []) {
      const parsed = parseBankSmsClient(sms.body, categories, {
        fallbackDate: sms.dateMs ? toLocalIsoDate(sms.dateMs) : undefined,
        fallbackTime: sms.dateMs ? formatTime12h(sms.dateMs) : undefined,
      });
      if (parsed.ignored) continue;

      const tx = parsed.transaction;
      if (existingIds.has(tx.id) || isDuplicateSmsTransaction(tx, sessionSeen)) {
        existingIds.add(tx.id);
        continue;
      }

      try {
        const res = await saveTx(tx);
        const savedTx = res?.transaction || tx;
        // Mark only after the server confirms success. Failed saves remain retryable.
        existingIds.add(savedTx.id || tx.id);
        sessionSeen.push(savedTx);
        if (!res?.deduplicated) added += 1;
      } catch (_err) {
        failed += 1;
        // Continue through the batch; one failed SMS must not block later payments.
      }
    }

    if (added > 0 && onFinishBatch) await onFinishBatch();
    return { added, failed, scanned: (messages || []).length };
  } catch (err) {
    return {
      added: 0,
      failed: 0,
      scanned: 0,
      error: err?.message || 'Android denied SMS read access.',
    };
  }
}

export function subscribeToIncomingSms({
  categories,
  existingIds,
  existingTransactions = [],
  saveTx,
  onAfterAdd,
  onStatus,
}) {
  if (!isNativeSmsSupported()) return () => { };
  FinleySms.startListening();
  const emitter = new NativeEventEmitter(FinleySms);
  const sub = emitter.addListener('FinleySmsReceived', async (sms) => {
    try {
      const parsed = parseBankSmsClient(sms?.body, categories, {
        fallbackDate: sms?.dateMs ? toLocalIsoDate(sms.dateMs) : undefined,
        fallbackTime: sms?.dateMs ? formatTime12h(sms.dateMs) : undefined,
      });
      if (parsed.ignored) {
        onStatus?.(`Ignored non-debit SMS (${parsed.reason})`);
        return;
      }

      const tx = parsed.transaction;
      if (existingIds.has(tx.id) || isDuplicateSmsTransaction(tx, existingTransactions)) {
        existingIds.add(tx.id);
        return;
      }

      const res = await saveTx(tx);
      const savedTx = res?.transaction || tx;
      // Only record success; otherwise this same SMS is retried by inbox scan/app activation.
      existingIds.add(savedTx.id || tx.id);
      existingTransactions.push(savedTx);

      if (!res?.deduplicated) {
        await onAfterAdd?.(tx);
        onStatus?.(`Auto-logged SMS: ${tx.category} (${tx.amount})`);
      }
    } catch (err) {
      onStatus?.(`SMS auto-save failed: ${err?.message || 'Error'} — will retry on next scan`);
    }
  });

  return () => {
    sub.remove();
    FinleySms.stopListening();
  };
}

export async function consumeSharedSmsText() {
  if (!isNativeSmsSupported() || typeof FinleySms.consumeSharedText !== 'function') return '';
  try {
    return (await FinleySms.consumeSharedText()) || '';
  } catch {
    return '';
  }
}

export async function readClipboardText() {
  if (isNativeSmsSupported() && typeof FinleySms.readClipboard === 'function') {
    try {
      return (await FinleySms.readClipboard()) || '';
    } catch {
      return '';
    }
  }
  return '';
}

export async function parseAndSaveSharedSms({ text, categories, existingIds, existingTransactions = [], saveTx }) {
  const clean = String(text || '').trim();
  if (!clean) return { ignored: true, reason: 'Empty SMS text' };
  const parsed = parseBankSmsClient(clean, categories, {
    fallbackDate: toLocalIsoDate(Date.now()),
    fallbackTime: formatTime12h(Date.now()),
  });
  if (parsed.ignored) return parsed;

  const tx = parsed.transaction;
  if (existingIds?.has(tx.id) || isDuplicateSmsTransaction(tx, existingTransactions)) {
    existingIds?.add(tx.id);
    return { ignored: false, deduplicated: true, transaction: tx };
  }

  try {
    const res = await saveTx(tx);
    const savedTx = res?.transaction || tx;
    existingIds?.add(savedTx.id || tx.id);
    existingTransactions.push(savedTx);
    return { ignored: false, deduplicated: Boolean(res?.deduplicated), transaction: savedTx };
  } catch (err) {
    // Do not mark the SMS as seen. The caller can retry or rescan it.
    throw err;
  }
}
