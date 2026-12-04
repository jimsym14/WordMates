'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { ArrowLeft, MessageCircle, Search, UserPlus, X } from 'lucide-react';

import { useFirebase } from '@/components/firebase-provider';
import { useFriendsModal } from '@/components/friends-modal-provider';
import { PlayWithMenu } from '@/components/friends-modal';
import { usePlayLauncher } from '@/components/play/play-launcher';
import { useProfileCard } from '@/components/profile/profile-card';
import { ProfileFrame } from '@/components/profile-frame';
import { InlineDock } from '@/components/dock/corner-dock';
import { ChatThread } from '@/components/chat/chat-thread';
import { useSound } from '@/components/sound-provider';
import { useChatRoom } from '@/hooks/use-chat-room';
import { lastSeenLabel, useFriendsPresence, type Presence } from '@/hooks/use-friends-presence';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { useVisualViewport } from '@/hooks/use-visual-viewport';
import { socialGet } from '@/lib/social-client';
import { cn, NO_AUTOFILL } from '@/lib/utils';
import { isGuestProfile } from '@/types/user';
import type { FriendSummary } from '@/types/social';

/**
 * Chat: every conversation in one place.
 * Phones: the list, then a conversation that takes the whole visible screen
 * (the tab bar steps aside, the composer rides on the keyboard). The open
 * conversation lives in the URL, so the system Back gesture closes it.
 * Wider screens: list and conversation side by side.
 */

type Preview = { text: string | null; at: number; senderId: string | null };
const chatIdFor = (f: FriendSummary) => `friend_${f.friendshipId}`;
const nameOf = (f: { username?: string | null; displayName?: string | null }) => f.username || f.displayName || 'Player';

