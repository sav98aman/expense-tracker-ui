import { NativeModules, Platform } from 'react-native';

const STORAGE_KEY = 'finley_session_v1';
const FinleySms = NativeModules.FinleySms;

let memSession = null;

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
      const apiUrl = (process.env.EXPO_PUBLIC_API_URL || 'https://expense-tracker-wu45.onrender.com').replace(/\/$/, '');
      FinleySms.setApiUrl?.(apiUrl);
    } catch {
      // ignore native storage error
    }
  }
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
