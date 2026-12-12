import { Platform } from 'react-native';
import appConfig from '../../app.json';
import { LOCAL_ENV } from './env.local';
import { PROD_ENV } from './env.prod';

const PROFILES = {
  local: LOCAL_ENV,
  prod: PROD_ENV,
};

const rawProfile = String(process.env.EXPO_PUBLIC_APP_ENV || 'prod')
  .trim()
  .toLowerCase();

const baseProfile = PROFILES[rawProfile] || PROD_ENV;

// Allow explicit CI / build-time override if provided without duplicating logic
const resolvedApiUrl = String(process.env.EXPO_PUBLIC_API_URL || baseProfile.apiUrl).replace(/\/$/, '');

export const ENV_CONFIG = {
  ...baseProfile,
  apiUrl: resolvedApiUrl,
  appVersion: String(appConfig?.expo?.version || '1.0.0'),
  appName: String(appConfig?.expo?.name || 'Finley'),
  clientPlatform: Platform.OS || 'web',
  firebase: {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || baseProfile.firebase.apiKey,
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || baseProfile.firebase.authDomain,
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || baseProfile.firebase.projectId,
    googleWebClientId:
      process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || baseProfile.firebase.googleWebClientId,
  },
};
