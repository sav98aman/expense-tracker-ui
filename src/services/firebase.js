import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { ENV_CONFIG } from '../config/env';

const fb = ENV_CONFIG.firebase || {};
const apiKey = fb.apiKey || '';
export const isFirebaseConfigured = Boolean(apiKey && !apiKey.startsWith('your-'));

let auth = null;
if (isFirebaseConfigured) {
  const app = initializeApp({
    apiKey,
    authDomain: fb.authDomain,
    projectId: fb.projectId,
  });
  auth = getAuth(app);
}

export { auth };
