'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { doc, getDoc, updateDoc } from 'firebase/firestore';

import { useFirebase } from '@/components/firebase-provider';
import {
  ACTIVE_GAME_EVENT,
  forgetActiveGame,
  isSnoozed,
  readActiveGame,
  snoozeActiveGame,
  type ActiveGame,
} from '@/lib/active-game';
import { socialGet } from '@/lib/social-client';

export interface VerifiedActiveGame extends ActiveGame {
  href: string;
  closesAt: number | null;
}

/**
 * Checks the browser's remembered active game against Firestore / `/api/play/{id}`,
 * auto-closes expired all-absent matches, and stays synced across `ActiveGameStrip`,
 * `LobbyInviteToast`, and `MobileTabBar`.
 */
export function useVerifiedActiveGame() {
  const { user, db } = useFirebase();
  const pathname = usePathname() ?? '/';
  const [activeGame, setActiveGame] = useState<VerifiedActiveGame | null>(null);
  const [snoozed, setSnoozed] = useState(false);
  const [rev, setRev] = useState(0);

  useEffect(() => {
    const bump = () => setRev((n) => n + 1);
    window.addEventListener(ACTIVE_GAME_EVENT, bump);
    window.addEventListener('storage', bump);
    return () => {
      window.removeEventListener(ACTIVE_GAME_EVENT, bump);
      window.removeEventListener('storage', bump);
    };
  }, []);

  useEffect(() => {
    if (!user || !db) {
      setActiveGame(null);
      setSnoozed(false);
      return;
    }
    const g = readActiveGame();
    if (!g) {
      setActiveGame(null);
      setSnoozed(false);
      return;
    }
    const onIt = pathname.includes(`/${g.id}`);
    setSnoozed(isSnoozed(g.id));
    if (onIt) {
      setActiveGame(null);
      return;
    }

    let alive = true;
    (async () => {
      try {
        if (g.kind === 'play') {
          const v = await socialGet<{ status: string; players: string[]; absentClosesAt?: number | null }>(
            `/api/play/${encodeURIComponent(g.id)}`
          );
          if (v.status === 'done' || !v.players.includes(user.uid)) {
            forgetActiveGame(g.id);
            if (alive) setActiveGame(null);
            return;
          }
          const closesAt = typeof v.absentClosesAt === 'number' ? v.absentClosesAt : null;
          if (alive) {
            setActiveGame({ ...g, href: `/play/${g.id}`, closesAt });
          }
        } else {
          const gameRef = doc(db, 'games', g.id);
          const snap = await getDoc(gameRef);
          const d = snap.data() as
            | { status?: string; players?: string[]; activePlayers?: string[]; lobbyClosesAt?: string | null }
            | undefined;
          if (!d || d.status === 'completed' || !d.players?.includes(user.uid)) {
            forgetActiveGame(g.id);
            if (alive) setActiveGame(null);
            return;
          }
          const rawClose = d.lobbyClosesAt ? new Date(d.lobbyClosesAt).getTime() : null;
          const validClose = rawClose && !Number.isNaN(rawClose) ? rawClose : null;
          const allAbsent = (d.activePlayers ?? []).length === 0;
          if (validClose && allAbsent && Date.now() >= validClose) {
            await updateDoc(gameRef, {
              status: 'completed',
              completedAt: new Date().toISOString(),
              completionMessage: 'Match closed after everyone left.',
              lobbyClosesAt: null,
              turnDeadline: null,
              matchDeadline: null,
            }).catch(() => undefined);
            forgetActiveGame(g.id);
            if (alive) setActiveGame(null);
            return;
          }
          if (alive) {
            setActiveGame({
              ...g,
              href: d.status === 'waiting' ? `/lobby/${g.id}` : `/game/${g.id}`,
              closesAt: validClose,
            });
          }
        }
      } catch {
        /* offline or gone */
      }
    })();

    return () => {
      alive = false;
    };
  }, [user, db, pathname, rev]);

  // Auto-clean when `closesAt` hits zero even if the player stays on menus.
  useEffect(() => {
    if (!activeGame?.closesAt || !db || !user) return;
    const delay = Math.max(0, activeGame.closesAt - Date.now()) + 400;
    const timer = window.setTimeout(async () => {
      if (pathname.includes(`/${activeGame.id}`)) return;
      try {
        if (activeGame.kind === 'play') {
          const v = await socialGet<{ status: string }>(`/api/play/${encodeURIComponent(activeGame.id)}`);
          if (v.status === 'done') {
            forgetActiveGame(activeGame.id);
            setActiveGame((cur) => (cur?.id === activeGame.id ? null : cur));
          }
        } else {
          const gameRef = doc(db, 'games', activeGame.id);
          const snap = await getDoc(gameRef);
          const d = snap.data() as
            | { status?: string; activePlayers?: string[]; lobbyClosesAt?: string | null }
            | undefined;
          const closesAt = d?.lobbyClosesAt ? new Date(d.lobbyClosesAt).getTime() : null;
          if (
            !d ||
            d.status === 'completed' ||
            (closesAt && !Number.isNaN(closesAt) && (d.activePlayers ?? []).length === 0 && Date.now() >= closesAt)
          ) {
            if (d && d.status !== 'completed') {
              await updateDoc(gameRef, {
                status: 'completed',
                completedAt: new Date().toISOString(),
                completionMessage: 'Match closed after everyone left.',
                lobbyClosesAt: null,
                turnDeadline: null,
                matchDeadline: null,
              }).catch(() => undefined);
            }
            forgetActiveGame(activeGame.id);
            setActiveGame((cur) => (cur?.id === activeGame.id ? null : cur));
          }
        }
      } catch {
        /* ignore */
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [activeGame, db, user, pathname]);

  const snooze = useCallback((id: string) => {
    snoozeActiveGame(id);
    setSnoozed(true);
  }, []);

  const dismiss = useCallback((id: string) => {
    forgetActiveGame(id);
    setActiveGame((cur) => (cur?.id === id ? null : cur));
  }, []);

  return { activeGame, snoozed, snooze, dismiss };
}
