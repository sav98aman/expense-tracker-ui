import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '';
export const isFirebaseConfigured = Boolean(apiKey && !apiKey.startsWith('your-'));

let auth = null;
if (isFirebaseConfigured) {
  const app = initializeApp({
    apiKey,
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  });
  auth = getAuth(app);
}

export { auth };
