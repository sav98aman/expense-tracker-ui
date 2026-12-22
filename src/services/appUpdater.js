import { Linking, NativeEventEmitter, NativeModules, Platform } from 'react-native';

const { FinleyUpdater } = NativeModules;

export function isInAppApkUpdaterSupported() {
  return Platform.OS === 'android' && Boolean(FinleyUpdater?.downloadAndInstallApk);
}

export function isDirectApkDownloadUrl(url) {
  const raw = String(url || '').trim().toLowerCase();
  if (!raw.startsWith('http://') && !raw.startsWith('https://')) return false;
  return (
    /\.apk(\?|#|$)/i.test(raw) ||
    raw.includes('/download/android')
  );
}

export function isCompatibleAppUpdateUrl(url, platform = Platform.OS) {
  const raw = String(url || '').trim();
  if (!/^https:\/\//i.test(raw)) return false;
  if (platform === 'ios') return !isDirectApkDownloadUrl(raw);
  return platform === 'android' || platform === 'web';
}

export async function canInstallUnknownApps() {
  if (!isInAppApkUpdaterSupported()) return false;
  try {
    return Boolean(await FinleyUpdater.canRequestPackageInstalls());
  } catch {
    return false;
  }
}

export async function openInstallUnknownAppsSettings() {
  if (!FinleyUpdater?.openInstallPermissionSettings) return false;
  return Boolean(await FinleyUpdater.openInstallPermissionSettings());
}

/**
 * Downloads an APK directly inside Android and triggers the system installer sheet.
 * Falls back cleanly to Linking.openURL on web or when the URL is a browser page.
 */
export async function performInAppOrBrowserUpdate(url, onProgress) {
  const cleanUrl = String(url || '').trim();
  if (!isCompatibleAppUpdateUrl(cleanUrl)) {
    return {
      ok: false,
      error:
        Platform.OS === 'ios' && isDirectApkDownloadUrl(cleanUrl)
          ? 'This Android APK link cannot update an iPhone.'
          : 'A valid HTTPS update link has not been configured.',
    };
  }

  if (!isInAppApkUpdaterSupported() || !isDirectApkDownloadUrl(cleanUrl)) {
    await Linking.openURL(cleanUrl);
    return { ok: true, mode: 'browser' };
  }

  const allowed = await canInstallUnknownApps();
  if (!allowed) {
    return { ok: false, needsPermission: true };
  }

  const emitter = new NativeEventEmitter(FinleyUpdater);
  const sub = emitter.addListener('finleyApkProgress', (evt) => {
    onProgress?.(evt);
  });
  try {
    await FinleyUpdater.downloadAndInstallApk(cleanUrl);
    return { ok: true, mode: 'apk' };
  } finally {
    sub.remove();
  }
}
