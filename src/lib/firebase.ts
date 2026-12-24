import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type Auth } from 'firebase/auth';

type FirebaseConfigJson = FirebaseOptions & { projectId?: string };

const configModules = import.meta.glob<FirebaseConfigJson>('../../firebase-applet-config.json', {
  eager: true,
  import: 'default',
});

const fileConfig: FirebaseConfigJson =
  Object.values(configModules)[0] ?? {};

const envConfig: FirebaseConfigJson = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || undefined,
};

const firebaseConfig: FirebaseConfigJson = {
  apiKey: envConfig.apiKey || fileConfig.apiKey,
  authDomain: envConfig.authDomain || fileConfig.authDomain,
  projectId: envConfig.projectId || fileConfig.projectId,
  storageBucket: envConfig.storageBucket || fileConfig.storageBucket,
  messagingSenderId: envConfig.messagingSenderId || fileConfig.messagingSenderId,
  appId: envConfig.appId || fileConfig.appId,
};

export const firebaseProjectId = firebaseConfig.projectId || '';
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId,
);

const app = isFirebaseConfigured
  ? getApps().length
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const auth: Auth | null = app ? getAuth(app) : null;
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export const signInWithGoogle = () => {
  if (!auth) {
    throw new Error('Firebase authentication is not configured.');
  }
  return signInWithPopup(auth, googleAuthProvider);
};

export const logOut = () => {
  if (!auth) return Promise.resolve();
  return signOut(auth);
};

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  if (!auth) {
    throw new Error('Firebase authentication is not configured.');
  }
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User must be signed in.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