function when(at: number) {
  if (!at) return '';
  const d = new Date(at);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const days = Math.floor((today.getTime() - at) / 86_400_000);
  if (days < 7) return d.toLocaleDateString(undefined, { weekday: 'short' });
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function ChatPage() {
  return (
    <Suspense fallback={null}>
      <ChatScreen />
    </Suspense>
  );
}

function ChatScreen() {
  useScrollLock(true);
  useVisualViewport();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const openId = params?.get('with') ?? null;
  const { user, db, profile } = useFirebase();
  const { openFriendsModal, unreadChatIds, pendingRequestCount } = useFriendsModal();
  const { playSound } = useSound();
  const guest = isGuestProfile(profile);

  const [friends, setFriends] = useState<FriendSummary[] | null>(null);
  const [previews, setPreviews] = useState<Record<string, Preview>>({});
  const [q, setQ] = useState('');
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!user || guest) return;
    try {
      const r = await socialGet<{ friends: FriendSummary[] }>('/api/friends');
      setFriends(r.friends ?? []);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [user, guest]);
  useEffect(() => {
    void Promise.resolve().then(load);
    const id = window.setInterval(() => void load(), 45_000);
    return () => window.clearInterval(id);
  }, [load]);

  useEffect(() => {
    if (!db || !user || guest) return;
    const qy = query(collection(db, 'chats'), where('memberIds', 'array-contains', user.uid), where('scope', '==', 'friend'));
    return onSnapshot(
      qy,
      (snap) => {
        const next: Record<string, Preview> = {};
        snap.forEach((d) => {
          const v = d.data();
          next[d.id] = { text: typeof v.lastMessageText === 'string' ? v.lastMessageText : null, at: v.lastMessageAt?.toMillis?.() ?? 0, senderId: v.lastSenderId ?? null };
        });
        setPreviews(next);
      },
      () => {}
    );
  }, [db, user, guest]);

  const presence = useFriendsPresence(useMemo(() => friends?.map((f) => f.userId) ?? [], [friends]));

  const rows = useMemo(() => {
    const list = (friends ?? []).filter((f) => !q.trim() || nameOf(f).toLowerCase().includes(q.trim().toLowerCase().replace(/^@/, '')));
    return list.sort(
      (a, b) =>
        Number(unreadChatIds.has(chatIdFor(b))) - Number(unreadChatIds.has(chatIdFor(a))) ||
        (previews[chatIdFor(b)]?.at ?? 0) - (previews[chatIdFor(a)]?.at ?? 0) ||
        Number(Boolean(presence[b.userId]?.online)) - Number(Boolean(presence[a.userId]?.online)) ||
        nameOf(a).localeCompare(nameOf(b))
    );
  }, [friends, q, unreadChatIds, previews, presence]);

  const active = friends?.find((f) => f.friendshipId === openId) ?? null;
  const open = (f: FriendSummary) => {
    playSound('pop_tap');
    router.push(`${pathname}?with=${encodeURIComponent(f.friendshipId)}`);
  };
  // Back always goes to the front page; the Chat tab brings you back to the list.
  const close = () => {
    playSound('quick_pop');
    router.push('/');
  };

  return (
    // An open conversation on a phone sits above the tab bar (z-40), so its composer is always reachable,
    // while staying below Radix dialogs (z-50+) so profile cards and game modals always open on top.
    <div className={cn('fixed inset-x-0 flex justify-center overflow-hidden bg-paper sm:z-30 sm:px-4 sm:py-4', active ? 'z-[45]' : 'z-30')} style={{ top: 'var(--app-top, 0px)', height: 'var(--app-h, 100dvh)' }}>
      <div className="flex h-full min-h-0 w-full max-w-5xl overflow-hidden bg-paper sm:rounded-xl sm:border-2 sm:border-ink sm:shadow-print">
        {/* Conversation list */}
        <section className={cn('flex min-h-0 w-full flex-col sm:w-[21rem] sm:shrink-0 sm:border-r-2 sm:border-ink', active && 'max-sm:hidden')} aria-label="Conversations">
          <header className="shrink-0 px-3 pb-2 pt-[max(env(safe-area-inset-top),0.6rem)] sm:pt-3">
            <div className="flex h-10 items-center gap-1">
              <button type="button" onClick={() => router.push('/')} className="grid h-10 w-10 shrink-0 place-items-center rounded-md hover:bg-ink/[0.06]" aria-label="Back to front page">
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="masthead min-w-0 flex-1 truncate pl-1 text-[2rem] leading-none">Chat</h1>
              <InlineDock className="shrink-0" />
            </div>
            {!guest && (
              <div className="mt-2 flex gap-2">
                <label className="relative min-w-0 flex-1">
                  <span className="sr-only">Find a conversation</span>
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Find a friend"
                    name="wm-chat-search"
                    {...NO_AUTOFILL}
                    className="h-11 w-full rounded-full border-2 border-ink bg-card pl-9 pr-9 text-base outline-none focus-visible:border-cobalt"
                    enterKeyHint="search"
                  />
                  {q && (
                    <button type="button" onClick={() => setQ('')} className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full hover:bg-ink/10" aria-label="Clear search">
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    playSound('pop_tap');
                    openFriendsModal();
                  }}
                  className="btn-press relative h-11 w-11 shrink-0 rounded-full bg-sun text-on-sun [--press:3px]"
                  aria-label={pendingRequestCount ? `Add friends, ${pendingRequestCount} requests waiting` : 'Add friends'}
                >
                  <UserPlus className="h-4 w-4" />
                  {pendingRequestCount > 0 && (
                    <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full border-2 border-paper bg-pink px-1 text-[0.65rem] font-black text-on-pink">{pendingRequestCount}</span>
                  )}
                </button>
              </div>
            )}
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1.5 pb-[calc(4.6rem+env(safe-area-inset-bottom))] sm:pb-3">
            {guest ? (
              <Empty title="Chat is for accounts" body="Make an account to add friends and talk between games." />
            ) : failed && !friends ? (
              <Empty title="Couldn’t load your chats" body="Check your connection, then pull this page again." />
            ) : friends === null ? (
              <ul className="space-y-1 px-1 pt-2" aria-busy>
                {Array.from({ length: 6 }, (_, i) => (
                  <li key={i} className="flex items-center gap-3 px-2 py-2.5">
                    <span className="h-12 w-12 animate-pulse rounded-full bg-ink/10" />
                    <span className="flex-1 space-y-1.5">
                      <span className="block h-3.5 w-1/2 animate-pulse rounded bg-ink/10" />
                      <span className="block h-3 w-3/4 animate-pulse rounded bg-ink/[0.07]" />
                    </span>
                  </li>
                ))}
              </ul>
            ) : friends.length === 0 ? (
              <Empty
                title="Nobody to talk to yet"
                body="Add a friend by username and your chats will live here."
                action={
                  <button type="button" onClick={openFriendsModal} className="btn-press mt-4 h-11 bg-pink px-5 text-on-pink [--press:3px]">
                    <UserPlus className="h-4 w-4" /> Add a friend
                  </button>
                }
              />
            ) : rows.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-ink-soft">No friend called “{q}”.</p>
            ) : (
              <ul>
                {rows.map((f) => (
                  <Row key={f.friendshipId} f={f} p={presence[f.userId]} preview={previews[chatIdFor(f)]} unread={unreadChatIds.has(chatIdFor(f))} me={user?.uid} active={f.friendshipId === openId} onOpen={() => open(f)} />
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Conversation */}
        <section
          className={cn(
            'min-h-0 min-w-0 flex-1 overflow-hidden sm:h-full',
            active ? 'max-sm:fixed max-sm:inset-x-0 max-sm:top-[var(--app-top,0px)] max-sm:z-[45] max-sm:h-[var(--app-h,100dvh)] max-sm:bg-paper' : 'max-sm:hidden'
          )}
          aria-label="Conversation"
        >
          {active ? (
            <Conversation key={active.friendshipId} friend={active} presence={presence[active.userId]} onBack={close} />
          ) : (
            <div className="hidden h-full flex-col items-center justify-center gap-2 p-8 text-center sm:flex">
              <span className="grid h-16 w-16 -rotate-6 place-items-center rounded-2xl border-2 border-ink bg-cobalt text-on-cobalt shadow-print-sm">
                <MessageCircle className="h-7 w-7" />
              </span>
              <p className="mt-2 font-display text-2xl font-extrabold">Pick a conversation</p>
              <p className="max-w-xs text-sm text-ink-soft">Or start a game from any chat with the Play button.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Empty({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="font-display text-xl font-extrabold">{title}</p>
      <p className="mt-1 text-sm text-ink-soft">{body}</p>
      {action}
    </div>
  );
}

function Row({ f, p, preview, unread, me, active, onOpen }: { f: FriendSummary; p?: Presence; preview?: Preview; unread: boolean; me?: string; active: boolean; onOpen: () => void }) {
  const online = Boolean(p?.online);
  const playing = online && f.activity?.kind === 'playing';
  const snippet = preview?.text ? `${preview.senderId === me ? 'You: ' : ''}${preview.text}` : null;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-current={active ? 'true' : undefined}
        className={cn('flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors', active ? 'bg-cobalt/15' : 'hover:bg-ink/[0.05] active:bg-ink/[0.08]')}
      >
        <ProfileFrame uid={f.userId} name={nameOf(f)} frame={f.cosmetics?.frame} colors={f.cosmetics?.frameColors} size={48} online={online} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className={cn('min-w-0 flex-1 truncate', unread ? 'font-extrabold' : 'font-semibold')}>{nameOf(f)}</span>
            <span className={cn('shrink-0 text-[0.7rem]', unread ? 'font-bold text-pink' : 'text-ink-soft')}>{when(preview?.at ?? 0)}</span>
          </span>
          <span className="flex items-center gap-2">
            <span className={cn('min-w-0 flex-1 truncate text-sm', unread ? 'font-semibold text-ink' : 'text-ink-soft')}>
              {snippet ?? (playing ? <span className="text-kelly">In a game</span> : online ? <span className="text-kelly">Online</span> : lastSeenLabel(p?.lastSeen ?? null))}
            </span>
            {unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-pink" aria-label="Unread" />}
          </span>
        </span>
      </button>
    </li>
  );
}

function Conversation({ friend, presence, onBack }: { friend: FriendSummary; presence?: Presence; onBack: () => void }) {
  const router = useRouter();
  const launcher = usePlayLauncher();
  const { open: openProfile } = useProfileCard();
  const context = useMemo(
    () => ({ scope: 'friend' as const, friendshipId: friend.friendshipId, friendUserId: friend.userId, friendDisplayName: nameOf(friend) }),
    [friend]
  );
  const room = useChatRoom({ context });
  const name = nameOf(friend);
  const online = Boolean(presence?.online);
  return (
    <ChatThread
      room={room}
      onBack={onBack}
      backLabel="Back to the front page"
      title={name}
      subtitle={<span className={online ? 'text-kelly' : 'text-ink-soft'}>{online ? (friend.activity?.kind === 'playing' ? 'In a game' : 'Online') : lastSeenLabel(presence?.lastSeen ?? null)}</span>}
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
      actions={
        <PlayWithMenu
          name={name}
          onPickGame={(g) => {
            const invitee = { uid: friend.userId, name };
            if (g === 'classic') launcher.openClassic('multiplayer', { invitee });
            else if (g === 'speed') launcher.openSpeed({ invitee });
            else launcher.openWordGame(g, { invitee, style: 'pvp' });
          }}
        />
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
      onJoinLink={(href) => router.push(href)}
      emptyState={
        <div className="flex flex-col items-center py-12 text-center">
          <ProfileFrame uid={friend.userId} name={name} frame={friend.cosmetics?.frame} colors={friend.cosmetics?.frameColors} size={64} />
          <p className="mt-3 font-display text-xl font-extrabold">Say hi to {name}</p>
          <p className="text-sm text-ink-soft">Or tap Play to start something.</p>
        </div>
      }
      className="sm:rounded-r-xl"
    />
  );
}
