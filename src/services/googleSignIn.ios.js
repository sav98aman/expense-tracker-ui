import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import {
  GoogleOneTapSignIn,
  isCancelledResponse,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
} from 'react-native-nitro-google-signin';
import { ENV_CONFIG } from '../config/env';

let configured = false;

function ensureIosGoogleConfigured() {
  if (configured) return;
  try {
    const params = {
      webClientId: ENV_CONFIG.firebase.googleWebClientId,
    };
    if (ENV_CONFIG.firebase.googleIosClientId) {
      params.iosClientId = ENV_CONFIG.firebase.googleIosClientId;
    }
    GoogleOneTapSignIn.configure(params);
    configured = true;
  } catch (err) {
    const msg = String(err?.message || err || '');
    if (msg.toLowerCase().includes('not configured') || msg.toLowerCase().includes('client')) {
      throw new Error(
        'Google Sign-In on iOS needs GoogleService-Info.plist (from Firebase for com.finley.expensetracker) added and rebuilt into the iOS app. You can sign in with Email & Password right now.'
      );
    }
    throw err;
  }
}

export async function signInWithGoogle(auth) {
  ensureIosGoogleConfigured();
  await GoogleOneTapSignIn.checkPlayServices();

  let result = await GoogleOneTapSignIn.signIn();
  if (isNoSavedCredentialFoundResponse(result)) {
    result = await GoogleOneTapSignIn.presentExplicitSignIn();
  }
  if (isCancelledResponse(result)) return { cancelled: true };
  if (!isSuccessResponse(result) || !result.data.idToken) {
    throw new Error('Google did not return an ID token. Check iOS OAuth / GoogleService-Info.plist setup.');
  }

  const credential = GoogleAuthProvider.credential(result.data.idToken);
  return signInWithCredential(auth, credential);
}
