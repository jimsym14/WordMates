'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { onDisconnect, onValue, ref, remove, serverTimestamp, set } from 'firebase/database';
import { useFirebase } from '@/components/firebase-provider';

export type TypingState = {
  guess: string;
  rowIndex: number;
  timestamp: number;
};

const SEND_INTERVAL_MS = 45;

/**
 * Live "who is typing what" over Realtime Database.
 *
 * Latency notes: writes are coalesced to at most one per ~45ms (the latest value
 * always wins, nothing is dropped at the end), `onDisconnect` is registered once
 * instead of on every keystroke (that was an extra round-trip per letter), and
 * the listener only commits state when the payload actually changed.
 */
export function useGameTyping(gameId: string | null, isEnabled: boolean = true) {
  const { rtdb, user } = useFirebase();
  const [peerTyping, setPeerTyping] = useState<Record<string, TypingState>>({});
  const lastSerialized = useRef('');
  const pending = useRef<{ guess: string; rowIndex: number } | null>(null);
  const lastSentAt = useRef(0);
  const lastSentValue = useRef<string | null>(null);
  const timer = useRef<number | null>(null);
  const disconnectArmed = useRef(false);

  const uid = user?.uid ?? null;

  const flush = useCallback(() => {
    timer.current = null;
    if (!rtdb || !gameId || !uid || !pending.current) return;
    const { guess, rowIndex } = pending.current;
    pending.current = null;
    const key = `${rowIndex}:${guess}`;
    if (key === lastSentValue.current) return;
    lastSentValue.current = key;
    lastSentAt.current = performance.now();
    const myRef = ref(rtdb, `games/${gameId}/typing/${uid}`);
    if (!disconnectArmed.current) {
      disconnectArmed.current = true;
      onDisconnect(myRef).remove().catch(() => {
        disconnectArmed.current = false;
      });
    }
    set(myRef, { guess, rowIndex, timestamp: serverTimestamp() }).catch((err) =>
      console.error('Failed to broadcast typing:', err)
    );
  }, [rtdb, gameId, uid]);

  const broadcastTyping = useCallback(
    (guess: string, rowIndex: number) => {
      if (!isEnabled || !rtdb || !gameId || !uid) return;
      pending.current = { guess, rowIndex };
      if (timer.current !== null) return;
      const since = performance.now() - lastSentAt.current;
      if (since >= SEND_INTERVAL_MS) {
        flush();
      } else {
        timer.current = window.setTimeout(flush, SEND_INTERVAL_MS - since);
      }
    },
    [flush, gameId, isEnabled, rtdb, uid]
  );

  const clearTyping = useCallback(() => {
    if (!isEnabled || !rtdb || !gameId || !uid) return;
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    pending.current = null;
    lastSentValue.current = null;
    remove(ref(rtdb, `games/${gameId}/typing/${uid}`)).catch(() => {});
  }, [rtdb, gameId, uid, isEnabled]);

  useEffect(() => {
    if (!isEnabled || !rtdb || !gameId) {
      setPeerTyping({});
      return;
    }
    const unsubscribe = onValue(ref(rtdb, `games/${gameId}/typing`), (snapshot) => {
      const data = (snapshot.val() as Record<string, TypingState> | null) ?? {};
      if (uid) delete data[uid];
      const serialized = JSON.stringify(
        Object.entries(data).map(([k, v]) => [k, v?.guess ?? '', v?.rowIndex ?? -1])
      );
      if (serialized === lastSerialized.current) return;
      lastSerialized.current = serialized;
      setPeerTyping(data);
    });
    return () => unsubscribe();
  }, [rtdb, gameId, isEnabled, uid]);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    []
  );

  return { peerTyping, broadcastTyping, clearTyping };
}
