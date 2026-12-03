'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { onDisconnect, onValue, ref, remove, serverTimestamp, set } from 'firebase/database';

import { useFirebase } from '@/components/firebase-provider';

/**
 * Live channel for one word game, over RTDB (`games/play_<id>/…`, already open
 * to signed-in players in database.rules.json):
 *  - presence/<uid>: here while this screen is open and visible; removed on leave or disconnect.
 *  - typing/<uid>: a bump after every change I make, so the other side refreshes
 *    at once instead of waiting for its next poll.
 */
export function usePlayLive(playId: string | null, onRemoteChange?: () => void) {
  const { rtdb, user } = useFirebase();
  const uid = user?.uid ?? null;
  const [here, setHere] = useState<Record<string, boolean>>({});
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
    const enter = () => {
      if (document.visibilityState !== 'visible') return;
      onDisconnect(mine)
        .remove()
        .then(() => set(mine, { online: true, lastSeen: serverTimestamp() }))
        .catch(() => {});
    };
    const leave = () => void remove(mine).catch(() => {});
    enter();
    const onVis = () => (document.visibilityState === 'visible' ? enter() : leave());
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', leave);

    const unsubPresence = onValue(
      ref(rtdb, `${base}/presence`),
      (snap) => {
        const v = (snap.val() ?? {}) as Record<string, { online?: boolean }>;
        setHere(Object.fromEntries(Object.entries(v).map(([k, p]) => [k, Boolean(p?.online)])));
      },
      () => {}
    );

    let first = true;
    const last: Record<string, number> = {};
    const unsubBump = onValue(
      ref(rtdb, `${base}/typing`),
      (snap) => {
        const v = (snap.val() ?? {}) as Record<string, { at?: number; shaking?: boolean }>;
        setShakingMap(Object.fromEntries(Object.entries(v).filter(([k]) => k !== uid).map(([k, b]) => [k, Boolean(b?.shaking)])));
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
      window.removeEventListener('pagehide', leave);
      unsubPresence();
      unsubBump();
      leave();
      void onDisconnect(mine).cancel().catch(() => {});
    };
  }, [rtdb, uid, base]);

  const bump = useCallback(() => {
    if (!rtdb || !uid || !base) return;
    void set(ref(rtdb, `${base}/typing/${uid}`), { at: serverTimestamp() }).catch(() => {});
  }, [rtdb, uid, base]);

  const setShaking = useCallback(
    (on: boolean) => {
      if (!rtdb || !uid || !base) return;
      // A child of my typing node: allowed by the existing rules, and it doesn't count as a bump.
      void set(ref(rtdb, `${base}/typing/${uid}/shaking`), on).catch(() => {});
    },
    [rtdb, uid, base]
  );

  return { here, bump, shaking, setShaking };
}
