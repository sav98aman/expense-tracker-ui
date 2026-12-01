const STORAGE_KEY = 'finley_session_v1';

let memSession = null;

function loadStoredSession() {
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

export function getSessionToken() {
  return loadStoredSession()?.token || '';
}

export function getSessionUser() {
  return loadStoredSession()?.user || null;
}

export function setSession({ token, user }) {
  memSession = { token, user };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memSession));
    }
  } catch {
    // ignore storage errors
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
}
