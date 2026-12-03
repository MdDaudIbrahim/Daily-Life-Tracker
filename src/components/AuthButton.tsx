import React, { useState } from 'react';
import { LogOut, Sparkles, User as UserIcon, AlertCircle } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const GoogleMark = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.29 14.3a7.21 7.21 0 0 1 0-4.6V6.6H1.29a12 12 0 0 0 0 10.8l4-3.1Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.6l4 3.1c.94-2.84 3.59-4.95 6.71-4.95Z"
    />
  </svg>
);

const AuthButton: React.FC = () => {
  const {
    user,
    isDemoMode,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithGoogleRedirect,
    logout,
    loading,
  } = useAuth();
  const [signingIn, setSigningIn] = useState(false);

  const handleSignIn = async () => {
    try {
      setSigningIn(true);
      await signInWithGoogle();
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? (err as { code?: string }).code
          : undefined;

      if (code === 'auth/popup-blocked') {
        await signInWithGoogleRedirect().catch(() => {
          // handled inside AuthContext
        });
      }
    } finally {
      setSigningIn(false);
    }
  };

  if (loading) {
    return (
      <div className="p-3 border-t border-hairline">
        <div className="animate-pulse flex items-center gap-3 px-2 py-1.5">
          <div className="w-8 h-8 rounded-full bg-subtle" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3 w-24 rounded bg-subtle" />
            <div className="h-2.5 w-32 rounded bg-subtle" />
          </div>
        </div>
      </div>
    );
  }

  if (user) {
    return (
      <div className="p-3 border-t border-hairline">
        <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-elevated border border-hairline">
          <div className="flex items-center gap-2.5 min-w-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'User profile'}
                className="w-8 h-8 rounded-full object-cover ring-1 ring-hairline shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-accent-soft text-accent flex items-center justify-center shrink-0">
                <UserIcon size={15} />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink truncate">
                {user.displayName || 'Signed in'}
              </p>
              <p className="text-[11px] text-ink-muted truncate">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="p-2 rounded-lg text-ink-muted hover:text-red-500 hover:bg-subtle transition-colors shrink-0"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    );
  }

  if (isDemoMode) {
    return (
      <div className="p-3 border-t border-hairline space-y-2">
        <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-accent-soft border border-accent/25">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles size={14} className="text-accent shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink truncate">Demo Workspace</p>
              <p className="text-[11px] text-ink-secondary truncate">Session sandbox</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="p-1.5 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface/60 transition-colors"
            title="Exit demo mode"
            aria-label="Exit demo mode"
          >
            <LogOut size={14} />
          </button>
        </div>
        <button
          type="button"
          onClick={() => void handleSignIn()}
          disabled={signingIn}
          className="btn-secondary w-full py-2 text-xs"
        >
          <GoogleMark />
          <span>{signingIn ? 'Signing in...' : 'Sign in to Sync'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="p-3 border-t border-hairline space-y-2">
      {authError && (
        <div className="flex items-start gap-2 p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-[11px] text-red-400">
          <AlertCircle size={14} className="shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="leading-snug">{authError}</p>
            <button
              type="button"
              onClick={clearAuthError}
              className="underline mt-1 text-red-300 hover:text-red-200"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={() => void handleSignIn()}
        disabled={signingIn}
        className="btn-secondary w-full py-2.5 text-xs font-medium"
      >
        {signingIn ? (
          <span className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        ) : (
          <GoogleMark />
        )}
        <span>{signingIn ? 'Connecting...' : 'Sign in with Google'}</span>
      </button>
    </div>
  );
};

export default AuthButton;
