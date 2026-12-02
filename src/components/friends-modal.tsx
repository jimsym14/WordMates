'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { ArrowDown, ArrowLeft, Check, Copy, Gamepad2, HelpCircle, Loader2, MoreHorizontal, Puzzle, Reply, Route, Send, Shuffle, Swords, UserPlus, X } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { ProfileFrame } from '@/components/profile-frame';
import { useToast } from '@/hooks/use-toast';
import { useChatRoom, type ChatMessage } from '@/hooks/use-chat-room';
import { lastSeenLabel, useFriendsPresence, type Presence } from '@/hooks/use-friends-presence';
import { socialGet, socialPost, SocialClientError } from '@/lib/social-client';
import { NOTIFICATIONS_COLLECTION } from '@/lib/social/constants';
import { cn, NO_AUTOFILL } from '@/lib/utils';
import type { WordGameId } from '@/lib/play/modes';
import { PLAY_LINK, PlayChatCard } from '@/components/chat/play-chat-card';
import { usePlayLauncher } from '@/components/play/play-launcher';
import { useProfileCard } from '@/components/profile/profile-card';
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
  const { playSound } = useSound();
  const { toast } = useToast();
  const router = useRouter();

  const [view, setView] = useState<View>({ kind: 'list' });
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
  const pickGame = (f: FriendSummary, g: 'classic' | WordGameId) => {
    playSound('pop_tap');
    onOpenChange(false);
    const invitee = { uid: f.userId, name: nameOf(f) };
    if (g === 'classic') launcher.openClassic('multiplayer', { invitee });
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

            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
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
                        <FriendRow key={f.friendshipId} f={f} p={presence[f.userId]} preview={previews[chatIdFor(f)]} unread={Boolean(unreadChatIds?.has(chatIdFor(f)))} me={user?.uid} onChat={() => openChat(f)} onInvite={() => invite(f)} onJoin={() => join(f)} />
                      ))}
                    </Group>
                    <Group label="Offline" count={sorted.offline.length}>
                      {sorted.offline.map((f) => (
                        <FriendRow key={f.friendshipId} f={f} p={presence[f.userId]} preview={previews[chatIdFor(f)]} unread={Boolean(unreadChatIds?.has(chatIdFor(f)))} me={user?.uid} onChat={() => openChat(f)} onInvite={() => invite(f)} onJoin={() => join(f)} />
                      ))}
                    </Group>
                  </>
                ))}

              {view.kind === 'requests' && (
                <>
                  <Group label="Received" count={incoming.length} showEmpty="No requests">
                    {incoming.map((r) => (
                      <li key={r.id} className="flex items-center gap-3 rounded-md px-3 py-2.5">
                        <ProfileFrame name={nameOf(r.otherUser ?? {})} size={40} />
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
                        <ProfileFrame name={nameOf(r.otherUser ?? {})} size={40} />
                        <span className="min-w-0 flex-1 truncate font-semibold">{nameOf(r.otherUser ?? {})}</span>
                        <button type="button" disabled={busy === r.id} onClick={() => void respond(r.id, 'cancel')} className="text-sm font-semibold text-ink-soft underline-offset-4 hover:text-ink hover:underline">
                          Cancel
                        </button>
                      </li>
                    ))}
                  </Group>
                </>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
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
}: {
  f: FriendSummary;
  p?: Presence;
  preview?: ChatPreview;
  unread: boolean;
  me?: string;
  onChat: () => void;
  onInvite: () => void;
  onJoin: () => void;
}) {
  const a = f.activity;
  const online = Boolean(p?.online);
  const status = activityLabel(a, p);
  const snippet = preview?.text ? `${preview.senderId === me ? 'You: ' : ''}${preview.text}` : null;
  const frame = f.cosmetics?.frame;
  return (
    <li className="group flex items-center gap-1 rounded-md pr-1 hover:bg-ink/[0.04]">
      <button type="button" onClick={onChat} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left">
        <ProfileFrame name={nameOf(f)} frame={frame} size={44} online={online} />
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

const LOBBY_LINK = /(https?:\/\/[^\s]+)?\/lobby\/([A-Za-z0-9_-]+)(\?passcode=([A-Za-z0-9]+))?/;

function dayLabel(d: Date) {
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

const QUICK_REACTIONS = ['❤️', '😂', '👍', '😮', '😢', '🔥'];

const GAME_CHOICES: { id: 'classic' | WordGameId; name: string; body: string; Icon: typeof Swords }[] = [
  { id: 'classic', name: 'Classic', body: 'The grid, head to head or co-op', Icon: Swords },
  { id: 'rack', name: 'Rack', body: 'Words from six letters', Icon: Shuffle },
  { id: 'trail', name: 'Trail', body: 'Trace words on a 4×4 grid', Icon: Route },
  { id: 'splice', name: 'Splice', body: 'Join letter blocks into words', Icon: Puzzle },
  { id: 'asks', name: 'Twenty-One', body: 'Letters, or ask anything', Icon: HelpCircle },
];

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
  onPickGame: (game: 'classic' | WordGameId) => void;
  onJoinLink: (href: string) => void;
}) {
  const { userId } = useFirebase();
  const { playSound } = useSound();
  const { toast } = useToast();
  const { open: openProfile } = useProfileCard();
  const context = useMemo(
    () => ({ scope: 'friend' as const, friendshipId: friend.friendshipId, friendUserId: friend.userId, friendDisplayName: nameOf(friend) }),
    [friend]
  );
  const { status, messages, sendMessage, sendReaction, typingUsers, sendTyping, markMessagesRead, readReceipts, membership, error } = useChatRoom({ context });
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [below, setBelow] = useState(0); // new messages while scrolled up
  const [picker, setPicker] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);
  const lastCount = useRef(0);
  const { keyboardOpen } = useVisualViewport();

  // When the keyboard opens (or the visible area changes), keep the newest
  // message in view if you were already at the bottom.
  useEffect(() => {
    const el = listRef.current;
    if (!el || !stick.current) return;
    const id = requestAnimationFrame(() => (el.scrollTop = el.scrollHeight));
    return () => cancelAnimationFrame(id);
  }, [keyboardOpen]);
  useEffect(() => {
    const el = listRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (stick.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Where "New" goes: the first message from them after what I'd read when the chat opened.
  const [readAtOpen] = useState(() => Date.now());
  const lastReadAt = useMemo(() => {
    const raw = (membership as { lastReadAt?: unknown } | null | undefined)?.lastReadAt;
    const t = raw instanceof Date ? raw.getTime() : typeof raw === 'string' ? Date.parse(raw) : (raw as { toMillis?: () => number } | undefined)?.toMillis?.();
    return typeof t === 'number' && !Number.isNaN(t) ? t : readAtOpen;
    // Only the value at open matters; later reads shouldn't move the divider.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(membership)]);
  const firstNew = messages.findIndex((m) => m.senderId !== userId && m.sentAt && new Date(m.sentAt).getTime() > lastReadAt);

  const toBottom = (smooth = false) => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    stick.current = true;
    setBelow(0);
  };

  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (stick.current) setBelow(0);
    setMenuFor(null);
  };
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const added = messages.length - lastCount.current;
    if (stick.current || lastCount.current === 0) el.scrollTop = el.scrollHeight;
    else if (added > 0) setBelow((b) => b + added);
    if (added > 0 && lastCount.current > 0) {
      const last = messages[messages.length - 1];
      if (last && last.senderId !== userId) playSound('quick_pop');
    }
    lastCount.current = messages.length;
  }, [messages, playSound, userId]);

  useEffect(() => {
    if (status === 'ready' && messages.length && document.visibilityState === 'visible') void markMessagesRead();
  }, [markMessagesRead, messages.length, status]);

  const send = async () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    if (inputRef.current) inputRef.current.style.height = 'auto';
    const r = replyTo;
    setReplyTo(null);
    stick.current = true;
    sendTyping?.(false);
    playSound('tap');
    await sendMessage(t, { replyTo: r });
  };

  const react = (m: ChatMessage, emoji: string) => {
    setMenuFor(null);
    if (!m.id) return;
    playSound('pop_tap');
    void sendReaction(m.id, emoji);
  };
  const reply = (m: ChatMessage) => {
    setMenuFor(null);
    setReplyTo(m);
    inputRef.current?.focus();
  };
  const copy = async (m: ChatMessage) => {
    setMenuFor(null);
    try {
      await navigator.clipboard.writeText(m.text ?? '');
      toast({ title: 'Copied' });
    } catch {
      /* clipboard blocked */
    }
  };
  const jumpTo = (id?: string) => {
    if (!id) return;
    const el = listRef.current?.querySelector(`[data-mid="${id}"]`) as HTMLElement | null;
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.animate([{ backgroundColor: 'hsl(var(--sun) / 0.45)' }, { backgroundColor: 'transparent' }], { duration: 1200 });
  };

  const theirRead = readReceipts?.[friend.userId]?.getTime() ?? 0;
  const lastMine = [...messages].reverse().find((m) => m.senderId === userId && !m.pending);
  const seen = Boolean(lastMine?.sentAt && new Date(lastMine.sentAt).getTime() <= theirRead);
  const typing = (typingUsers ?? []).some((u: { userId?: string } | string) => (typeof u === 'string' ? u : u.userId) === friend.userId);
  const online = Boolean(presence?.online);
  const name = nameOf(friend);

  return (
    <>
      <header className="relative flex shrink-0 items-center gap-2 border-b-2 border-ink px-3 py-3">
        <button type="button" onClick={onBack} className="grid h-9 w-9 place-items-center rounded-md hover:bg-ink/[0.06]" aria-label="Back to friends">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button type="button" onClick={() => openProfile(friend.userId, name)} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md p-0.5 text-left hover:bg-ink/[0.04]" aria-label={`View ${name}’s profile`}>
          <ProfileFrame name={name} frame={friend.cosmetics?.frame} size={38} online={online} />
          <span className="min-w-0">
            <DialogTitle className="truncate text-base font-bold">{name}</DialogTitle>
            <span className={cn('block text-xs', typing ? 'text-pink' : online ? 'text-kelly' : 'text-ink-soft')}>
              {typing ? 'typing…' : activityLabel(friend.activity, presence)}
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            playSound('pop_tap');
            setPicker((p) => !p);
          }}
          aria-expanded={picker}
          className="btn-press h-9 shrink-0 bg-pink px-3 text-sm text-on-pink [--press:3px]"
        >
          <Gamepad2 className="h-4 w-4" /> Play
        </button>
        {picker && (
          <div className="absolute right-3 top-[calc(100%+6px)] z-20 w-64 animate-press-in rounded-lg border-2 border-ink bg-paper p-1.5 shadow-print" role="menu" aria-label={`Play with ${name}`}>
            {GAME_CHOICES.map(({ id, name: g, body, Icon }) => (
              <button
                key={id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setPicker(false);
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
        )}
      </header>

      <div className="relative min-h-0 flex-1">
        <div ref={listRef} onScroll={onScroll} className="h-full overflow-y-auto overscroll-contain px-3 py-3" aria-live="polite" onClick={() => setPicker(false)}>
          {status === 'loading' && <p className="py-10 text-center text-sm text-ink-soft">Loading…</p>}
          {status === 'error' && <p className="py-10 text-center text-sm text-tomato">{error ?? 'Chat unavailable'}</p>}
          {status === 'ready' && messages.length === 0 && (
            <div className="py-10 text-center">
              <p className="text-sm text-ink-soft">No messages yet.</p>
              <button type="button" onClick={() => setPicker(true)} className="mt-3 text-sm font-semibold underline underline-offset-4">
                Start a game with {name}
              </button>
            </div>
          )}
          {messages.map((m, i) => {
            const mine = m.senderId === userId;
            const at = m.sentAt ? new Date(m.sentAt) : null;
            const day = at ? dayLabel(at) : '';
            const prev = messages[i - 1];
            const next = messages[i + 1];
            const prevDay = prev?.sentAt ? dayLabel(new Date(prev.sentAt)) : '';
            const showDay = Boolean(day) && day !== prevDay;
            const grouped = Boolean(prev && prev.senderId === m.senderId && !showDay && i !== firstNew);
            const lastInRun = !next || next.senderId !== m.senderId;
            return (
              <div key={m.clientMessageId ?? m.id ?? i} data-mid={m.id}>
                {showDay && <p className="my-3 text-center text-[0.7rem] font-semibold text-ink-soft">{day}</p>}
                {i === firstNew && (
                  <p className="my-3 flex items-center gap-2 text-[0.7rem] font-bold text-pink" role="separator">
                    <span className="h-px flex-1 bg-pink" /> New <span className="h-px flex-1 bg-pink" />
                  </p>
                )}
                <Bubble
                  m={m}
                  mine={mine}
                  grouped={grouped}
                  lastInRun={lastInRun}
                  me={userId}
                  friendName={name}
                  menuOpen={menuFor === (m.id ?? m.clientMessageId)}
                  onMenu={(open) => setMenuFor(open ? m.id ?? m.clientMessageId ?? null : null)}
                  onReact={(e) => react(m, e)}
                  onReply={() => reply(m)}
                  onCopy={() => void copy(m)}
                  onJumpTo={jumpTo}
                  onJoinLink={onJoinLink}
                />
              </div>
            );
          })}
          {lastMine && seen && <p className="mt-1 text-right text-[0.7rem] text-ink-soft">Seen</p>}
          {typing && (
            <div className="mt-2 inline-flex gap-1 rounded-lg border-2 border-ink/20 bg-card px-3 py-2" aria-label="Typing">
              {[0, 1, 2].map((d) => (
                <span key={d} className="h-1.5 w-1.5 rounded-full bg-ink-soft animate-bump" style={{ animationDelay: `${d * 120}ms`, animationIterationCount: 'infinite' }} />
              ))}
            </div>
          )}
        </div>
        {below > 0 && (
          <button
            type="button"
            onClick={() => toBottom(true)}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 animate-press-in rounded-full border-2 border-ink bg-ink px-3 py-1.5 text-xs font-bold text-paper shadow-print-sm"
          >
            <ArrowDown className="mr-1 inline h-3.5 w-3.5" />
            {below} new
          </button>
        )}
      </div>

      {replyTo && (
        <div className="flex shrink-0 items-center gap-2 border-t-2 border-ink bg-paper-sunk px-3 py-2 text-sm">
          <Reply className="h-4 w-4 shrink-0 text-ink-soft" />
          <span className="min-w-0 flex-1 truncate">
            <span className="font-semibold">{replyTo.senderId === userId ? 'You' : name}: </span>
            <span className="text-ink-soft">{replyTo.text}</span>
          </span>
          <button type="button" onClick={() => setReplyTo(null)} className="grid h-7 w-7 place-items-center rounded hover:bg-ink/10" aria-label="Cancel reply">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      <form
        className={cn('flex shrink-0 items-end gap-2 px-3 pt-2.5', keyboardOpen ? 'pb-2.5' : 'pb-[max(env(safe-area-inset-bottom),0.75rem)]', !replyTo && 'border-t-2 border-ink')}
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <textarea
          ref={inputRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            sendTyping?.(e.target.value.length > 0);
            e.target.style.height = 'auto';
            e.target.style.height = `${Math.min(e.target.scrollHeight, 128)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send();
            } else if (e.key === 'Escape' && replyTo) setReplyTo(null);
          }}
          rows={1}
          maxLength={1000}
          placeholder={replyTo ? 'Reply' : `Message ${name}`}
          aria-label="Message"
          enterKeyHint="send"
          autoComplete="off"
          onFocus={() => {
            // Let the keyboard finish opening, then show the latest message.
            if (stick.current) window.setTimeout(() => toBottom(), 250);
          }}
          disabled={status !== 'ready'}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-[1.25rem] border-2 border-ink bg-card px-4 py-2.5 text-base leading-snug outline-none focus-visible:border-cobalt"
        />
        <button
          type="submit"
          disabled={!text.trim() || status !== 'ready'}
          // Keep the keyboard up after sending, like a messages app.
          onPointerDown={(e) => e.preventDefault()}
          className="btn-press h-11 w-11 shrink-0 rounded-full bg-cobalt text-on-cobalt [--press:3px] disabled:opacity-40"
          aria-label="Send"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </>
  );
}

/**
 * One message. Long-press, right-click, or the ⋯ button opens its actions:
 * a quick reaction, reply, or copy. Lobby and word-game links become live cards.
 */
function Bubble({
  m,
  mine,
  grouped,
  lastInRun,
  me,
  friendName,
  menuOpen,
  onMenu,
  onReact,
  onReply,
  onCopy,
  onJumpTo,
  onJoinLink,
}: {
  m: ChatMessage;
  mine: boolean;
  grouped: boolean;
  lastInRun: boolean;
  me: string | null;
  friendName: string;
  menuOpen: boolean;
  onMenu: (open: boolean) => void;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onCopy: () => void;
  onJumpTo: (id?: string) => void;
  onJoinLink: (href: string) => void;
}) {
  const press = useRef<number | null>(null);
  const lobby = m.text?.match(LOBBY_LINK);
  const play = m.text?.match(PLAY_LINK);
  const time = m.sentAt ? new Date(m.sentAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '';
  const reactions = Object.entries(m.reactions ?? {}) as [string, string][];
  const counts = reactions.reduce<Record<string, { n: number; mine: boolean }>>((acc, [uid, e]) => {
    acc[e] = { n: (acc[e]?.n ?? 0) + 1, mine: (acc[e]?.mine ?? false) || uid === me };
    return acc;
  }, {});
  const pressProps = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      press.current = window.setTimeout(() => {
        navigator.vibrate?.(8);
        onMenu(true);
      }, 450);
    },
    onPointerUp: () => press.current && window.clearTimeout(press.current),
    onPointerLeave: () => press.current && window.clearTimeout(press.current),
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      onMenu(true);
    },
  };

  let body: React.ReactNode;
  if (play) body = <PlayChatCard id={play[1]} mine={mine} onOpen={onJoinLink} />;
  else if (lobby) {
    const href = `/lobby/${lobby[2]}${lobby[4] ? `?passcode=${lobby[4]}` : ''}`;
    body = (
      <div className={cn('w-60 rounded-lg border-2 border-ink p-3', mine ? 'bg-cobalt/10' : 'bg-card')}>
        <p className="flex items-center gap-2 font-semibold">
          <Swords className="h-4 w-4 text-pink" /> Classic game
        </p>
        {lobby[4] && <p className="mt-0.5 text-xs text-ink-soft">Code {lobby[4]}</p>}
        <button type="button" onClick={() => onJoinLink(href)} className={cn('btn-press mt-2 h-9 w-full text-sm [--press:3px]', mine ? 'bg-paper' : 'bg-pink text-on-pink')}>
          {mine ? 'Open lobby' : 'Join'}
        </button>
      </div>
    );
  } else
    body = (
      <div
        className={cn(
          'whitespace-pre-wrap break-words rounded-lg px-3 py-2 text-[0.95rem] leading-snug',
          mine ? 'bg-cobalt text-on-cobalt' : 'border-2 border-ink bg-card',
          m.pending && 'opacity-60',
          m.failed && 'border-2 border-tomato'
        )}
      >
        {m.replyTo && (
          <button
            type="button"
            onClick={() => onJumpTo(m.replyTo?.id)}
            className={cn('mb-1.5 block w-full truncate rounded border-l-[3px] px-2 py-1 text-left text-xs', mine ? 'border-on-cobalt/60 bg-black/10' : 'border-ink/50 bg-ink/[0.05]')}
          >
            <span className="font-bold">{m.replyTo.senderId === me ? 'You' : friendName}</span> {m.replyTo.text}
          </button>
        )}
        {m.text}
        {m.failed && <span className="mt-1 block text-xs text-tomato">Not sent</span>}
      </div>
    );

  return (
    <div className={cn('group relative flex flex-col', mine ? 'items-end' : 'items-start', grouped ? 'mt-0.5' : 'mt-3')}>
      <div className={cn('flex max-w-[82%] items-center gap-1', mine && 'flex-row-reverse')}>
        <div {...pressProps} className="min-w-0 select-text" title={time}>
          {body}
        </div>
        {m.id && !m.pending && (
          <button
            type="button"
            onClick={() => onMenu(!menuOpen)}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink-soft opacity-0 transition-opacity hover:bg-ink/10 focus-visible:opacity-100 group-hover:opacity-100"
            aria-label="Message actions"
            aria-expanded={menuOpen}
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        )}
      </div>

      {reactions.length > 0 && (
        <div className={cn('-mt-1.5 flex gap-1', mine ? 'mr-2' : 'ml-2')}>
          {Object.entries(counts).map(([e, c]) => (
            <button
              key={e}
              type="button"
              onClick={() => onReact(e)}
              className={cn('relative z-[1] rounded-full border-[1.5px] px-1.5 text-xs leading-5', c.mine ? 'border-ink bg-sun text-on-sun' : 'border-ink/40 bg-card')}
              aria-label={`${e} ${c.n}${c.mine ? ', yours. Tap to remove' : ''}`}
            >
              {e}
              {c.n > 1 && <span className="ml-0.5 font-bold">{c.n}</span>}
            </button>
          ))}
        </div>
      )}

      {lastInRun && time && <span className="mt-0.5 px-1 text-[0.65rem] text-ink-soft">{time}</span>}

      {menuOpen && (
        <div
          className={cn('z-10 mt-1 flex animate-press-in items-center gap-0.5 rounded-full border-2 border-ink bg-paper p-1 shadow-print-sm', mine ? 'self-end' : 'self-start')}
          role="menu"
        >
          {QUICK_REACTIONS.map((e) => (
            <button key={e} type="button" role="menuitem" onClick={() => onReact(e)} className="grid h-8 w-8 place-items-center rounded-full text-lg transition-transform hover:scale-125" aria-label={`React ${e}`}>
              {e}
            </button>
          ))}
          <span className="mx-0.5 h-6 w-px bg-ink/20" />
          <button type="button" role="menuitem" onClick={onReply} className="grid h-8 w-8 place-items-center rounded-full hover:bg-ink/10" aria-label="Reply">
            <Reply className="h-4 w-4" />
          </button>
          {!play && !lobby && (
            <button type="button" role="menuitem" onClick={onCopy} className="grid h-8 w-8 place-items-center rounded-full hover:bg-ink/10" aria-label="Copy">
              <Copy className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
