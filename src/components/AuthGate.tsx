import React, { useState } from 'react';
import { firebaseProjectId, isFirebaseConfigured, signInWithGoogle } from '../lib/firebase';

function getSignInErrorMessage(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
      ? err.code
      : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const projectLabel = firebaseProjectId ? ` (project ${firebaseProjectId})` : '';

  switch (code) {
    case 'auth/unauthorized-domain':
      return `Sign-in is blocked on "${host}" because this domain is not authorized in Firebase Authentication${projectLabel}. Add "${host}" under Authentication → Settings → Authorized domains in the Firebase Console, or open the app from its authorized AI Studio URL.`;
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in pop-up. Allow pop-ups for this site and click Continue with Google again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'The Google sign-in window was closed before finishing. Please try again.';
    case 'auth/network-request-failed':
      return 'Could not reach Google sign-in. Check your internet connection or disable any content blocker, then try again.';
    case 'auth/operation-not-allowed':
      return `Google sign-in is disabled for Firebase Authentication${projectLabel}. Enable Google in Firebase Console → Authentication → Sign-in method.`;
    case 'auth/web-storage-unsupported':
      return 'Browser storage is blocked, which is required for Google sign-in. Allow cookies/site data or open this app in a standard browser tab.';
    case 'auth/invalid-api-key':
    case 'auth/app-deleted':
      return 'Firebase authentication configuration is invalid. Please re-check your Firebase environment variables.';
    default:
      return code
        ? `Could not sign in right now (${code}). Please try again.`
        : 'Could not sign in right now. Please try again.';
  }
}

export function AuthGate() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSignIn = async () => {
    setError('');
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign-in failed:', err);
      setError(getSignInErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center px-6 py-12">
      <div className="panel float max-w-md w-full p-8 text-center flex flex-col gap-4">
        <div className="text-[15px] text-[var(--mute)]">Daily office tasks</div>
        <h1 className="text-3xl font-bold tracking-[-0.03em]">Sign in to continue</h1>
        <p className="text-[15px] text-[var(--mute)] m-0">
          Your tasks, daily routines, notes, and focus time are saved securely to your account.
        </p>
        {!isFirebaseConfigured && (
          <p className="text-[14px] text-[var(--red-l)] m-0 leading-relaxed" role="alert">
            Google sign-in is not configured on this deployment. Add the{' '}
            <code>VITE_FIREBASE_*</code> environment variables from <code>.env.example</code> and
            redeploy.
          </p>
        )}
        {error && (
          <p className="text-[14px] text-[var(--red-l)] m-0 leading-relaxed" role="alert">
            {error}
          </p>
        )}
        <div className="pt-2">
          <button
            type="button"
            className="btn fill w-full"
            disabled={busy || !isFirebaseConfigured}
            onClick={handleSignIn}
          >
            {busy ? 'Signing in…' : 'Continue with Google'}
          </button>
        </div>
      </div>
    </main>
  );
}
