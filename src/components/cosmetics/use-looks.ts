'use client';

import { useEffect, useState } from 'react';

import { socialGet } from '@/lib/social-client';

export type PlayerLooks = { photo?: string | null; frame: string; ink: string; title: string; banner: string; paper?: string };

/**
 * Shared, batched lookup of how players look. Every name on screen asks here;
 * requests made in the same tick go out as one call, and answers are cached
 * for a few minutes so names don't flicker between screens.
 */
const cache = new Map<string, { at: number; v: PlayerLooks }>();
const waiting = new Map<string, ((v: PlayerLooks | null) => void)[]>();
let timer: number | null = null;
const TTL = 3 * 60_000;

function flush() {
  timer = null;
  const ids = Array.from(waiting.keys()).slice(0, 30);
  if (!ids.length) return;
  socialGet<{ looks: Record<string, PlayerLooks> }>(`/api/looks?ids=${ids.join(',')}`)
    .then(({ looks }) => {
      for (const id of ids) {
        const v = looks[id] ?? null;
        if (v) cache.set(id, { at: Date.now(), v });
        waiting.get(id)?.forEach((cb) => cb(v));
        waiting.delete(id);
      }
    })
    .catch(() => {
      for (const id of ids) {
        waiting.get(id)?.forEach((cb) => cb(null));
        waiting.delete(id);
      }
    })
    .finally(() => {
      if (waiting.size && !timer) timer = window.setTimeout(flush, 30);
    });
}

/** Forget a player's cached look (after you change your own). */
export const forgetLooks = (uid: string) => cache.delete(uid);

export function useLooks(uid: string | null | undefined) {
  // Remember whose answer this is, so a seat that changes hands never wears the last player's face.
  const [held, setHeld] = useState<{ id: string; v: PlayerLooks | null } | null>(null);
  const looks = !uid ? null : held?.id === uid ? held.v : cache.get(uid)?.v ?? null;
  useEffect(() => {
    if (!uid || uid === 'bot') return;
    const hit = cache.get(uid);
    if (hit && Date.now() - hit.at < TTL) {
      setHeld({ id: uid, v: hit.v });
      return;
    }
    let live = true;
    const list = waiting.get(uid) ?? [];
    list.push((v) => live && setHeld({ id: uid, v }));
    waiting.set(uid, list);
    if (!timer) timer = window.setTimeout(flush, 30);
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);
  return looks;
}
