import { NativeModules } from 'react-native';
import { getApps, initializeApp } from 'firebase/app';
import { getAuth, getReactNativePersistence, initializeAuth } from 'firebase/auth';
import { ENV_CONFIG } from '../config/env';

const fb = ENV_CONFIG.firebase || {};
const apiKey = fb.apiKey || '';
export const isFirebaseConfigured = Boolean(apiKey && !apiKey.startsWith('your-'));

const FinleySms = NativeModules.FinleySms;

const androidAuthStorage =
  FinleySms && typeof FinleySms.getStorageItem === 'function'
    ? {
        getItem: (key) => FinleySms.getStorageItem(String(key)),
        setItem: (key, value) => FinleySms.setStorageItem(String(key), String(value)).then(() => undefined),
        removeItem: (key) => FinleySms.removeStorageItem(String(key)).then(() => undefined),
      }
    : null;

let auth = null;
if (isFirebaseConfigured) {
  const app = getApps().length
    ? getApps()[0]
    : initializeApp({
        apiKey,
        authDomain: fb.authDomain,
        projectId: fb.projectId,
      });

  if (androidAuthStorage) {
    try {
      auth = initializeAuth(app, {
        persistence: getReactNativePersistence(androidAuthStorage),
      });
    } catch {
      auth = getAuth(app);
    }
  } else {
    auth = getAuth(app);
  }
}

export { auth };
