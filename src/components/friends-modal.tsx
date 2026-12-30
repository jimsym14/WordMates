'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { ArrowDown, ArrowLeft, Check, Copy, Gamepad2, Gift, Grid2x2, HelpCircle, Loader2, MoreHorizontal, Puzzle, Reply, Route, Send, Shuffle, Swords, UserPlus, X, Zap } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { ProfileFrame } from '@/components/profile-frame';
import { useToast } from '@/hooks/use-toast';
import { useChatRoom } from '@/hooks/use-chat-room';
import { ChatThread } from '@/components/chat/chat-thread';
import { lastSeenLabel, useFriendsPresence, type Presence } from '@/hooks/use-friends-presence';
import { socialGet, socialPost, SocialClientError } from '@/lib/social-client';
import { NOTIFICATIONS_COLLECTION } from '@/lib/social/constants';
import { PrintScroll } from '@/components/print-scroll';
import { cn, NO_AUTOFILL } from '@/lib/utils';
import type { WordGameId } from '@/lib/play/modes';
import { usePlayLauncher } from '@/components/play/play-launcher';
import { useProfileCard } from '@/components/profile/profile-card';
import { GiftPackDialog } from '@/components/market/gift-pack-dialog';
import { useRewards } from '@/components/rewards-provider';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { useVisualViewport } from '@/hooks/use-visual-viewport';
import type { FriendActivityState, FriendRequestSummary, FriendSummary } from '@/types/social';

/**
 * Friends: one panel, three places.
 *  - List: who's online first, then everyone else; add-by-username on top.
 *  - Requests: incoming (accept/decline) and sent (cancel).
 *  - Chat: opens in place; messages stream from Firestore (no socket needed).
 * Everything refreshes from live Firestore signals (notifications, chat previews,
 * session heartbeats), so nothing waits for a manual reload.
 */

type View = { kind: 'list' } | { kind: 'requests' } | { kind: 'chat'; friend: FriendSummary };

type ChatPreview = { text: string | null; at: number; senderId: string | null };

export interface FriendsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPendingCountChange?: (count: number) => void;
  refreshPendingRequests?: () => Promise<void>;
  unreadChatIds?: Set<string>;
  onOpenInviteSettings?: (friendId: string, username: string, passcode: string) => void;
}

const chatIdFor = (f: FriendSummary) => `friend_${f.friendshipId}`;
const nameOf = (f: { username?: string | null; displayName?: string | null }) => f.username || f.displayName || 'Player';

const makePasscode = (length = 6) => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
};

function activityLabel(a: FriendActivityState | null | undefined, p: Presence | undefined) {
  // Game activity can lag by minutes; only trust it while presence says they're here.
  if (!p?.online) return lastSeenLabel(p?.lastSeen ?? null);
  if (a?.kind === 'playing') return a.mode === 'coop' ? 'Playing co-op' : a.mode === 'pvp' ? 'Playing head to head' : 'Playing solo';
  if (a?.kind === 'waiting') return 'In a lobby';
  if (p?.online) return 'Online';
  return lastSeenLabel(p?.lastSeen ?? null);
}

