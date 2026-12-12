import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import {
  GoogleOneTapSignIn,
  isCancelledResponse,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
} from 'react-native-nitro-google-signin';
import { ENV_CONFIG } from '../config/env';

GoogleOneTapSignIn.configure({ webClientId: ENV_CONFIG.firebase.googleWebClientId });

export async function signInWithGoogle(auth) {
  await GoogleOneTapSignIn.checkPlayServices();

  let result = await GoogleOneTapSignIn.signIn();
  if (isNoSavedCredentialFoundResponse(result)) {
    result = await GoogleOneTapSignIn.createAccount();
  }
  if (isNoSavedCredentialFoundResponse(result)) {
    result = await GoogleOneTapSignIn.presentExplicitSignIn();
  }
  if (isCancelledResponse(result)) return { cancelled: true };
  if (!isSuccessResponse(result) || !result.data.idToken) {
    throw new Error('Google did not return an ID token. Check the Android OAuth setup in Firebase.');
  }

  const credential = GoogleAuthProvider.credential(result.data.idToken);
  return signInWithCredential(auth, credential);
}
