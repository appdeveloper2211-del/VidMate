import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  ConfirmationResult,
  createUserWithEmailAndPassword,
  FacebookAuthProvider,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  onAuthStateChanged,
  onIdTokenChanged,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  doc,
  Firestore,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import firebaseConfig from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export const app: FirebaseApp =
  getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db: Firestore = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);
export const storage: FirebaseStorage = getStorage(app);

const REMEMBER_ME_KEY = 'vm_remember_me';

export function getRememberMePreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const val = localStorage.getItem(REMEMBER_ME_KEY);
    return val !== '0';
  } catch {
    return true;
  }
}

export function saveRememberMePreference(rememberMe: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(REMEMBER_ME_KEY, rememberMe ? '1' : '0');
  } catch {
    // ignore storage quota
  }
}

export async function setAuthPersistencePreference(rememberMe = getRememberMePreference()): Promise<void> {
  saveRememberMePreference(rememberMe);
  if (!rememberMe) {
    await setPersistence(auth, browserSessionPersistence);
    return;
  }
  try {
    await setPersistence(auth, indexedDBLocalPersistence);
  } catch {
    await setPersistence(auth, browserLocalPersistence);
  }
}

// Initialize persistence based on stored Remember Me preference (default: persistent local/IndexedDB)
void setAuthPersistencePreference(getRememberMePreference()).catch(() => {});

// Conditionally initialize App Check only when a reCAPTCHA site key is configured
const appCheckSiteKey =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_FIREBASE_APP_CHECK_KEY) ||
  firebaseConfig.recaptchaSiteKey ||
  '';

export const isAppCheckConfigured = Boolean(appCheckSiteKey);

if (typeof window !== 'undefined' && appCheckSiteKey) {
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch {
    // ignore duplicate app check init during dev reloads
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<{
  reachable: boolean;
  error?: string;
}> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { reachable: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return { reachable: false, error: msg };
    }
    // Permission denied means server responded cleanly
    return { reachable: true };
  }
}

export function getCurrentAuthDomainDiagnostics() {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  return {
    origin,
    hostname,
    authDomain: firebaseConfig.authDomain,
    projectId: firebaseConfig.projectId,
  };
}

export function getFirebaseAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  const rawMessage = error instanceof Error ? error.message : String(error || '');
  const lowerMessage = rawMessage.toLowerCase();
  const isNative = Capacitor.isNativePlatform();
  const currentHost =
    typeof window !== 'undefined' && window.location.hostname
      ? window.location.hostname
      : 'this domain';

  if (
    isNative &&
    (code === '10' ||
      code === '12500' ||
      lowerMessage.includes('developer_error') ||
      lowerMessage.includes('will_be_overridden') ||
      lowerMessage.includes('missing google sign-in id token') ||
      lowerMessage.includes('10:') ||
      lowerMessage.includes('12500'))
  ) {
    return 'Android Google Sign-In needs android/app/google-services.json and your app SHA-1 / SHA-256 registered in Firebase Console.';
  }

  if (
    code === '12501' ||
    lowerMessage.includes('sign in was cancelled') ||
    lowerMessage.includes('user canceled') ||
    lowerMessage.includes('user cancelled')
  ) {
    return 'Google Sign-In was canceled before completion.';
  }

  switch (code) {
    case 'auth/unauthorized-domain':
      return isNative
        ? 'Native Android Google Sign-In requires android/app/google-services.json and SHA-1 / SHA-256 configured in Firebase Console.'
        : `Domain "${currentHost}" is not authorized in Firebase Authentication. Add "${currentHost}" under Firebase Console → Authentication → Settings → Authorized domains.`;
    case 'auth/cancelled-popup-request':
      return 'Another sign-in popup is already open. Please complete or close it and try again.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with the same email using a different sign-in method.';
    case 'auth/network-request-failed':
      return 'Network error communicating with Firebase Authentication. Check your internet connection and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Invalid email or password.';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please try again later.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completion.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups.';
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'This sign-in provider requires console configuration in Firebase Authentication.';
    case 'auth/invalid-phone-number':
      return 'Enter a valid phone number in international format (e.g. +923001234567).';
    case 'auth/invalid-verification-code':
      return 'The OTP verification code entered is invalid.';
    case 'auth/user-token-expired':
    case 'auth/requires-recent-login':
      return 'Your session has expired. Please sign in again.';
    default:
      return rawMessage || 'Authentication failed.';
  }
}