export function FriendsModal({ open, onOpenChange, onPendingCountChange, refreshPendingRequests, unreadChatIds, onOpenInviteSettings }: FriendsModalProps) {
  useScrollLock(open);
  const { user, db, profile } = useFirebase();
  const { available: rewardsAvailable } = useRewards();
  const { playSound } = useSound();
  const { toast } = useToast();
  const router = useRouter();

  const [view, setView] = useState<View>({ kind: 'list' });
  const [giftingFriend, setGiftingFriend] = useState<FriendSummary | null>(null);
  const [friends, setFriends] = useState<FriendSummary[] | null>(null);
  const [incoming, setIncoming] = useState<FriendRequestSummary[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequestSummary[]>([]);
  const [previews, setPreviews] = useState<Record<string, ChatPreview>>({});
  const [addName, setAddName] = useState('');
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);

  const presence = useFriendsPresence(useMemo(() => (open ? friends?.map((f) => f.userId) ?? [] : []), [friends, open]));

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [f, inc, out] = await Promise.all([
        socialGet<{ friends: FriendSummary[] }>('/api/friends'),
        socialGet<{ requests: FriendRequestSummary[] }>('/api/friends/requests?direction=incoming'),
        socialGet<{ requests: FriendRequestSummary[] }>('/api/friends/requests?direction=outgoing'),
      ]);
      setFriends(f.friends ?? []);
      const pendingIn = (inc.requests ?? []).filter((r) => r.status === 'pending');
      setIncoming(pendingIn);
      setOutgoing((out.requests ?? []).filter((r) => r.status === 'pending'));
      onPendingCountChange?.(pendingIn.length);
      setLoadError(false);
    } catch (e) {
      console.warn('Friends load failed', e);
      setLoadError(true);
    }
  }, [onPendingCountChange, user]);

  // Load on open; refresh activity every 30 s while open and whenever the tab regains focus.
  useEffect(() => {
    if (!open) return;
    void load();
    const id = window.setInterval(() => void load(), 30_000);
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, [load, open]);

  useEffect(() => {
    if (!open) setView({ kind: 'list' });
  }, [open]);

  // Live: a friend request or acceptance lands as a notification → reload lists.
  useEffect(() => {
    if (!open || !db || !user) return;
    const q = query(
      collection(db, NOTIFICATIONS_COLLECTION),
      where('userId', '==', user.uid),
      where('read', '==', false)
    );
    // Equality-only filters: served by single-field indexes, no composite index needed.
    let first = true;
    return onSnapshot(
      q,
      (snap) => {
        if (first) {
          first = false;
          return;
        }
        const relevant = snap.docChanges().some((c) => c.type === 'added' && ['friend-request', 'friend-accept'].includes(c.doc.data().type));
        if (!relevant) return;
        void load();
        void refreshPendingRequests?.();
      },
      () => {}
    );
  }, [db, load, open, refreshPendingRequests, user]);

  // Live chat previews (last message + time) for ordering and snippets.
  useEffect(() => {
    if (!open || !db || !user) return;
    const q = query(collection(db, 'chats'), where('memberIds', 'array-contains', user.uid), where('scope', '==', 'friend'));
    return onSnapshot(
      q,
      (snap) => {
        const next: Record<string, ChatPreview> = {};
        snap.forEach((d) => {
          const v = d.data();
          next[d.id] = {
            text: typeof v.lastMessageText === 'string' ? v.lastMessageText : null,
            at: v.lastMessageAt?.toMillis?.() ?? 0,
            senderId: v.lastSenderId ?? null,
          };
        });
        setPreviews(next);
      },
      () => {}
    );
  }, [db, open, user]);

  const sorted = useMemo(() => {
    if (!friends) return { online: [], offline: [] };
    const score = (f: FriendSummary) => {
      const p = presence[f.userId];
      const live = p?.online;
      return { live, recent: previews[chatIdFor(f)]?.at ?? 0, seen: p?.lastSeen ?? 0 };
    };
    const rows = friends.map((f) => ({ f, s: score(f) }));
    const by = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
      Number(unreadChatIds?.has(chatIdFor(b.f))) - Number(unreadChatIds?.has(chatIdFor(a.f))) || b.s.recent - a.s.recent || b.s.seen - a.s.seen || nameOf(a.f).localeCompare(nameOf(b.f));
    return {
      online: rows.filter((r) => r.s.live).sort(by).map((r) => r.f),
      offline: rows.filter((r) => !r.s.live).sort(by).map((r) => r.f),
    };
  }, [friends, presence, previews, unreadChatIds]);

  const addFriend = async (e: FormEvent) => {
    e.preventDefault();
    const name = addName.trim().replace(/^@/, '');
    if (!name || adding) return;
    setAdding(true);
    try {
      await socialPost('/api/friends/request', { username: name });
      playSound('ready');
      toast({ title: `Request sent to @${name}` });
      setAddName('');
      void load();
    } catch (err) {
      playSound('cancel');
      toast({ variant: 'destructive', title: err instanceof SocialClientError ? err.message : 'Couldn’t send request' });
    } finally {
      setAdding(false);
    }
  };

  const respond = async (requestId: string, action: 'accept' | 'decline' | 'cancel') => {
    setBusy(requestId);
    try {
      await socialPost('/api/friends/respond', { requestId, action });
      playSound(action === 'accept' ? 'ready' : 'cancel');
      await load();
      void refreshPendingRequests?.();
    } catch (err) {
      toast({ variant: 'destructive', title: err instanceof SocialClientError ? err.message : 'Couldn’t update request' });
    } finally {
      setBusy(null);
    }
  };

  const invite = (f: FriendSummary) => {
    playSound('pop_tap');
    if (onOpenInviteSettings) {
      onOpenChange(false);
      onOpenInviteSettings(f.userId, nameOf(f), makePasscode());
    }
  };

  const launcher = usePlayLauncher();
  const pickGame = (f: FriendSummary, g: ChatGame) => {
    playSound('pop_tap');
    onOpenChange(false);
    const invitee = { uid: f.userId, name: nameOf(f) };
    if (g === 'classic') launcher.openClassic('multiplayer', { invitee });
    else if (g === 'speed') launcher.openSpeed({ invitee });
    else launcher.openWordGame(g, { invitee, style: 'pvp' });
  };

  const join = (f: FriendSummary) => {
    const a = f.activity;
    if (a?.kind !== 'waiting' || !a.lobbyId) return;
    playSound('ready');
    onOpenChange(false);
    router.push(a.passcode ? `/lobby/${a.lobbyId}?passcode=${encodeURIComponent(a.passcode)}` : `/lobby/${a.lobbyId}`);
  };

  const openChat = (f: FriendSummary) => {
    playSound('pop_tap');
    setView({ kind: 'chat', friend: f });
  };

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'flex h-[min(92dvh,46rem)] w-[calc(100vw-1rem)] max-w-md flex-col gap-0 overflow-hidden p-0',
          // Phones: a full-screen sheet that tracks the visible area, so the
          // composer rides on top of the keyboard and nothing jumps or zooms.
          'max-sm:left-0 max-sm:top-[var(--app-top,0px)] max-sm:h-[var(--app-h,100dvh)] max-sm:max-h-none max-sm:w-full max-sm:max-w-none',
          'max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0 max-sm:shadow-none max-sm:pt-[env(safe-area-inset-top)]',
          'max-sm:![--tw-enter-translate-x:0] max-sm:![--tw-exit-translate-x:0] max-sm:![--tw-enter-translate-y:1.5rem] max-sm:![--tw-exit-translate-y:1.5rem] max-sm:![--tw-enter-scale:1] max-sm:![--tw-exit-scale:1]'
        )}
      >
        <DialogDescription className="sr-only">Friends, requests and messages</DialogDescription>
        {view.kind === 'chat' ? (
          <ChatView
            friend={view.friend}
            presence={presence[view.friend.userId]}
            meName={profile?.username ?? 'You'}
            onBack={() => setView({ kind: 'list' })}
            onPickGame={(g) => pickGame(view.friend, g)}
            onJoinLink={(href) => {
              onOpenChange(false);
              router.push(href);
            }}
          />
        ) : (
          <>
            <header className="shrink-0 px-5 pb-0 pt-5">
              <DialogTitle className="font-display text-3xl font-extrabold">Friends</DialogTitle>
              <form onSubmit={addFriend} className="mt-4 flex gap-2">
                <label className="relative flex-1">
                  <span className="sr-only">Add a friend by name</span>
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft">@</span>
                  <input
                    value={addName}
                    onChange={(e) => setAddName(e.target.value)}
                    placeholder="Friend’s name"
                    name="wm-friend-search"
                    enterKeyHint="send"
                    {...NO_AUTOFILL}
                    className="h-11 w-full rounded-md border-2 border-ink bg-card pl-7 pr-3 outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
                  />
                </label>
                <button type="submit" disabled={!addName.trim() || adding} className="btn-press h-11 bg-ink px-4 text-paper [--press:3px] disabled:opacity-50">
                  {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                  Add
                </button>
              </form>
              <div role="tablist" className="mt-4 flex gap-5 border-b-2 border-ink">
                {(
                  [
                    ['list', `Friends${friends ? ` ${friends.length}` : ''}`],
                    ['requests', 'Requests'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    role="tab"
                    type="button"
                    aria-selected={view.kind === k}
                    onClick={() => setView({ kind: k })}
                    className={cn('relative -mb-[2px] flex items-center gap-1.5 border-b-[3px] pb-2 font-semibold', view.kind === k ? 'border-pink text-ink' : 'border-transparent text-ink-soft hover:text-ink')}
                  >
                    {label}
                    {k === 'requests' && incoming.length > 0 && (
                      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-pink px-1 text-[0.7rem] font-bold text-on-pink">{incoming.length}</span>
                    )}
                  </button>
                ))}
              </div>
            </header>

            <PrintScroll key={view.kind} contentClassName="px-2 pb-4">
              {loadError && !friends && <p className="px-3 py-8 text-center text-tomato">Couldn’t load friends. Check your connection.</p>}

              {view.kind === 'list' &&
                (friends === null && !loadError ? (
                  <ListSkeleton />
                ) : friends && friends.length === 0 ? (
                  <p className="px-3 py-10 text-center text-ink-soft">No friends yet. Add someone by username above.</p>
                ) : (
                  <>
                    <Group label="Online" count={sorted.online.length}>
                      {sorted.online.map((f) => (
                        <FriendRow key={f.friendshipId} f={f} p={presence[f.userId]} preview={previews[chatIdFor(f)]} unread={Boolean(unreadChatIds?.has(chatIdFor(f)))} me={user?.uid} onChat={() => openChat(f)} onInvite={() => invite(f)} onJoin={() => join(f)} onGift={rewardsAvailable ? () => { playSound('pop_tap'); setGiftingFriend(f); } : undefined} />
                      ))}
                    </Group>
                    <Group label="Offline" count={sorted.offline.length}>
                      {sorted.offline.map((f) => (
                        <FriendRow key={f.friendshipId} f={f} p={presence[f.userId]} preview={previews[chatIdFor(f)]} unread={Boolean(unreadChatIds?.has(chatIdFor(f)))} me={user?.uid} onChat={() => openChat(f)} onInvite={() => invite(f)} onJoin={() => join(f)} onGift={rewardsAvailable ? () => { playSound('pop_tap'); setGiftingFriend(f); } : undefined} />
                      ))}
                    </Group>
                  </>
                ))}

              {view.kind === 'requests' && (
                <>
                  <Group label="Received" count={incoming.length} showEmpty="No requests">
                    {incoming.map((r) => (
                      <li key={r.id} className="flex items-center gap-3 rounded-md px-3 py-2.5">
                        <ProfileFrame uid={r.from} name={nameOf(r.otherUser ?? {})} size={40} />
                        <span className="min-w-0 flex-1 truncate font-semibold">{nameOf(r.otherUser ?? {})}</span>
                        <button type="button" disabled={busy === r.id} onClick={() => void respond(r.id, 'decline')} className="grid h-9 w-9 place-items-center rounded-md border-2 border-ink/30 hover:border-ink" aria-label="Decline">
                          <X className="h-4 w-4" />
                        </button>
                        <button type="button" disabled={busy === r.id} onClick={() => void respond(r.id, 'accept')} className="btn-press h-9 bg-kelly px-3 text-sm text-on-kelly [--press:3px]">
                          <Check className="h-4 w-4" /> Accept
                        </button>
                      </li>
                    ))}
                  </Group>
                  <Group label="Sent" count={outgoing.length} showEmpty="Nothing pending">
                    {outgoing.map((r) => (
                      <li key={r.id} className="flex items-center gap-3 rounded-md px-3 py-2.5">
                        <ProfileFrame uid={r.to} name={nameOf(r.otherUser ?? {})} size={40} />
                        <span className="min-w-0 flex-1 truncate font-semibold">{nameOf(r.otherUser ?? {})}</span>
                        <button type="button" disabled={busy === r.id} onClick={() => void respond(r.id, 'cancel')} className="text-sm font-semibold text-ink-soft underline-offset-4 hover:text-ink hover:underline">
                          Cancel
                        </button>
                      </li>
                    ))}
                  </Group>
                </>
              )}
            </PrintScroll>
          </>
        )}
      </DialogContent>
    </Dialog>
    <GiftPackDialog
      target={
        giftingFriend
          ? {
              mode: 'friend',
              friend: {
                userId: giftingFriend.userId,
                username: giftingFriend.username,
                displayName: giftingFriend.displayName,
                photoURL: giftingFriend.photoURL,
                frame: giftingFriend.cosmetics?.frame ?? null,
                frameColors: giftingFriend.cosmetics?.frameColors ?? null,
              },
            }
          : null
      }
      open={Boolean(giftingFriend)}
      onOpenChange={(o) => {
        if (!o) setGiftingFriend(null);
      }}
    />
    </>
  );
}

