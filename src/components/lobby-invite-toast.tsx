'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Gift, Handshake, Play, Swords, X } from 'lucide-react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';

import { cn } from '@/lib/utils';
import { useFirebase } from '@/components/firebase-provider';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { NOTIFICATIONS_COLLECTION } from '@/lib/social/constants';
import { markNotificationReadAction } from '@/lib/actions/notifications';
import { playGameName } from '@/lib/play/modes';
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
  const { refresh: refreshRewards } = useRewards();
  const router = useRouter();
  const { playSound, triggerHaptic } = useSound();
  const [invite, setInvite] = useState<NotificationItem | null>(null);
  const [packGift, setPackGift] = useState<NotificationItem | null>(null);
  const [busy, setBusy] = useState(false);
  const lastSeenId = useRef<string | null>(null);
  const lastSeenGiftId = useRef<string | null>(null);
  const pathname = usePathname() ?? '/';
  const [rejoin, setRejoin] = useState<(ActiveGame & { href: string; closesAt?: number | null }) | null>(null);
  const [watchClose, setWatchClose] = useState<{ kind: 'play' | 'game'; id: string; at: number } | null>(null);

  // Whenever you are away from your last seated game, check if it is still live
  // (or close it automatically if everyone has been absent past the grace timer).
  useEffect(() => {
    if (!user || !db) return;
    const g = readActiveGame();
    if (!g) {
      setRejoin(null);
      setWatchClose(null);
      return;
    }
    const onIt = pathname.includes(`/${g.id}`);
    if (onIt) {
      setRejoin(null);
      setWatchClose(null);
      return;
    }
    const snoozed = isSnoozed(g.id);
    let live = true;
    (async () => {
      try {
        if (g.kind === 'play') {
          const v = await socialGet<{ status: string; players: string[]; absentClosesAt?: number | null }>(`/api/play/${g.id}`);
          if (v.status === 'done' || !v.players.includes(user.uid)) {
            forgetActiveGame(g.id);
            if (live) {
              setRejoin(null);
              setWatchClose(null);
            }
            return;
          }
          const closesAt = typeof v.absentClosesAt === 'number' ? v.absentClosesAt : null;
          if (live) {
            setWatchClose(closesAt ? { kind: 'play', id: g.id, at: closesAt } : null);
            if (!snoozed) setRejoin({ ...g, href: `/play/${g.id}`, closesAt });
          }
        } else {
          const gameRef = doc(db, 'games', g.id);
          const snap = await getDoc(gameRef);
          const d = snap.data() as
            | { status?: string; players?: string[]; activePlayers?: string[]; lobbyClosesAt?: string | null }
            | undefined;
          if (!d || d.status === 'completed' || !d.players?.includes(user.uid)) {
            forgetActiveGame(g.id);
            if (live) {
              setRejoin(null);
              setWatchClose(null);
            }
            return;
          }
          const closesAt = d.lobbyClosesAt ? new Date(d.lobbyClosesAt).getTime() : null;
          const allAbsent = (d.activePlayers ?? []).length === 0;
          if (closesAt && !Number.isNaN(closesAt) && allAbsent && Date.now() >= closesAt) {
            await updateDoc(gameRef, {
              status: 'completed',
              completedAt: new Date().toISOString(),
              completionMessage: 'Match closed after everyone left.',
              lobbyClosesAt: null,
              turnDeadline: null,
              matchDeadline: null,
            }).catch(() => undefined);
            forgetActiveGame(g.id);
            if (live) {
              setRejoin(null);
              setWatchClose(null);
            }
            return;
          }
          if (live) {
            const validClose = closesAt && !Number.isNaN(closesAt) ? closesAt : null;
            setWatchClose(validClose ? { kind: 'game', id: g.id, at: validClose } : null);
            if (!snoozed) {
              setRejoin({ ...g, href: d.status === 'waiting' ? `/lobby/${g.id}` : `/game/${g.id}`, closesAt: validClose });
            }
          }
        }
      } catch {
        /* gone or offline: say nothing */
      }
    })();
    return () => {
      live = false;
    };
  }, [user, db, pathname]);

  // Enforce the all-absent close deadline even while the player stays on the front page / menus.
  useEffect(() => {
    if (!watchClose || !db || !user) return;
    const delay = Math.max(0, watchClose.at - Date.now()) + 350;
    const timer = window.setTimeout(async () => {
      if (pathname.includes(`/${watchClose.id}`)) return;
      try {
        if (watchClose.kind === 'play') {
          const v = await socialGet<{ status: string }>(`/api/play/${watchClose.id}`);
          if (v.status === 'done') {
            forgetActiveGame(watchClose.id);
            setRejoin((cur) => (cur?.id === watchClose.id ? null : cur));
            setWatchClose(null);
          }
        } else {
          const gameRef = doc(db, 'games', watchClose.id);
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
            forgetActiveGame(watchClose.id);
            setRejoin((cur) => (cur?.id === watchClose.id ? null : cur));
            setWatchClose(null);
          }
        }
      } catch {
        /* ignore */
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [watchClose, db, user, pathname]);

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

  // Listen for unread pack gifts (equality-only filters: no composite index required).
  useEffect(() => {
    if (!user || !db) return;
    const q = query(
      collection(db, NOTIFICATIONS_COLLECTION),
      where('userId', '==', user.uid),
      where('read', '==', false)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const gifts = snapshot.docs
          .filter((d) => d.data().type === 'pack-gift')
          .sort((a, b) => {
            const ta = a.data().createdAt?.toMillis?.() ?? 0;
            const tb = b.data().createdAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
        if (gifts.length === 0) {
          setPackGift(null);
          return;
        }
        const docSnap = gifts[0];
        const data = docSnap.data();
        setPackGift({
          id: docSnap.id,
          type: 'pack-gift',
          payload: data.payload,
          createdAt: data.createdAt?.toDate?.().toISOString(),
          read: false,
        });
      },
      () => setPackGift(null)
    );
  }, [user, db]);

  // Announce each new pack gift once and immediately refresh the recipient's Locker.
  useEffect(() => {
    if (!packGift || packGift.id === lastSeenGiftId.current) return;
    lastSeenGiftId.current = packGift.id;
    playSound('success_green');
    triggerHaptic('medium');
    void refreshRewards();
  }, [packGift, playSound, triggerHaptic, refreshRewards]);

  const settlePackGift = async (openChat: boolean) => {
    if (!packGift || !user || busy) return;
    setBusy(true);
    const current = packGift;
    setPackGift(null);
    playSound(openChat ? 'ready' : 'cancel');
    try {
      const authToken = await user.getIdToken();
      void markNotificationReadAction(current.id, authToken).catch(() => {});
    } finally {
      setBusy(false);
    }
    if (openChat) {
      router.push('/chat');
    }
  };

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

  if (!invite && !rejoin && !packGift) return null;

  const from = str(invite?.payload?.fromDisplayName) ?? 'A friend';
  const playGame = str(invite?.payload?.game);
  const gameName = playGame ? playGameName(playGame) : null;
  const coop = str(invite?.payload?.multiplayerMode) === 'co-op' || str(invite?.payload?.style) === 'coop';
  const giftFrom = str(packGift?.payload?.fromDisplayName) ?? 'A friend';
  const giftPackName = str(packGift?.payload?.packName) ?? 'Style';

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
      {packGift && (
      <div role="alert" className={cn('sheet pointer-events-auto w-full max-w-sm animate-stamp-in p-4', !rejoin && !invite && 'mt-3')}>
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md border-2 border-ink bg-pink text-on-pink">
            <Gift className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="kicker text-sm text-pink">Pack Gift</p>
            <p className="font-display text-lg font-bold leading-snug">
              {giftFrom} sent you the {giftPackName} pack!
            </p>
            <p className="text-xs text-ink-soft">Open your chat to unwrap &amp; claim it.</p>
          </div>
          <button
            type="button"
            onClick={() => void settlePackGift(false)}
            className="-mr-1 -mt-1 grid h-8 w-8 place-items-center rounded-md hover:bg-ink/[0.06]"
            aria-label="Dismiss gift notice"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => void settlePackGift(false)} className="btn-press h-10 bg-card text-sm [--press:3px]">
            Later
          </button>
          <button type="button" onClick={() => void settlePackGift(true)} className="btn-press h-10 bg-pink text-sm text-on-pink [--press:3px]">
            Open Chat
          </button>
        </div>
      </div>
      )}
    </div>
  );
}
