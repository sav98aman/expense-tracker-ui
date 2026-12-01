import { NativeEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { parseBankSmsClient } from '../utils/smsParser';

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

export async function requestSmsPermission() {
  if (Platform.OS !== 'android') {
    return { granted: false, reason: 'Automatic SMS reading is only supported on Android.' };
  }
  if (!FinleySms) {
    return {
      granted: false,
      needsApk: true,
      reason:
        'Expo Go blocks READ_SMS permission. Build the Android APK (npx eas-cli build -p android --profile preview) for automatic SMS capture, or use + -> Auto SMS.',
    };
  }

  const res = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.READ_SMS,
    PermissionsAndroid.PERMISSIONS.RECEIVE_SMS,
  ]);
  const readOk = res[PermissionsAndroid.PERMISSIONS.READ_SMS] === PermissionsAndroid.RESULTS.GRANTED;
  const recvOk = res[PermissionsAndroid.PERMISSIONS.RECEIVE_SMS] === PermissionsAndroid.RESULTS.GRANTED;

  return {
    granted: readOk,
    liveSupported: recvOk,
    reason: readOk
      ? 'SMS permission granted — auto-logging active'
      : 'SMS blocked by Android. Tap "Open App Info" below -> top-right ⋮ -> Allow restricted settings -> Permissions -> SMS -> Allow.',
  };
}

export async function checkSmsPermissionGranted() {
  if (!isNativeSmsSupported()) return false;
  return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS);
}

export async function scanInboxAndAutoLog({ categories, existingIds, saveTx, onFinishBatch, daysBack = 7 }) {
  if (!isNativeSmsSupported()) return { added: 0, scanned: 0 };
  const hasPerm = await checkSmsPermissionGranted();
  if (!hasPerm) return { added: 0, scanned: 0 };

  const sinceMs = Date.now() - daysBack * 24 * 60 * 60 * 1000;
  const messages = await FinleySms.readInbox(sinceMs, 100);
  let added = 0;

  for (const sms of messages || []) {
    const parsed = parseBankSmsClient(sms.body, categories);
    if (parsed.ignored) continue;
    const tx = {
      ...parsed.transaction,
      date: sms.dateMs ? toLocalIsoDate(sms.dateMs) : parsed.transaction.date,
    };
    if (existingIds.has(tx.id)) continue;
    existingIds.add(tx.id);
    const res = await saveTx(tx);
    if (!res?.deduplicated) added += 1;
  }

  if (added > 0 && onFinishBatch) await onFinishBatch();
  return { added, scanned: (messages || []).length };
}

export function subscribeToIncomingSms({ categories, existingIds, saveTx, onAfterAdd, onStatus }) {
  if (!isNativeSmsSupported()) return () => {};
  FinleySms.startListening();
  const emitter = new NativeEventEmitter(FinleySms);
  const sub = emitter.addListener('FinleySmsReceived', async (sms) => {
    try {
      const parsed = parseBankSmsClient(sms?.body, categories);
      if (parsed.ignored) {
        onStatus?.(`Ignored non-debit SMS (${parsed.reason})`);
        return;
      }
      const tx = {
        ...parsed.transaction,
        date: sms?.dateMs ? toLocalIsoDate(sms.dateMs) : parsed.transaction.date,
      };
      if (existingIds.has(tx.id)) return;
      existingIds.add(tx.id);
      const res = await saveTx(tx);
      if (!res?.deduplicated) {
        await onAfterAdd?.(tx);
        onStatus?.(`Auto-logged SMS: ${tx.category} (${tx.amount})`);
      }
    } catch (err) {
      onStatus?.(`SMS auto-save failed: ${err?.message || 'Error'}`);
    }
  });

  return () => {
    sub.remove();
    FinleySms.stopListening();
  };
}
