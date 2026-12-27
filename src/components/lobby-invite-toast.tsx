'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Gift, Handshake, Play, Swords, X } from 'lucide-react';
import { collection, doc, getDoc, onSnapshot, query, where } from 'firebase/firestore';

import { cn } from '@/lib/utils';
import { useFirebase } from '@/components/firebase-provider';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { useNotifications } from '@/components/notifications-provider';
import { useVerifiedActiveGame } from '@/hooks/use-verified-active-game';
import { NOTIFICATIONS_COLLECTION } from '@/lib/social/constants';
import { markNotificationReadAction } from '@/lib/actions/notifications';
import { isInQuietHours } from '@/lib/notifications/prefs';
import { playGameName } from '@/lib/play/modes';
import type { NotificationItem } from '@/types/social';
import { socialGet } from '@/lib/social-client';

const ACTIVE_GAME_RE = /^\/(game|play|speed|daily)(\/|$)/;
const str = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);

const fmtCountdown = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Smart, non-annoying game alert manager:
 *  - Rejoin card (with live countdown, chiming only once per game ID).
 *  - Game invites (validated against server so stale/full lobbies never waste a tap).
 *  - Style pack gifts.
 *  - Respects user notification prefs: Quiet Pill mode during live games,
 *    Inbox-only mute mode, quiet hours, and separate alert sound/haptic toggles.
 */
