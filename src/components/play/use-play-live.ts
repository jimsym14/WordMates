'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { onDisconnect, onValue, ref, remove, serverTimestamp, set } from 'firebase/database';

import { useFirebase } from '@/components/firebase-provider';

function shallowBoolMapEqual(a: Record<string, boolean>, b: Record<string, boolean>) {
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) {
    if (a[k] !== b[k]) return false;
  }
  return true;
}

/**
 * Live channel for one word game, over RTDB (`games/play_<id>/…`, already open
 * to signed-in players in database.rules.json):
 *  - presence/<uid>: 3-state presence (online + focused + lastSeen). Re-arms on
 *    every `.info/connected` reconnect; removed on pagehide/unmount/disconnect.
 *  - typing/<uid>/at: a bump after every change I make, without wiping sibling
 *    nodes (`/cw`, `/speed`, `/shaking`).
 */
export function usePlayLive(playId: string | null, onRemoteChange?: () => void) {
  const { rtdb, user } = useFirebase();
  const uid = user?.uid ?? null;
  const [here, setHere] = useState<Record<string, boolean>>({});
  const [focused, setFocused] = useState<Record<string, boolean>>({});
  const [connected, setConnected] = useState(true);
  const hasConnectedOnceRef = useRef(false);
  // Who is holding the dice right now (Anything duel), so the other side sees them shake.
  const [shaking, setShakingMap] = useState<Record<string, boolean>>({});
  const remoteRef = useRef(onRemoteChange);
  useEffect(() => {
    remoteRef.current = onRemoteChange;
  }, [onRemoteChange]);

  const base = playId ? `games/play_${playId}` : null;

  useEffect(() => {
    if (!rtdb || !uid || !base) return;
    const mine = ref(rtdb, `${base}/presence/${uid}`);
    const connectedRef = ref(rtdb, '.info/connected');

    const writePresence = (isFocused: boolean) => {
      onDisconnect(mine)
        .remove()
        .then(() =>
          set(mine, {
            online: true,
            focused: isFocused,
            lastSeen: serverTimestamp(),
          })
        )
        .catch(() => {});
    };

    const leave = () => void remove(mine).catch(() => {});

    const unsubConn = onValue(
      connectedRef,
      (snap) => {
        const isUp = Boolean(snap.val());
        if (isUp) {
          hasConnectedOnceRef.current = true;
          setConnected(true);
          writePresence(document.visibilityState === 'visible');
        } else if (hasConnectedOnceRef.current || (typeof navigator !== 'undefined' && !navigator.onLine)) {
          setConnected(false);
        }
      },
      () => {}
    );

    const onVis = () => {
      writePresence(document.visibilityState === 'visible');
    };
    const onPageHide = () => {
      leave();
    };
    const onPageShow = () => {
      writePresence(document.visibilityState === 'visible');
    };

    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);

    const unsubPresence = onValue(
      ref(rtdb, `${base}/presence`),
      (snap) => {
        const v = (snap.val() ?? {}) as Record<string, { online?: boolean; focused?: boolean }>;
        const nextHere: Record<string, boolean> = {};
        const nextFocused: Record<string, boolean> = {};
        for (const [k, p] of Object.entries(v)) {
          const online = Boolean(p?.online);
          nextHere[k] = online;
          nextFocused[k] = online && p?.focused !== false;
        }
        setHere((prev) => (shallowBoolMapEqual(prev, nextHere) ? prev : nextHere));
        setFocused((prev) => (shallowBoolMapEqual(prev, nextFocused) ? prev : nextFocused));
      },
      () => {}
    );

    let first = true;
    const last: Record<string, number> = {};
    const unsubBump = onValue(
      ref(rtdb, `${base}/typing`),
      (snap) => {
        const v = (snap.val() ?? {}) as Record<string, { at?: number; shaking?: boolean }>;
        const nextShaking = Object.fromEntries(
          Object.entries(v)
            .filter(([k]) => k !== uid)
            .map(([k, b]) => [k, Boolean(b?.shaking)])
        );
        setShakingMap((prev) => (shallowBoolMapEqual(prev, nextShaking) ? prev : nextShaking));
        let changed = false;
        for (const [k, b] of Object.entries(v)) {
          if (k === uid) continue;
          if ((b?.at ?? 0) !== last[k]) changed = true;
          last[k] = b?.at ?? 0;
        }
        if (!first && changed) remoteRef.current?.();
        first = false;
      },
      () => {}
    );

    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
      unsubConn();
      unsubPresence();
      unsubBump();
      leave();
      void onDisconnect(mine).cancel().catch(() => {});
    };
  }, [rtdb, uid, base]);

  const bump = useCallback(() => {
    if (!rtdb || !uid || !base) return;
    // Write ONLY to `/at` so sibling nodes (`/cw`, `/speed`, `/shaking`) are never wiped!
    void set(ref(rtdb, `${base}/typing/${uid}/at`), serverTimestamp()).catch(() => {});
  }, [rtdb, uid, base]);

  const setShaking = useCallback(
    (on: boolean) => {
      if (!rtdb || !uid || !base) return;
      void set(ref(rtdb, `${base}/typing/${uid}/shaking`), on).catch(() => {});
    },
    [rtdb, uid, base]
  );

  return { here, focused, connected, bump, shaking, setShaking };
}