function ListSkeleton() {
  return (
    <ul className="space-y-1 px-1 pt-4" aria-busy>
      {Array.from({ length: 5 }, (_, i) => (
        <li key={i} className="flex items-center gap-3 px-2 py-2">
          <span className="h-11 w-11 animate-pulse rounded-full bg-ink/10" />
          <span className="h-4 flex-1 animate-pulse rounded bg-ink/10" />
        </li>
      ))}
    </ul>
  );
}

function Group({ label, count, children, showEmpty }: { label: string; count: number; children: React.ReactNode; showEmpty?: string }) {
  if (!count && !showEmpty) return null;
  return (
    <section className="pt-4">
      <h3 className="px-3 pb-1 text-xs font-bold text-ink-soft">
        {label} <span className="numeral">{count}</span>
      </h3>
      {count ? <ul>{children}</ul> : <p className="px-3 py-3 text-sm text-ink-soft">{showEmpty}</p>}
    </section>
  );
}

function FriendRow({
  f,
  p,
  preview,
  unread,
  me,
  onChat,
  onInvite,
  onJoin,
  onGift,
}: {
  f: FriendSummary;
  p?: Presence;
  preview?: ChatPreview;
  unread: boolean;
  me?: string;
  onChat: () => void;
  onInvite: () => void;
  onJoin: () => void;
  onGift?: () => void;
}) {
  const a = f.activity;
  const online = Boolean(p?.online);
  const status = activityLabel(a, p);
  const snippet = preview?.text ? `${preview.senderId === me ? 'You: ' : ''}${preview.text}` : null;
  const frame = f.cosmetics?.frame;
  return (
    <li className="group flex items-center gap-1 rounded-md pr-1 hover:bg-ink/[0.04]">
      <button type="button" onClick={onChat} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left">
        <ProfileFrame uid={f.userId} name={nameOf(f)} frame={frame} colors={f.cosmetics?.frameColors} size={44} online={online} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className={cn('truncate font-semibold', unread && 'font-extrabold')}>{nameOf(f)}</span>
            {unread && <span className="h-2 w-2 shrink-0 rounded-full bg-pink" aria-label="Unread" />}
          </span>
          <span className={cn('block truncate text-sm', unread ? 'text-ink' : 'text-ink-soft')}>
            {snippet && (unread || !online) ? snippet : <span className={cn(online && 'text-kelly')}>{status}</span>}
          </span>
        </span>
      </button>
      {onGift && (
        <button
          type="button"
          onClick={onGift}
          className="grid h-9 w-9 place-items-center rounded-md text-pink/80 hover:bg-pink/10 hover:text-pink"
          aria-label={`Gift a pack to ${nameOf(f)}`}
          title="Gift a style pack"
        >
          <Gift className="h-4 w-4" />
        </button>
      )}
      {a?.kind === 'waiting' && a.lobbyId ? (
        <button type="button" onClick={onJoin} className="btn-press h-9 bg-kelly px-3 text-sm text-on-kelly [--press:3px]">
          Join
        </button>
      ) : (
        <button
          type="button"
          onClick={onInvite}
          className="grid h-9 w-9 place-items-center rounded-md text-ink-soft hover:bg-ink/[0.07] hover:text-ink"
          aria-label={`Invite ${nameOf(f)} to a game`}
          title="Invite to a game"
        >
          <Swords className="h-4 w-4" />
        </button>
      )}
    </li>
  );
}

