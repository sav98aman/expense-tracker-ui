import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { ENV_CONFIG } from '../config/env';
import { api } from './api';

let handlerConfigured = false;
let currentRegisteredToken = '';

export function isPushSupportedPlatform() {
  return Platform.OS === 'android';
}

export function configureForegroundNotificationHandler() {
  if (handlerConfigured || Platform.OS === 'web') return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function setupAndroidNotificationChannels() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('budget_alerts', {
      name: 'Budget Threshold Alerts',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 220, 120, 220],
      lightColor: '#059669',
    });
    await Notifications.setNotificationChannelAsync('safe_to_spend', {
      name: 'Daily Safe-to-Spend',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    await Notifications.setNotificationChannelAsync('recurring_reminders', {
      name: 'Recurring Bills & SIPs',
      importance: Notifications.AndroidImportance.HIGH,
    });
    await Notifications.setNotificationChannelAsync('weekly_digest', {
      name: 'Weekly Spend Digest',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    await Notifications.setNotificationChannelAsync('finley_general', {
      name: 'General Finley Updates',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  } catch {
    // Channel setup is ignored on unsupported environments (e.g. Web)
  }
}

export async function registerAndroidFcmDevice({ requestPermissionIfPrompted = true } = {}) {
  if (!isPushSupportedPlatform()) {
    return {
      registered: false,
      unsupported: true,
      permissionStatus: 'unsupported',
      reason: 'Remote FCM push runs on Android APK builds. Web sessions sync live via API.',
    };
  }

  configureForegroundNotificationHandler();
  await setupAndroidNotificationChannels();

  let resolvedPermissionStatus = 'undetermined';
  try {
    let perms = await Notifications.getPermissionsAsync();
    resolvedPermissionStatus = perms.status || 'undetermined';
    if (perms.status !== 'granted' && requestPermissionIfPrompted) {
      perms = await Notifications.requestPermissionsAsync();
      resolvedPermissionStatus = perms.status || 'denied';
    }
    if (perms.status !== 'granted') {
      return {
        registered: false,
        permissionDenied: true,
        permissionStatus: perms.status || 'denied',
        reason:
          perms.status === 'undetermined'
            ? 'Notification permission has not been requested yet.'
            : 'Notification permission is denied in Android system settings.',
      };
    }

    const tokenData = await Notifications.getDevicePushTokenAsync();
    const token = String(tokenData?.data || '').trim();
    if (!token) {
      return {
        registered: false,
        needsGoogleServices: true,
        permissionStatus: perms.status || 'granted',
        reason: 'No native FCM token returned. Ensure real google-services.json is included in expense-tracker-ui/.',
      };
    }

    currentRegisteredToken = token;
    await api.registerPushToken({
      token,
      platform: Platform.OS,
      deviceId: `android-${ENV_CONFIG.appVersion}`,
      appVersion: ENV_CONFIG.appVersion,
    });

    return {
      registered: true,
      token,
      permissionStatus: perms.status || 'granted',
      reason: 'FCM push is active and registered on this Android device.',
    };
  } catch (err) {
    const msg = err?.message || 'Unable to register FCM token';
    const missingGoogleServices =
      msg.toLowerCase().includes('firebaseapp') || msg.toLowerCase().includes('google-services');
    return {
      registered: false,
      needsGoogleServices: missingGoogleServices,
      error: !missingGoogleServices,
      permissionStatus: resolvedPermissionStatus,
      reason: missingGoogleServices
        ? 'Missing google-services.json in expense-tracker-ui/ for Firebase Messaging in this Android build.'
        : msg,
    };
  }
}

export async function unregisterCurrentPushToken() {
  if (!isPushSupportedPlatform()) return;
  try {
    const tokenToClear = currentRegisteredToken;
    currentRegisteredToken = '';
    await api.unregisterPushToken(tokenToClear);
  } catch {
    // Best-effort cleanup on sign-out
  }
}

export function subscribeToFcmEvents({ onForegroundNotification, onNotificationTap }) {
  if (Platform.OS === 'web') {
    return () => {};
  }

  configureForegroundNotificationHandler();

  const tokenSub = Notifications.addPushTokenListener((nextToken) => {
    const token = String(nextToken?.data || '').trim();
    if (!token) return;
    currentRegisteredToken = token;
    api.registerPushToken({
      token,
      platform: Platform.OS,
      deviceId: `android-${ENV_CONFIG.appVersion}`,
      appVersion: ENV_CONFIG.appVersion,
    }).catch(() => {});
  });

  const recvSub = Notifications.addNotificationReceivedListener((notification) => {
    onForegroundNotification?.(notification);
  });

  const tapSub = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response?.notification?.request?.content?.data || {};
    onNotificationTap?.(data);
  });

  Notifications.getLastNotificationResponseAsync()
    .then((lastResponse) => {
      if (lastResponse) {
        const data = lastResponse?.notification?.request?.content?.data || {};
        onNotificationTap?.(data);
      }
    })
    .catch(() => {});

  return () => {
    tokenSub?.remove?.();
    recvSub?.remove?.();
    tapSub?.remove?.();
  };
}
