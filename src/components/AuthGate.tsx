import React, { useState } from 'react';
import { signInWithGoogle } from '../lib/firebase';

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
      setError('Could not sign in right now. Please try again.');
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
        {error && (
          <p className="text-[14px] text-[var(--red-l)] m-0" role="alert">
            {error}
          </p>
        )}
        <div className="pt-2">
          <button
            type="button"
            className="btn fill w-full"
            disabled={busy}
            onClick={handleSignIn}
          >
            {busy ? 'Signing in…' : 'Continue with Google'}
          </button>
        </div>
      </div>
    </main>
  );
}
