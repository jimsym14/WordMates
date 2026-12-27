'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Gift,
  Handshake,
  MessageSquare,
  Settings,
  Swords,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';

import { useFirebase } from '@/components/firebase-provider';
import { useFriendsModal } from '@/components/friends-modal-provider';
import { useNotifications } from '@/components/notifications-provider';
import { useSound } from '@/components/sound-provider';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { PrintScroll } from '@/components/print-scroll';
import { playGameName } from '@/lib/play/modes';
import type { InGameNotifMode } from '@/lib/notifications/prefs';
import type { NotificationItem } from '@/types/social';
import { isGuestProfile } from '@/types/user';
import { cn } from '@/lib/utils';

const ACTIVE_GAME_RE = /^\/(game|play|speed|daily)(\/|$)/;

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);

function formatRelative(iso: string | null | undefined) {
  if (!iso) return '';
  const diff = Math.max(0, Date.now() - Date.parse(iso));
  const min = Math.floor(diff / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

export function NotificationBell({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const pathname = usePathname() ?? '/';
  const { user, profile } = useFirebase();
  const { openFriendsModal } = useFriendsModal();
  const { notifications, unreadCount, isLoading, prefs, updatePrefs, refreshNotifications, markNotificationsRead, markAllRead } =
    useNotifications();
  const { playSound } = useSound();
  const [open, setOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<{ href: string; label: string } | null>(null);

  const guest = profile ? isGuestProfile(profile) : false;
  const isLiveGame = ACTIVE_GAME_RE.test(pathname);

  const toggleOpen = () => {
    playSound('pop_tap');
    setPendingHref(null);
    setOpen(true);
    if (user && !guest) void refreshNotifications();
  };

  const navigateSafe = (href: string, label: string, id?: string) => {
    if (id) void markNotificationsRead([id]);
    if (isLiveGame && !pathname.startsWith(href.split('?')[0])) {
      setPendingHref({ href, label });
      return;
    }
    setOpen(false);
    router.push(href);
  };

  const setInGameMode = (mode: InGameNotifMode) => {
    playSound('click_pallo');
    updatePrefs((prev) => ({ ...prev, inGameMode: mode }));
  };

  return (
    <>
      <button
        type="button"
        onClick={toggleOpen}
        aria-label={unreadCount > 0 ? `Inbox, ${unreadCount} unread` : 'Inbox and notifications'}
        className={cn(
          'btn-press relative bg-card px-0 [--press:3px]',
          compact ? 'h-9 w-9' : 'h-10 w-10'
        )}
      >
        {prefs.inAppEnabled ? (
          <Bell className="h-[1.05rem] w-[1.05rem]" />
        ) : (
          <BellOff className="h-[1.05rem] w-[1.05rem] opacity-60" />
        )}
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-ink bg-cobalt px-1 text-[0.62rem] font-bold text-on-cobalt animate-bump">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="flex w-[min(25rem,94vw)] flex-col gap-0 overflow-hidden border-l-2 border-ink bg-paper p-0">
          <SheetHeader className="space-y-0 px-5 pb-3 pt-6 text-left">
            <div className="flex items-center justify-between gap-2 pr-7">
              <SheetTitle className="font-display text-[1.7rem] font-extrabold leading-tight">Inbox</SheetTitle>
              {unreadCount > 0 && !guest && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    void markAllRead();
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-full border-[1.5px] border-ink bg-card px-2.5 text-[0.7rem] font-extrabold hover:bg-paper-sunk"
                >
                  <CheckCheck className="h-3.5 w-3.5" /> Read all
                </button>
              )}
            </div>
            <SheetDescription className="sr-only">Game invites, turn alerts, and notification preferences</SheetDescription>
          </SheetHeader>

          <div className="mx-5 rule-thick" />

          {/* Quick in-game alert mode bar */}
          <div className="border-b-2 border-ink/15 bg-paper-sunk/55 px-5 py-3">
            <p className="mb-1.5 text-[0.7rem] font-extrabold uppercase tracking-wider text-ink-soft">
              During a live game
            </p>
            <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="In-game notification style">
              {(
                [
                  { id: 'quiet', label: 'Quiet pill' },
                  { id: 'standard', label: 'Full card' },
                  { id: 'off', label: 'Inbox only' },
                ] as const
              ).map((opt) => {
                const on = prefs.inGameMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setInGameMode(opt.id)}
                    className={cn(
                      'h-8 rounded-full border-[1.5px] text-xs font-extrabold transition-colors',
                      on
                        ? 'border-ink bg-cobalt text-on-cobalt shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                        : 'border-ink/25 bg-card text-ink-soft hover:border-ink hover:text-ink'
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Safe switch confirmation if player taps an invite while inside a live match */}
          {pendingHref && (
            <div className="mx-4 mt-3 rounded-xl border-2 border-ink bg-sun p-3 text-on-sun shadow-print-sm">
              <p className="font-display text-sm font-black leading-snug">
                Leave your current game to open {pendingHref.label}?
              </p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setPendingHref(null)}
                  className="btn-press h-8 flex-1 bg-card text-xs text-ink [--press:2px]"
                >
                  Stay here
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = pendingHref.href;
                    setPendingHref(null);
                    setOpen(false);
                    router.push(target);
                  }}
                  className="btn-press h-8 flex-1 bg-ink text-xs text-paper [--press:2px]"
                >
                  Switch
                </button>
              </div>
            </div>
          )}

          <PrintScroll contentClassName="space-y-2.5 px-4 py-4">
            {guest ? (
              <div className="rounded-xl border-2 border-dashed border-ink/30 bg-card p-5 text-center">
                <p className="font-display text-lg font-extrabold">Guests don’t get an inbox</p>
                <p className="mt-1 text-xs text-ink-soft">
                  You can still change how alerts behave during a game right above.
                </p>
              </div>
            ) : isLoading && notifications.length === 0 ? (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-16 animate-pulse rounded-xl border-2 border-dashed border-ink/20 bg-ink/[0.04]" />
                ))}
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-12 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-full border-2 border-ink bg-card shadow-print-sm">
                  <Check className="h-5 w-5 text-kelly" />
                </span>
                <p className="mt-3 font-display text-lg font-extrabold">All caught up</p>
                <p className="mt-1 text-xs text-ink-soft">
                  Invites, turn pings, and gifts will land here quietly.
                </p>
              </div>
            ) : (
              notifications.map((item) => (
                <InboxRow
                  key={item.id}
                  item={item}
                  onDismiss={() => void markNotificationsRead([item.id])}
                  onOpenTarget={(href, label) => navigateSafe(href, label, item.id)}
                  onOpenFriends={() => {
                    void markNotificationsRead([item.id]);
                    setOpen(false);
                    openFriendsModal();
                  }}
                />
              ))
            )}
          </PrintScroll>

          {!guest && (
            <div className="border-t-2 border-ink px-5 py-3 pb-safe">
              <button
                type="button"
                onClick={() => {
                  playSound('click_pallo');
                  setOpen(false);
                  router.push('/settings#s-pings');
                }}
                className="btn-press h-10 w-full bg-card text-xs font-extrabold [--press:2px]"
              >
                <Settings className="h-3.5 w-3.5" /> Customize all notifications
              </button>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

function InboxRow({
  item,
  onDismiss,
  onOpenTarget,
  onOpenFriends,
}: {
  item: NotificationItem;
  onDismiss: () => void;
  onOpenTarget: (href: string, label: string) => void;
  onOpenFriends: () => void;
}) {
  const payload = (item.payload ?? {}) as Record<string, unknown>;
  const from = str(payload.fromDisplayName) ?? str(payload.by) ?? str(payload.from) ?? 'A friend';
  const playId = str(payload.playId);
  const lobbyId = str(payload.lobbyId);
  const gameId = str(payload.gameId);
  const passcode = str(payload.passcode);
  const game = str(payload.game);
  const coop = payload.style === 'coop' || payload.multiplayerMode === 'co-op';

  let Icon = Bell;
  let badgeCls = 'bg-cobalt text-on-cobalt';
  let title = 'Update';
  let body = '';
  let actionLabel: string | null = null;
  let onAction: (() => void) | null = null;

  switch (item.type) {
    case 'game-invite': {
      Icon = coop ? Handshake : Swords;
      badgeCls = coop ? 'bg-kelly text-on-kelly' : 'bg-pink text-on-pink';
      const label = game ? playGameName(game) : 'Classic';
      title = coop ? `Co-op · ${label}` : `Invite · ${label}`;
      body = `${from} saved you a seat.`;
      const href = playId
        ? `/play/${playId}`
        : lobbyId
          ? `/lobby/${lobbyId}${passcode ? `?passcode=${encodeURIComponent(passcode)}` : ''}`
          : null;
      if (href) {
        actionLabel = game ? 'Play' : 'Join';
        onAction = () => onOpenTarget(href, label);
      }
      break;
    }
    case 'turn-ready': {
      Icon = Zap;
      badgeCls = 'bg-sun text-on-sun';
      title = game ? `Your turn · ${playGameName(game)}` : 'Your turn!';
      body = str(payload.summary) ?? `${from} made a move.`;
      const href = playId ? `/play/${playId}` : gameId ? `/game/${gameId}` : null;
      if (href) {
        actionLabel = 'Open';
        onAction = () => onOpenTarget(href, game ? playGameName(game) : 'match');
      }
      break;
    }
    case 'match-update': {
      Icon = MessageSquare;
      badgeCls = 'bg-cobalt text-on-cobalt';
      title = str(payload.title) ?? 'Match update';
      body = str(payload.summary) ?? `${from} joined your table.`;
      const href = playId ? `/play/${playId}` : gameId ? `/game/${gameId}` : lobbyId ? `/lobby/${lobbyId}` : null;
      if (href) {
        actionLabel = 'View';
        onAction = () => onOpenTarget(href, title);
      }
      break;
    }
    case 'friend-request':
      Icon = UserPlus;
      badgeCls = 'bg-pink text-on-pink';
      title = 'Friend request';
      body = `${from} wants to connect.`;
      actionLabel = 'Review';
      onAction = onOpenFriends;
      break;
    case 'friend-accept':
      Icon = Check;
      badgeCls = 'bg-kelly text-on-kelly';
      title = 'New friend';
      body = `${from} accepted your request.`;
      actionLabel = 'Chat';
      onAction = () => onOpenTarget('/chat', 'Chat');
      break;
    case 'pack-gift':
      Icon = Gift;
      badgeCls = 'bg-pink text-on-pink';
      title = 'Style pack gift';
      body = `${from} sent you ${str(payload.packName) ?? 'a style'}!`;
      actionLabel = 'Unwrap';
      onAction = () => onOpenTarget('/chat', 'Chat');
      break;
    default:
      return null;
  }

  return (
    <div
      className={cn(
        'flex items-start gap-2.5 rounded-xl border-2 p-3 transition-opacity',
        item.read ? 'border-ink/15 bg-card/70 opacity-70' : 'border-ink bg-card shadow-print-sm'
      )}
    >
      <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg border-[1.5px] border-ink', badgeCls)}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate font-display text-sm font-extrabold leading-tight">{title}</p>
          <span className="shrink-0 text-[0.65rem] font-semibold text-ink-soft">{formatRelative(item.createdAt)}</span>
        </div>
        <p className="mt-0.5 text-xs leading-snug text-ink-soft">{body}</p>
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="btn-press mt-2 h-7 bg-ink px-2.5 text-[0.7rem] text-paper [--press:2px]"
          >
            {actionLabel}
          </button>
        )}
      </div>
      {!item.read && (
        <button
          type="button"
          onClick={onDismiss}
          className="-mr-1 -mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-md text-ink-soft hover:bg-ink/[0.06] hover:text-ink"
          aria-label="Mark as read"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
