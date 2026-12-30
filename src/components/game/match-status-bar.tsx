'use client';

import { useEffect, useRef, useState } from 'react';
import { Wifi, WifiOff } from 'lucide-react';

import { cn } from '@/lib/utils';

/**
 * Slim, non-blocking connection & peer-focus status pill for live games.
 * Debounces offline transitions by 2.5s so micro-blips stay completely invisible.
 */
export function MatchStatusBar({
  connected = true,
  peerName,
  peerHere,
  peerFocused,
  className,
}: {
  connected?: boolean;
  peerName?: string | null;
  peerHere?: boolean;
  peerFocused?: boolean;
  className?: string;
}) {
  const [browserOnline, setBrowserOnline] = useState(true);
  const [showOffline, setShowOffline] = useState(false);
  const [showBack, setShowBack] = useState(false);
  const wasOfflineRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setBrowserOnline(navigator.onLine);
    const onUp = () => setBrowserOnline(true);
    const onDown = () => setBrowserOnline(false);
    window.addEventListener('online', onUp);
    window.addEventListener('offline', onDown);
    return () => {
      window.removeEventListener('online', onUp);
      window.removeEventListener('offline', onDown);
    };
  }, []);

  const isUp = browserOnline && connected;

  useEffect(() => {
    if (!isUp) {
      setShowBack(false);
      // Wait 2.5s when browser is truly offline, 6s when RTDB socket sleeps on mobile Safari while online.
      const delayMs = !browserOnline ? 2500 : 6000;
      const t = window.setTimeout(() => {
        wasOfflineRef.current = true;
        setShowOffline(true);
        setShowBack(false);
      }, delayMs);
      return () => window.clearTimeout(t);
    }

    setShowOffline(false);
    if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      setShowBack(true);
      const t = window.setTimeout(() => setShowBack(false), 1800);
      return () => window.clearTimeout(t);
    }
  }, [isUp, browserOnline]);

  if (showOffline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          'mx-auto my-1 flex w-fit items-center gap-1.5 rounded-full border-2 border-ink bg-sun px-3 py-0.5 text-[0.72rem] font-extrabold text-on-sun shadow-print-sm animate-press-in',
          className
        )}
      >
        <WifiOff className="h-3.5 w-3.5 shrink-0" />
        <span>{browserOnline ? 'Live updates paused. Reconnecting…' : 'Offline — reconnecting…'}</span>
      </div>
    );
  }

  if (showBack) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          'mx-auto my-1 flex w-fit items-center gap-1.5 rounded-full border-2 border-ink bg-kelly px-3 py-0.5 text-[0.72rem] font-extrabold text-on-kelly shadow-print-sm animate-press-in',
          className
        )}
      >
        <Wifi className="h-3.5 w-3.5 shrink-0" />
        <span>Back online</span>
      </div>
    );
  }

  if (peerName && peerHere === false) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          'mx-auto mt-1 flex w-fit items-center gap-1.5 rounded-full border border-ink/25 bg-card/90 px-2.5 py-0.5 text-[0.68rem] font-bold text-ink-soft',
          className
        )}
      >
        <span className="h-1.5 w-1.5 rounded-full border border-current opacity-60" aria-hidden />
        <span>{peerName} disconnected — waiting…</span>
      </div>
    );
  }

  if (peerName && peerHere === true && peerFocused === false) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          'mx-auto mt-1 flex w-fit items-center gap-1.5 rounded-full border border-sun/60 bg-sun/15 px-2.5 py-0.5 text-[0.68rem] font-bold text-ink-soft',
          className
        )}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-sun" aria-hidden />
        <span>{peerName} switched tabs</span>
      </div>
    );
  }

  return null;
}
