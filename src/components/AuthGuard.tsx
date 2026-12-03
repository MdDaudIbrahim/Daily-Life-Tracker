import React from 'react';
import { Sparkles, ShieldCheck, Cloud } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

interface AuthGuardProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  featureName?: string;
}

const AuthGuard: React.FC<AuthGuardProps> = ({
  children,
  fallback,
  featureName = 'this workspace',
}) => {
  const { user, isDemoMode, loading, signInWithGoogle, enterDemoMode } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[340px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-accent border-t-transparent animate-spin" />
          <p className="text-xs font-mono text-ink-muted uppercase tracking-wider">
            Verifying session
          </p>
        </div>
      </div>
    );
  }

  if (!user && !isDemoMode) {
    if (fallback) {
      return <>{fallback}</>;
    }

    return (
      <div className="flex items-center justify-center min-h-[460px] px-4">
        <div className="surface-card max-w-md w-full p-8 text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-white dark:bg-[#e8e8e8] border border-hairline dark:border-white/10 shadow-xs p-2.5 flex items-center justify-center">
            <img
              src="/logo-mark.png"
              alt="Daily Life Tracker"
              className="w-full h-full object-contain"
            />
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-accent font-semibold">
              Daily Life Tracker
            </p>
            <h2 className="text-2xl font-bold text-ink">Sign in to unlock {featureName}</h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Keep your personal expenses, notes, routines, and class schedules synchronized across
              devices with Google authentication, or test the full interface right now in Demo Mode.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="btn-primary w-full py-3"
            >
              <span>Continue with Google</span>
            </button>
            <button
              type="button"
              onClick={enterDemoMode}
              className="btn-secondary w-full py-2.5"
            >
              <Sparkles size={15} className="text-accent" />
              <span>Explore in Demo Mode</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-hairline text-left">
            <div className="flex items-center gap-2 text-xs text-ink-muted">
              <Cloud size={14} className="text-accent shrink-0" />
              <span>Instant cloud sync</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-ink-muted">
              <ShieldCheck size={14} className="text-emerald-500 shrink-0" />
              <span>Private workspace</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export default AuthGuard;
