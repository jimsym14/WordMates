'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { useFirebase } from '@/components/firebase-provider';
import { Button } from '@/components/ui/button';

const SYNC_TIMEOUT_SECONDS = 30;

function Spinner({ countdownSeconds }: { countdownSeconds?: number }) {
  const remaining = countdownSeconds != null ? Math.max(0, SYNC_TIMEOUT_SECONDS - countdownSeconds) : null;
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
      <p className="masthead text-5xl">WordMates</p>
      <div className="mt-6 flex gap-1.5" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="h-3 w-3 rounded-sm border-2 border-ink bg-pink animate-bump" style={{ animationDelay: `${i * 110}ms`, animationIterationCount: 'infinite' }} />
        ))}
      </div>
      <p className="kicker mt-5 text-lg">Setting the type…</p>
      {remaining != null && <p className="mt-1 text-sm text-ink-soft">Syncing your profile, {remaining}s</p>}
    </div>
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const { user, profile, isAuthReady, isProfileLoading, sessionStatus, retrySessionClaim } = useFirebase();
  const pathname = usePathname();
  const router = useRouter();
  const onLoginRoute =
    pathname?.startsWith('/login') || (process.env.NODE_ENV !== 'production' && pathname?.startsWith('/dev/'));
  const sessionBlocked = sessionStatus === 'blocked';

  const shouldRedirectToLogin = Boolean(isAuthReady && !user && !onLoginRoute);
  const waitingForProfile = Boolean(user && !onLoginRoute && isProfileLoading);
  const [syncSeconds, setSyncSeconds] = useState(0);
  const syncIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const syncResetFrameRef = useRef<number | null>(null);

  const scheduleSyncReset = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (syncResetFrameRef.current) {
      cancelAnimationFrame(syncResetFrameRef.current);
    }
    syncResetFrameRef.current = window.requestAnimationFrame(() => {
      setSyncSeconds(0);
      syncResetFrameRef.current = null;
    });
  }, []);

  useEffect(() => {
    if (!waitingForProfile || sessionBlocked) {
      if (syncIntervalRef.current) {
        clearInterval(syncIntervalRef.current);
        syncIntervalRef.current = null;
      }
      scheduleSyncReset();
      return;
    }

    scheduleSyncReset();
    const startedAt = Date.now();
    syncIntervalRef.current = setInterval(() => {
      setSyncSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);

    return () => {
      if (syncIntervalRef.current) {
        clearInterval(syncIntervalRef.current);
        syncIntervalRef.current = null;
      }
    };
  }, [scheduleSyncReset, sessionBlocked, waitingForProfile]);

  useEffect(() => {
    return () => {
      if (syncResetFrameRef.current) {
        cancelAnimationFrame(syncResetFrameRef.current);
        syncResetFrameRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!waitingForProfile || onLoginRoute) return;
    if (syncSeconds >= SYNC_TIMEOUT_SECONDS) {
      router.replace('/login?syncTimeout=1');
    }
  }, [onLoginRoute, pathname, router, syncSeconds, user, waitingForProfile]);

  useEffect(() => {
    if (shouldRedirectToLogin && !onLoginRoute) {
      router.replace('/login');
    }
  }, [isAuthReady, onLoginRoute, pathname, router, shouldRedirectToLogin]);

  if (sessionBlocked && !onLoginRoute) {
    return <SessionConflictScreen onRetry={retrySessionClaim} />;
  }

  if (onLoginRoute) {
    if (!isAuthReady) {
      return <Spinner />;
    }
    return <>{children}</>;
  }

  if (!isAuthReady || shouldRedirectToLogin || waitingForProfile) {
    return <Spinner countdownSeconds={waitingForProfile ? syncSeconds : undefined} />;
  }

  return <>{children}</>;
}

function SessionConflictScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="grid min-h-[100dvh] place-items-center px-6">
      <div className="w-full max-w-sm text-center">
        <span className="stamp text-2xl text-tomato">Hold the press</span>
        <h2 className="mt-6 font-display text-3xl font-extrabold">You’re signed in somewhere else</h2>
        <p className="mt-3 leading-relaxed text-ink-soft">
          Close WordMates there, or wait a few seconds for it to disconnect, then try again.
        </p>
        <Button className="mt-8 w-full" onClick={onRetry}>
          Try again
        </Button>
      </div>
    </div>
  );
}