export function LobbyInviteToast() {
  const { user, db } = useFirebase();
  const { refresh: refreshRewards } = useRewards();
  const { prefs } = useNotifications();
  const router = useRouter();
  const pathname = usePathname() ?? '/';
  const { playSound, triggerHaptic } = useSound();
  const { activeGame, snoozed, snooze } = useVerifiedActiveGame();

  const [invite, setInvite] = useState<NotificationItem | null>(null);
  const [packGift, setPackGift] = useState<NotificationItem | null>(null);
  const [quietDismissedId, setQuietDismissedId] = useState<string | null>(null);
  const [switchConfirm, setSwitchConfirm] = useState<{ label: string; href: string; notifId?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const lastSeenInviteId = useRef<string | null>(null);
  const lastSeenGiftId = useRef<string | null>(null);
  const rejoinChimedIdRef = useRef<string | null>(null);

  const isLiveGame = ACTIVE_GAME_RE.test(pathname);
  const rejoin = activeGame && !snoozed ? activeGame : null;

  // Tick countdown only when a rejoin card has an active close timer.
  useEffect(() => {
    if (!rejoin?.closesAt) return;
    setNowMs(Date.now());
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [rejoin?.closesAt]);

  const alertFeedback = (soundId: 'notif_default' | 'success_green', haptic: 'light' | 'medium') => {
    if (prefs.sound) playSound(soundId);
    if (prefs.vibrate) triggerHaptic(haptic);
  };

  // Chime at most ONCE per active game id (never on every route change).
  useEffect(() => {
    if (!rejoin) return;
    if (rejoinChimedIdRef.current === rejoin.id) return;
    rejoinChimedIdRef.current = rejoin.id;
    alertFeedback('notif_default', 'light');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rejoin?.id]);

  // Listen to unread game invites & pack gifts (equality-only filter: no composite index required).
  useEffect(() => {
    if (!user || !db) {
      setInvite(null);
      setPackGift(null);
      return;
    }
    const q = query(
      collection(db, NOTIFICATIONS_COLLECTION),
      where('userId', '==', user.uid),
      where('read', '==', false)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const docs = snapshot.docs.map((d) => ({ id: d.id, data: d.data() }));
        const sortByTime = (a: { data: Record<string, unknown> }, b: { data: Record<string, unknown> }) => {
          const ta = (a.data.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const tb = (b.data.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return tb - ta;
        };

        const invites = docs.filter((x) => x.data.type === 'game-invite').sort(sortByTime);
        const gifts = docs.filter((x) => x.data.type === 'pack-gift').sort(sortByTime);

        if (invites.length === 0) {
          setInvite(null);
        } else {
          const top = invites[0];
          const item: NotificationItem = {
            id: top.id,
            type: 'game-invite',
            payload: (top.data.payload as Record<string, unknown>) ?? null,
            createdAt: (top.data.createdAt as { toDate?: () => Date } | undefined)?.toDate?.()?.toISOString?.() ?? null,
            read: false,
          };
          // Validate invite target before popping it up, so dead/full invites quietly self-clean.
          const playId = str(item.payload?.playId);
          const lobbyId = str(item.payload?.lobbyId);
          void (async () => {
            let valid = true;
            try {
              if (playId) {
                const v = await socialGet<{ status: string; players?: string[]; game?: string; imposter?: { config?: { maxPlayers?: number } } | null }>(
                  `/api/play/${encodeURIComponent(playId)}`
                );
                if (v.status === 'done') valid = false;
                else if (v.game === 'imposter' && (v.players?.length ?? 0) >= (v.imposter?.config?.maxPlayers ?? 10)) valid = false;
                else if (v.game !== 'imposter' && v.status !== 'open' && !v.players?.includes(user.uid)) valid = false;
              } else if (lobbyId) {
                const snap = await getDoc(doc(db, 'games', lobbyId));
                const d = snap.data() as { status?: string; players?: string[] } | undefined;
                if (!d || (d.status !== 'waiting' && !d.players?.includes(user.uid))) valid = false;
              }
            } catch {
              valid = false;
            }
            if (!valid) {
              const token = await user.getIdToken().catch(() => null);
              if (token) void markNotificationReadAction(item.id, token).catch(() => {});
              setInvite((cur) => (cur?.id === item.id ? null : cur));
              return;
            }
            setInvite(item);
          })();
        }

        if (gifts.length === 0) {
          setPackGift(null);
        } else {
          const top = gifts[0];
          setPackGift({
            id: top.id,
            type: 'pack-gift',
            payload: (top.data.payload as Record<string, unknown>) ?? null,
            createdAt: (top.data.createdAt as { toDate?: () => Date } | undefined)?.toDate?.()?.toISOString?.() ?? null,
            read: false,
          });
        }
      },
      () => {
        setInvite(null);
        setPackGift(null);
      }
    );
  }, [user, db]);

  // Listen for Service Worker navigation prompts so clicking a push notification mid-game asks first.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const msg = event.data as { type?: string; url?: string } | null;
      if (msg?.type === 'wm:navigate-prompt' && msg.url) {
        try {
          const parsed = new URL(msg.url);
          if (parsed.origin === window.location.origin) {
            setSwitchConfirm({ label: 'your invited game', href: `${parsed.pathname}${parsed.search}` });
          }
        } catch {
          /* ignore bad URL */
        }
      }
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, []);

  const quietHours = isInQuietHours(prefs);
  const canShowInvite = Boolean(invite && prefs.inAppEnabled && prefs.categories.gameInvites.inApp && !quietHours);
  const canShowGift = Boolean(packGift && prefs.inAppEnabled && prefs.categories.gifts.inApp && !quietHours);

  // Auto-recede quiet pills after 5.5s during live gameplay so they never clutter the board.
  useEffect(() => {
    if (!isLiveGame || prefs.inGameMode !== 'quiet') return;
    const activeId = canShowInvite ? invite?.id : canShowGift ? packGift?.id : null;
    if (!activeId || quietDismissedId === activeId) return;
    const t = window.setTimeout(() => setQuietDismissedId(activeId), 5500);
    return () => window.clearTimeout(t);
  }, [isLiveGame, prefs.inGameMode, canShowInvite, canShowGift, invite?.id, packGift?.id, quietDismissedId]);

  useEffect(() => {
    if (!invite || invite.id === lastSeenInviteId.current) return;
    lastSeenInviteId.current = invite.id;
    if (canShowInvite && !(isLiveGame && prefs.inGameMode === 'off')) {
      alertFeedback('notif_default', 'medium');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invite?.id]);

  useEffect(() => {
    if (!packGift || packGift.id === lastSeenGiftId.current) return;
    lastSeenGiftId.current = packGift.id;
    void refreshRewards();
    if (canShowGift && !(isLiveGame && prefs.inGameMode === 'off')) {
      alertFeedback('success_green', 'medium');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packGift?.id]);

  const markRead = async (id: string) => {
    if (!user) return;
    const token = await user.getIdToken().catch(() => null);
    if (token) void markNotificationReadAction(id, token).catch(() => {});
  };

  const settlePackGift = async (openChat: boolean) => {
    if (!packGift || busy) return;
    setBusy(true);
    const current = packGift;
    setPackGift(null);
    if (prefs.sound) playSound(openChat ? 'ready' : 'cancel');
    try {
      await markRead(current.id);
    } finally {
      setBusy(false);
    }
    if (openChat) {
      if (isLiveGame) setSwitchConfirm({ label: 'Chat', href: '/chat' });
      else router.push('/chat');
    }
  };

  const inviteHref = (item: NotificationItem): string | null => {
    const playId = str(item.payload?.playId);
    if (playId) return `/play/${playId}`;
    const lobbyId = str(item.payload?.lobbyId);
    if (!lobbyId) return null;
    const passcode = str(item.payload?.passcode);
    return passcode ? `/lobby/${lobbyId}?passcode=${encodeURIComponent(passcode)}` : `/lobby/${lobbyId}`;
  };

  const settleInvite = async (accept: boolean) => {
    if (!invite || busy) return;
    const current = invite;
    const href = inviteHref(current);
    if (accept && isLiveGame && href) {
      const gameName = str(current.payload?.game) ? playGameName(str(current.payload?.game)!) : 'their table';
      setSwitchConfirm({ label: gameName, href, notifId: current.id });
      return;
    }
    setBusy(true);
    setInvite(null);
    if (prefs.sound) playSound(accept ? 'ready' : 'cancel');
    try {
      await markRead(current.id);
    } finally {
      setBusy(false);
    }
    if (accept && href) router.push(href);
  };

  const from = str(invite?.payload?.fromDisplayName) ?? 'A friend';
  const playGame = str(invite?.payload?.game);
  const gameName = playGame ? playGameName(playGame) : null;
  const coop = str(invite?.payload?.multiplayerMode) === 'co-op' || str(invite?.payload?.style) === 'coop';
  const giftFrom = str(packGift?.payload?.fromDisplayName) ?? 'A friend';
  const giftPackName = str(packGift?.payload?.packName) ?? 'Style';

  // Confirm switch overlay (works from any game screen).
  const confirmModal = switchConfirm && (
    <div className="pointer-events-auto fixed inset-0 z-[95] flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]">
      <div role="alertdialog" aria-label="Switch match?" className="sheet w-full max-w-sm animate-stamp-in p-5">
        <p className="font-display text-xl font-black">Switch to {switchConfirm.label}?</p>
        <p className="mt-1 text-sm text-ink-soft">
          You’re in a live game right now. Switching leaves this screen behind (timed clocks keep running).
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setSwitchConfirm(null)}
            className="btn-press h-10 bg-card text-sm [--press:3px]"
          >
            Stay here
          </button>
          <button
            type="button"
            onClick={() => {
              const target = switchConfirm.href;
              const nid = switchConfirm.notifId;
              setSwitchConfirm(null);
              setInvite(null);
              if (nid) void markRead(nid);
              router.push(target);
            }}
            className="btn-press h-10 bg-pink text-sm text-on-pink [--press:3px]"
          >
            Switch
          </button>
        </div>
      </div>
    </div>
  );

  // During active gameplay with Quiet Pill mode: render a slim non-blocking pill in the corner.
  if (isLiveGame) {
    if (prefs.inGameMode === 'off') return confirmModal;
    if (prefs.inGameMode === 'quiet') {
      const showQuietInvite = canShowInvite && invite && quietDismissedId !== invite.id;
      const showQuietGift = !showQuietInvite && canShowGift && packGift && quietDismissedId !== packGift.id;
      if (!showQuietInvite && !showQuietGift) return confirmModal;
      return (
        <>
          <div className="pointer-events-none fixed bottom-4 right-3 left-3 z-[85] flex justify-end sm:left-auto" aria-live="polite">
            {showQuietInvite && invite && (
              <div className="pointer-events-auto flex max-w-sm items-center gap-2 rounded-full border-2 border-ink bg-paper py-1.5 pl-2.5 pr-1.5 shadow-print animate-press-in">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border-[1.5px] border-ink bg-cobalt text-on-cobalt">
                  {coop ? <Handshake className="h-3 w-3" /> : <Swords className="h-3 w-3" />}
                </span>
                <span className="min-w-0 flex-1 truncate text-xs font-extrabold">
                  {from}: {gameName ?? 'Classic'}
                </span>
                <button
                  type="button"
                  onClick={() => void settleInvite(true)}
                  className="btn-press h-7 shrink-0 rounded-full bg-pink px-2.5 text-[0.7rem] text-on-pink [--press:2px]"
                >
                  Switch
                </button>
                <button
                  type="button"
                  onClick={() => setQuietDismissedId(invite.id)}
                  aria-label="Hide alert"
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-ink/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {showQuietGift && packGift && (
              <div className="pointer-events-auto flex max-w-sm items-center gap-2 rounded-full border-2 border-ink bg-paper py-1.5 pl-2.5 pr-1.5 shadow-print animate-press-in">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border-[1.5px] border-ink bg-pink text-on-pink">
                  <Gift className="h-3 w-3" />
                </span>
                <span className="min-w-0 flex-1 truncate text-xs font-extrabold">
                  {giftFrom} gifted {giftPackName}
                </span>
                <button
                  type="button"
                  onClick={() => void settlePackGift(true)}
                  className="btn-press h-7 shrink-0 rounded-full bg-ink px-2.5 text-[0.7rem] text-paper [--press:2px]"
                >
                  View
                </button>
                <button
                  type="button"
                  onClick={() => setQuietDismissedId(packGift.id)}
                  aria-label="Hide alert"
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-ink/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
          {confirmModal}
        </>
      );
    }
  }

  const showRejoin = Boolean(rejoin && !isLiveGame);
  const showInvite = Boolean(canShowInvite && invite);
  const showGift = Boolean(canShowGift && packGift);
  if (!showRejoin && !showInvite && !showGift) return confirmModal;

  const closesInMs = rejoin?.closesAt ? rejoin.closesAt - nowMs : null;

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[90] flex flex-col items-center gap-2 px-3 pt-safe" aria-live="polite">
        {showRejoin && rejoin && (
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
                <p className="text-sm text-ink-soft">
                  {closesInMs !== null && closesInMs > 0
                    ? `Seat closes in ${fmtCountdown(closesInMs)}.`
                    : 'Your seat is waiting.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  snooze(rejoin.id);
                  if (prefs.sound) playSound('cancel');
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
                  snooze(rejoin.id);
                  if (prefs.sound) playSound('cancel');
                }}
                className="btn-press h-10 bg-card px-4 text-sm [--press:3px]"
              >
                Not now
              </button>
              <button
                type="button"
                onClick={() => {
                  if (prefs.sound) playSound('ready');
                  router.push(rejoin.href);
                }}
                className="btn-press h-10 bg-kelly text-sm text-on-kelly [--press:3px]"
              >
                Back to the game
              </button>
            </div>
          </div>
        )}
        {showInvite && invite && (
          <div role="alert" className={cn('sheet sheet-cobalt pointer-events-auto w-full max-w-sm animate-stamp-in p-4', !showRejoin && 'mt-3')}>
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
                onClick={() => void settleInvite(false)}
                className="-mr-1 -mt-1 grid h-8 w-8 place-items-center rounded-md hover:bg-ink/[0.06]"
                aria-label="Dismiss invite"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => void settleInvite(false)} className="btn-press h-10 bg-card text-sm [--press:3px]">
                Not now
              </button>
              <button type="button" onClick={() => void settleInvite(true)} className="btn-press h-10 bg-pink text-sm text-on-pink [--press:3px]">
                {gameName ? 'Play' : 'Join the table'}
              </button>
            </div>
          </div>
        )}
        {showGift && packGift && (
          <div role="alert" className={cn('sheet pointer-events-auto w-full max-w-sm animate-stamp-in p-4', !showRejoin && !showInvite && 'mt-3')}>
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
      {confirmModal}
    </>
  );
}