export async function signInWithGoogleFirebase(rememberMe = getRememberMePreference()): Promise<User> {
  await setAuthPersistencePreference(rememberMe);
  if (Capacitor.isNativePlatform()) {
    let nativeResult: Awaited<ReturnType<typeof FirebaseAuthentication.signInWithGoogle>> | null = null;
    try {
      nativeResult = await FirebaseAuthentication.signInWithGoogle();
    } catch (primaryErr) {
      const msg = primaryErr instanceof Error ? primaryErr.message.toLowerCase() : String(primaryErr).toLowerCase();
      const isCancel = msg.includes('cancel') || msg.includes('12501');
      if (isCancel) {
        throw primaryErr;
      }
      nativeResult = await FirebaseAuthentication.signInWithGoogle({
        useCredentialManager: false,
      });
    }
    const idToken = nativeResult?.credential?.idToken;
    if (!idToken) {
      throw new Error(
        'Missing Google Sign-In ID token on native Android. Ensure android/app/google-services.json and SHA-1/SHA-256 are configured in Firebase Console.'
      );
    }
    const credential = GoogleAuthProvider.credential(idToken);
    const cred = await signInWithCredential(auth, credential);
    return cred.user;
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signInWithFacebookFirebase(rememberMe = getRememberMePreference()): Promise<User> {
  await setAuthPersistencePreference(rememberMe);
  const provider = new FacebookAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function registerWithEmailFirebase(
  email: string,
  password: string,
  displayName: string,
  rememberMe = getRememberMePreference()
): Promise<{ user: User; verificationSent: boolean }> {
  await setAuthPersistencePreference(rememberMe);
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName.trim()) {
    await updateProfile(cred.user, { displayName: displayName.trim() });
  }
  let verificationSent = false;
  try {
    await sendEmailVerification(cred.user);
    verificationSent = true;
  } catch {
    verificationSent = false;
  }
  return { user: cred.user, verificationSent };
}

export async function loginWithEmailFirebase(
  email: string,
  password: string,
  rememberMe = getRememberMePreference()
): Promise<User> {
  await setAuthPersistencePreference(rememberMe);
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function sendPasswordResetFirebase(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function sendVerificationEmailFirebase(): Promise<boolean> {
  if (!auth.currentUser) return false;
  await sendEmailVerification(auth.currentUser);
  return true;
}

export function createPhoneRecaptcha(containerId: string): RecaptchaVerifier {
  return new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
}

export async function requestPhoneOtpFirebase(
  phoneNumber: string,
  verifier: RecaptchaVerifier,
  rememberMe = getRememberMePreference()
): Promise<ConfirmationResult> {
  await setAuthPersistencePreference(rememberMe);
  return signInWithPhoneNumber(auth, phoneNumber.trim(), verifier);
}

export async function logoutFirebase(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await FirebaseAuthentication.signOut().catch(() => {});
  }
  await signOut(auth);
}

export async function waitForAuthReady(): Promise<User | null> {
  await auth.authStateReady();
  return auth.currentUser;
}

export async function getFreshFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  const current = auth.currentUser;
  if (!current) return null;
  try {
    return await current.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export function subscribeFirebaseAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export function subscribeFirebaseIdToken(
  cb: (user: User | null, idToken: string | null) => void
): () => void {
  return onIdTokenChanged(auth, async (user) => {
    if (!user) {
      cb(null, null);
      return;
    }
    try {
      const token = await user.getIdToken();
      cb(user, token);
    } catch {
      cb(user, null);
    }
  });
}

export async function registerPushMessaging(
  onForegroundMessage?: (title: string, body: string) => void
): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  try {
    const supported = await isSupported();
    if (!supported) return null;

    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.register('/firebase-messaging-sw.js').catch(() => {});
    }

    const messaging = getMessaging(app);
    if (onForegroundMessage) {
      onMessage(messaging, (payload) => {
        const title = payload.notification?.title || 'Alpha Party Live';
        const body = payload.notification?.body || 'New live update';
        onForegroundMessage(title, body);
      });
    }

    const vapidKey =
      (import.meta as unknown as { env?: Record<string, string> }).env
        ?.VITE_FIREBASE_VAPID_KEY || '';
    if (!vapidKey || Notification.permission !== 'granted') {
      return null;
    }
    const token = await getToken(messaging, { vapidKey });
    return token || null;
  } catch {
    return null;
  }
}

export function getFirebaseReadiness() {
  return {
    projectId: firebaseConfig.projectId,
    firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
    storageBucket: firebaseConfig.storageBucket,
    hasOAuthClient: Boolean(firebaseConfig.oAuthClientId),
    appCheckConfigured: isAppCheckConfigured,
  };
}
