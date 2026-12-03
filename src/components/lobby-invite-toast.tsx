'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Handshake, Play, Swords, X } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';

import { cn } from '@/lib/utils';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { NOTIFICATIONS_COLLECTION } from '@/lib/social/constants';
import { markNotificationReadAction } from '@/lib/actions/notifications';
import { WORD_GAME_BY_ID, type WordGameId } from '@/lib/play/modes';
import type { NotificationItem } from '@/types/social';
import { socialGet } from '@/lib/social-client';
import { forgetActiveGame, isSnoozed, readActiveGame, snoozeActiveGame, type ActiveGame } from '@/lib/active-game';

const str = (value: unknown) => (typeof value === 'string' && value.trim() ? value : null);

/**
 * Game alerts: one stack of telegrams at the top of the screen.
 *  - Rejoin: you came back to the site while still seated in a game.
 *  - Invite: a friend saved you a seat. Accept goes straight in (passcode
 *    included); dismiss marks it read.
 */
export function LobbyInviteToast() {
  const { user, db } = useFirebase();
  const router = useRouter();
  const { playSound, triggerHaptic } = useSound();
  const [invite, setInvite] = useState<NotificationItem | null>(null);
  const [busy, setBusy] = useState(false);
  const lastSeenId = useRef<string | null>(null);
  const pathname = usePathname() ?? '/';
  const [rejoin, setRejoin] = useState<(ActiveGame & { href: string }) | null>(null);
  const checked = useRef(false);

  // Once per visit: are you still seated somewhere? Check with the server before asking.
  useEffect(() => {
    if (!user || !db || checked.current) return;
    checked.current = true;
    const g = readActiveGame();
    if (!g || isSnoozed(g.id)) return;
    const onIt = pathname.includes(`/${g.id}`);
    if (onIt) return;
    let live = true;
    (async () => {
      try {
        if (g.kind === 'play') {
          const v = await socialGet<{ status: string; players: string[] }>(`/api/play/${g.id}`);
          if (v.status === 'done' || !v.players.includes(user.uid)) return forgetActiveGame(g.id);
          if (live) setRejoin({ ...g, href: `/play/${g.id}` });
        } else {
          const snap = await getDoc(doc(db, 'games', g.id));
          const d = snap.data() as { status?: string; players?: string[] } | undefined;
          if (!d || d.status === 'completed' || !d.players?.includes(user.uid)) return forgetActiveGame(g.id);
          if (live) setRejoin({ ...g, href: d.status === 'waiting' ? `/lobby/${g.id}` : `/game/${g.id}` });
        }
      } catch {
        /* gone or offline: say nothing */
      }
    })();
    return () => {
      live = false;
    };
  }, [user, db, pathname]);

  // Walking into the game yourself answers the question.
  useEffect(() => {
    if (rejoin && pathname.includes(`/${rejoin.id}`)) setRejoin(null);
  }, [pathname, rejoin]);

  useEffect(() => {
    if (!rejoin) return;
    playSound('notif_default');
    triggerHaptic('light');
  }, [rejoin, playSound, triggerHaptic]);

  useEffect(() => {
    if (!user || !db) return;
    const q = query(
      collection(db, NOTIFICATIONS_COLLECTION),
      where('userId', '==', user.uid),
      where('type', '==', 'game-invite'),
      where('read', '==', false),
      orderBy('createdAt', 'desc'),
      limit(1)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          setInvite(null);
          return;
        }
        const doc = snapshot.docs[0];
        const data = doc.data();
        setInvite({
          id: doc.id,
          type: 'game-invite',
          payload: data.payload,
          createdAt: data.createdAt?.toDate?.().toISOString(),
          read: false,
        });
      },
      () => setInvite(null)
    );
  }, [user, db]);

  // Announce each new invite once.
  useEffect(() => {
    if (!invite || invite.id === lastSeenId.current) return;
    lastSeenId.current = invite.id;
    playSound('notif_default');
    triggerHaptic('medium');
  }, [invite, playSound, triggerHaptic]);

  const settle = async (accept: boolean) => {
    if (!invite || !user || busy) return;
    setBusy(true);
    const current = invite;
    setInvite(null);
    playSound(accept ? 'ready' : 'cancel');
    try {
      const authToken = await user.getIdToken();
      void markNotificationReadAction(current.id, authToken).catch(() => {});
    } finally {
      setBusy(false);
    }
    if (!accept) return;
    const playId = str(current.payload?.playId);
    if (playId) {
      router.push(`/play/${playId}`);
      return;
    }
    const lobbyId = str(current.payload?.lobbyId);
    if (!lobbyId) return;
    const passcode = str(current.payload?.passcode);
    router.push(passcode ? `/lobby/${lobbyId}?passcode=${encodeURIComponent(passcode)}` : `/lobby/${lobbyId}`);
  };

  if (!invite && !rejoin) return null;

  const from = str(invite?.payload?.fromDisplayName) ?? 'A friend';
  const playGame = str(invite?.payload?.game);
  const gameName = playGame ? WORD_GAME_BY_ID.get(playGame as WordGameId)?.name ?? null : null;
  const coop = str(invite?.payload?.multiplayerMode) === 'co-op' || str(invite?.payload?.style) === 'coop';

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[90] flex flex-col items-center gap-2 px-3 pt-safe" aria-live="polite">
      {rejoin && (
        <div role="alert" className="sheet pointer-events-auto mt-3 w-full max-w-sm animate-stamp-in overflow-hidden p-0">
          <div className="flex items-start gap-3 p-4 pb-3">
            <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-md border-2 border-ink bg-kelly text-on-kelly">
              <Play className="h-5 w-5 fill-current" />
              <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-paper bg-tomato">
                <span className="absolute inset-0 animate-ping rounded-full bg-tomato" />
              </span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-bold leading-snug">You’re still in {rejoin.label}</p>
              <p className="text-sm text-ink-soft">Your seat is waiting.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                snoozeActiveGame(rejoin.id);
                setRejoin(null);
                playSound('cancel');
              }}
              className="-mr-1 -mt-1 grid h-8 w-8 place-items-center rounded-md hover:bg-ink/[0.06]"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-[auto_1fr] gap-2 border-t-2 border-ink bg-paper-sunk/60 p-3">
            <button
              type="button"
              onClick={() => {
                snoozeActiveGame(rejoin.id);
                setRejoin(null);
                playSound('cancel');
              }}
              className="btn-press h-10 bg-card px-4 text-sm [--press:3px]"
            >
              Not now
            </button>
            <button
              type="button"
              onClick={() => {
                playSound('ready');
                const href = rejoin.href;
                setRejoin(null);
                router.push(href);
              }}
              className="btn-press h-10 bg-kelly text-sm text-on-kelly [--press:3px]"
            >
              Back to the game
            </button>
          </div>
        </div>
      )}
      {invite && (
      <div role="alert" className={cn('sheet sheet-cobalt pointer-events-auto w-full max-w-sm animate-stamp-in p-4', !rejoin && 'mt-3')}>
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md border-2 border-ink bg-cobalt text-on-cobalt">
            {coop ? <Handshake className="h-5 w-5" /> : <Swords className="h-5 w-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="kicker text-sm text-cobalt">Invite</p>
            <p className="font-display text-lg font-bold leading-snug">
              {gameName
                ? coop
                  ? `${from} wants a partner for ${gameName}.`
                  : `${from} challenges you to ${gameName}.`
                : `${from} saved you a seat${coop ? ' at a co-op table' : ''}.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void settle(false)}
            className="-mr-1 -mt-1 grid h-8 w-8 place-items-center rounded-md hover:bg-ink/[0.06]"
            aria-label="Dismiss invite"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => void settle(false)} className="btn-press h-10 bg-card text-sm [--press:3px]">
            Not now
          </button>
          <button type="button" onClick={() => void settle(true)} className="btn-press h-10 bg-pink text-sm text-on-pink [--press:3px]">
            {gameName ? 'Play' : 'Join the table'}
          </button>
        </div>
      </div>
      )}
    </div>
  );
}