/* ───────────────────────────── Chat ───────────────────────────── */

/** What a chat's Play menu offers. */
export type ChatGame = 'classic' | 'speed' | WordGameId;

const GAME_CHOICES: { id: ChatGame; name: string; body: string; Icon: typeof Swords }[] = [
  { id: 'classic', name: 'Classic', body: 'The OG', Icon: Swords },
  { id: 'speed', name: 'Speed', body: 'Same words, race the clock', Icon: Zap },
  { id: 'rack', name: 'Rack', body: 'Six letters, go', Icon: Shuffle },
  { id: 'trail', name: 'Trail', body: 'Draw some words', Icon: Route },
  { id: 'splice', name: 'Splice', body: 'Word surgery', Icon: Puzzle },
  { id: 'asks', name: 'Twenty-One', body: 'Be very nosy', Icon: HelpCircle },
  { id: 'crossword', name: 'Crossword', body: 'Endless little grids', Icon: Grid2x2 },
];

/** The Play button and its game menu, shared by every one-to-one chat header. */
export function PlayWithMenu({ name, onPickGame }: { name: string; onPickGame: (game: ChatGame) => void }) {
  const { playSound } = useSound();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          playSound('pop_tap');
          setOpen((p) => !p);
        }}
        aria-expanded={open}
        className="btn-press h-9 shrink-0 bg-pink px-3 text-sm text-on-pink [--press:3px]"
      >
        <Gamepad2 className="h-4 w-4" /> Play
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute right-0 top-[calc(100%+10px)] z-20 w-64 animate-press-in rounded-lg border-2 border-ink bg-paper p-1.5 shadow-print" role="menu" aria-label={`Play with ${name}`}>
            {GAME_CHOICES.map(({ id, name: g, body, Icon }) => (
              <button
                key={id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onPickGame(id);
                }}
                className="flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left hover:bg-ink/[0.06]"
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="min-w-0">
                  <span className="block font-semibold leading-tight">{g}</span>
                  <span className="block truncate text-xs text-ink-soft">{body}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function ChatView({
  friend,
  presence,
  onBack,
  onPickGame,
  onJoinLink,
}: {
  friend: FriendSummary;
  presence?: Presence;
  meName: string;
  onBack: () => void;
  onPickGame: (game: ChatGame) => void;
  onJoinLink: (href: string) => void;
}) {
  const { open: openProfile } = useProfileCard();
  const context = useMemo(
    () => ({ scope: 'friend' as const, friendshipId: friend.friendshipId, friendUserId: friend.userId, friendDisplayName: nameOf(friend) }),
    [friend]
  );
  const room = useChatRoom({ context });
  const online = Boolean(presence?.online);
  const name = nameOf(friend);
  return (
    <ChatThread
      key={friend.userId}
      room={room}
      onBack={onBack}
      backLabel="Back to friends"
      title={name}
      titleAs={(c, cls) => <DialogTitle className={cls}>{c}</DialogTitle>}
      subtitle={<span className={online ? 'text-kelly' : 'text-ink-soft'}>{activityLabel(friend.activity, presence)}</span>}
      avatar={
        <button type="button" onClick={() => openProfile(friend.userId, name)} className="rounded-full" aria-label={`View ${name}’s profile`}>
          <ProfileFrame
            uid={friend.userId}
            name={name}
            src={friend.photoURL ?? undefined}
            frame={friend.cosmetics?.frame || undefined}
            colors={friend.cosmetics?.frameColors ?? undefined}
            size={42}
            online={online}
          />
        </button>
      }
      // The dialog's close button sits top right: keep Play clear of it.
      actions={
        <span className="mr-11 flex shrink-0">
          <PlayWithMenu name={name} onPickGame={onPickGame} />
        </span>
      }
      partnerId={friend.userId}
      partnerLooks={{
        photo: friend.photoURL ?? null,
        frame: friend.cosmetics?.frame,
        frameColors: friend.cosmetics?.frameColors ?? null,
        banner: friend.cosmetics?.banner,
        bannerColors: friend.cosmetics?.bannerColors ?? null,
        ink: friend.cosmetics?.ink,
        title: friend.cosmetics?.title,
      }}
      names={{ [friend.userId]: name }}
      placeholder={`Message ${name}`}
      onJoinLink={onJoinLink}
    />
  );
}
