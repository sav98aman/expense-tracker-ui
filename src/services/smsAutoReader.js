import { NativeEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { parseBankSmsClient } from '../utils/smsParser';

const FinleySms = NativeModules.FinleySms;

export function isNativeSmsSupported() {
  return Platform.OS === 'android' && Boolean(FinleySms);
}

export async function requestSmsPermission() {
  if (Platform.OS !== 'android') {
    return { granted: false, reason: 'Automatic SMS reading is only supported by Android.' };
  }
  if (!FinleySms) {
    return {
      granted: false,
      needsApk: true,
      reason: 'Expo Go blocks READ_SMS permission. Build the Android APK (npx eas build -p android --profile preview) for automatic SMS capture, or use + → Auto SMS in Expo Go.',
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
    reason: readOk ? 'SMS permission granted' : 'SMS permission denied by user',
  };
}

export async function checkSmsPermissionGranted() {
  if (!isNativeSmsSupported()) return false;
  return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS);
}

export async function scanInboxAndAutoLog({ categories, existingIds, onCreateTx, daysBack = 7 }) {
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
      date: sms.dateMs ? new Date(sms.dateMs).toISOString().slice(0, 10) : parsed.transaction.date,
    };
    if (existingIds.has(tx.id)) continue;
    existingIds.add(tx.id);
    await onCreateTx(tx);
    added += 1;
  }

  return { added, scanned: (messages || []).length };
}

export function subscribeToIncomingSms({ categories, existingIds, onCreateTx, onStatus }) {
  if (!isNativeSmsSupported()) return () => {};
  FinleySms.startListening();
  const emitter = new NativeEventEmitter(FinleySms);
  const sub = emitter.addListener('FinleySmsReceived', async (sms) => {
    const parsed = parseBankSmsClient(sms?.body, categories);
    if (parsed.ignored) {
      onStatus?.(`Ignored non-debit SMS (${parsed.reason})`);
      return;
    }
    const tx = {
      ...parsed.transaction,
      date: sms?.dateMs ? new Date(sms.dateMs).toISOString().slice(0, 10) : parsed.transaction.date,
    };
    if (existingIds.has(tx.id)) return;
    existingIds.add(tx.id);
    await onCreateTx(tx);
    onStatus?.(`Live SMS logged: ${tx.category} (${tx.amount})`);
  });

  return () => {
    sub.remove();
    FinleySms.stopListening();
  };
}
