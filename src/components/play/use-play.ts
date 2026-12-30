'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchPlayView, getCachedPlayView, setCachedPlayView } from '@/lib/play/client-cache';
import { socialPost } from '@/lib/social-client';
import type { PlayView } from '@/lib/play/server';
import type { Ask, AskAnswer } from '@/lib/play/engine';

import { usePlayLive } from './use-play-live';

export type { PlayView };

/** Live state of one word game, polled while anyone is still playing. */
export function usePlay(id: string, uid: string | null) {
  const [view, setViewState] = useState<PlayView | null>(() => getCachedPlayView(uid, id));
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);

  const setView = useCallback(
    (v: PlayView | null) => {
      if (v) setCachedPlayView(uid, id, v);
      setViewState(v);
    },
    [id, uid]
  );

  const refresh = useCallback(
    async (force = true) => {
      try {
        const v = await fetchPlayView(uid, id, { force });
        if (alive.current) {
          setViewState(v);
          setError(null);
        }
        return v;
      } catch (e) {
        if (alive.current) setError(e instanceof Error ? e.message : 'Couldn’t load the game');
        return null;
      }
    },
    [id, uid]
  );

  useEffect(() => {
    alive.current = true;
    void refresh(false);
    return () => {
      alive.current = false;
    };
  }, [id, refresh]);

  // The other player's changes arrive as a bump on the live channel; polling is only the fallback.
  const { here, focused, connected, bump, shaking, setShaking } = usePlayLive(id, refresh);
  const status = view?.status;
  const social = view?.style === 'pvp' || view?.style === 'coop' || view?.style === 'party';
  useEffect(() => {
    if (!status || status === 'done' || (!social && status === 'live')) return;
    const t = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 6000);
    return () => window.clearInterval(t);
  }, [status, social, refresh]);

  // Immediately re-sync when returning to the tab or regaining connectivity.
  useEffect(() => {
    if (!id) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    const onOnline = () => void refresh();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [id, refresh]);

  const act = useCallback(
    async (action: string, extra: Record<string, unknown> = {}) => {
      const v = await socialPost<PlayView>(`/api/play/${id}`, { action, ...extra });
      if (alive.current && v && typeof v === 'object' && 'players' in v && Array.isArray((v as PlayView).players)) {
        setCachedPlayView(uid, id, v);
        setViewState(v);
      }
      bump();
      return v;
    },
    [id, uid, bump]
  );

  const sendWord = useCallback(
    async (word: string) => {
      const r = await socialPost<{ ok: boolean; reason?: string; word?: string }>(`/api/play/${id}`, { action: 'word', word });
      if (r.ok) bump();
      return r;
    },
    [id, uid, bump]
  );

  const ask = useCallback(
    async (q: Ask) => {
      const r = await socialPost<{ ok: boolean; reason?: string; entry?: AskAnswer; done?: boolean; secret?: string }>(`/api/play/${id}`, {
        action: 'ask',
        ask: q,
      });
      void refresh();
      bump();
      return r;
    },
    [id, refresh, bump]
  );

  const sendCrosswordChat = useCallback(
    async (text: string, kind: 'text' | 'quip' = 'text') => {
      const v = await socialPost<PlayView>(`/api/play/${id}`, { action: 'cw_chat', text, kind });
      if (alive.current) {
        setCachedPlayView(uid, id, v);
        setViewState(v);
      }
      bump();
      return v;
    },
    [id, uid, bump]
  );

  return { view, error, refresh, act, sendWord, ask, sendCrosswordChat, setView, here, focused, connected, bump, shaking, setShaking };
}
