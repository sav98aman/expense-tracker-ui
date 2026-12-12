import { NativeModules, Platform } from 'react-native';
import { ENV_CONFIG } from '../config/env';

const STORAGE_KEY = 'finley_session_v1';
const FinleySms = NativeModules.FinleySms;

let memSession = null;
const authExpiredListeners = new Set();

export function subscribeAuthExpired(fn) {
  authExpiredListeners.add(fn);
  return () => authExpiredListeners.delete(fn);
}

export function notifyAuthExpired() {
  authExpiredListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

function loadStoredSessionSync() {
  if (memSession) return memSession;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        memSession = JSON.parse(raw);
        return memSession;
      }
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export async function hydrateSession() {
  const syncVal = loadStoredSessionSync();
  if (syncVal?.token) return syncVal;
  if (Platform.OS === 'android' && FinleySms?.getSessionJson) {
    try {
      const raw = await FinleySms.getSessionJson();
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.token && parsed?.user) {
          memSession = parsed;
          return memSession;
        }
      }
    } catch {
      // ignore corrupted stored session
    }
  }
  return null;
}

export function getSessionToken() {
  return loadStoredSessionSync()?.token || '';
}

export function getSessionUser() {
  return loadStoredSessionSync()?.user || null;
}

export function setSession({ token, user }) {
  memSession = { token, user };
  const serialized = JSON.stringify(memSession);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, serialized);
    }
  } catch {
    // ignore storage errors
  }
  if (Platform.OS === 'android' && FinleySms?.setSessionJson) {
    try {
      FinleySms.setSessionJson(serialized);
      FinleySms.setApiUrl?.(ENV_CONFIG.apiUrl);
    } catch {
      // ignore native storage error
    }
  }
}

export function updateSessionToken(nextToken) {
  const cur = loadStoredSessionSync();
  if (!cur || !nextToken) return;
  setSession({ token: nextToken, user: cur.user });
}

export function clearSession() {
  memSession = null;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
  if (Platform.OS === 'android' && FinleySms?.clearSessionJson) {
    try {
      FinleySms.clearSessionJson();
    } catch {
      // ignore native storage error
    }
  }
}
