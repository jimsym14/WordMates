'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';

import { ProfileFrame } from '@/components/profile-frame';
import { useFriendsPresence } from '@/hooks/use-friends-presence';
import { socialGet } from '@/lib/social-client';
import type { FriendSummary } from '@/types/social';
import { cn, NO_AUTOFILL } from '@/lib/utils';
import { useSound } from '@/components/sound-provider';
import { ACCENT, type Accent } from './mode-kit';

export interface PickedFriend {
  uid: string;
  name: string;
}

/**
 * Pick one friend: a row of faces, online ones first with a live dot.
 * Tap a face to pick it; the picked one pops up in the mode colour.
 */
export function FriendPicker({
  value,
  onChange,
  disabled,
  accent = 'cobalt',
}: {
  value: PickedFriend | null;
  onChange: (f: PickedFriend | null) => void;
  disabled?: boolean;
  accent?: Accent;
}) {
  const { playSound } = useSound();
  const [friends, setFriends] = useState<FriendSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  useEffect(() => {
    if (disabled) return;
    socialGet<{ friends: FriendSummary[] }>('/api/friends')
      .then((r) => setFriends(r.friends))
      .catch(() => setFailed(true));
  }, [disabled]);
  const presence = useFriendsPresence(useMemo(() => friends?.map((f) => f.userId) ?? [], [friends]));

  const rows = useMemo(() => {
    const list = (friends ?? []).filter((f) => !q || (f.username ?? f.displayName ?? '').toLowerCase().includes(q.toLowerCase()));
    return list
      .map((f) => ({ f, on: Boolean(presence[f.userId]?.online) }))
      .sort((a, b) => Number(b.on) - Number(a.on) || (a.f.username ?? '').localeCompare(b.f.username ?? ''));
  }, [friends, presence, q]);
  const onlineCount = rows.filter((r) => r.on).length;
  const a = ACCENT[accent];

  if (disabled) return <Empty>Guests can’t add friends yet. Share a link instead.</Empty>;
  if (failed) return <p className="text-sm text-tomato">Couldn’t load your friends.</p>;
  if (!friends)
    return (
      <div className="flex gap-3 py-1" aria-label="Loading friends">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-[4.5rem] w-14 animate-pulse rounded-lg bg-ink/[0.06]" />
        ))}
      </div>
    );
  if (!friends.length) return <Empty>No friends yet. Add some from the Friends button, or share a link.</Empty>;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold text-ink-soft">
          <span className={cn('h-2 w-2 rounded-full', onlineCount ? 'bg-kelly' : 'bg-ink/30')} />
          {onlineCount ? `${onlineCount} online` : 'Nobody online, they’ll get a ping'}
        </span>
        {friends.length > 6 && (
          <label className="ml-auto flex h-8 w-36 items-center gap-1.5 rounded-full border-2 border-ink bg-card px-2.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find" className="min-w-0 flex-1 bg-transparent text-sm outline-none" aria-label="Find a friend" {...NO_AUTOFILL} name="wm-friend-filter" />
          </label>
        )}
      </div>
      <ul className="-mx-1 flex snap-x justify-evenly gap-1 overflow-x-auto overflow-y-hidden px-1 pb-2 pt-2 scrollbar-none touch-pan-x" role="radiogroup" aria-label="Friend">
        {rows.map(({ f, on }) => {
          const name = f.username ?? f.displayName ?? 'Friend';
          const sel = value?.uid === f.userId;
          return (
            <li key={f.userId} className="snap-start">
              <button
                type="button"
                role="radio"
                aria-checked={sel}
                aria-label={`${name}${on ? ', online' : ''}`}
                onClick={() => {
                  playSound(sel ? 'quick_pop' : 'click_pallo');
                  onChange(sel ? null : { uid: f.userId, name });
                }}
                className={cn(
                  'relative flex w-[4.4rem] flex-col items-center gap-1 rounded-lg px-1 pb-1.5 pt-1.5 transition-[transform,background-color] duration-200 [transition-timing-function:cubic-bezier(.3,1.6,.5,1)]',
                  sel ? cn(a.bg, a.on, '-translate-y-1 border-2 border-ink shadow-print-sm') : 'border-2 border-transparent hover:bg-ink/[0.05]',
                  !on && !sel && 'opacity-70'
                )}
              >
                <span className="relative">
                  <ProfileFrame name={name} src={f.photoURL} frame={f.cosmetics?.frame} colors={f.cosmetics?.frameColors} size={46} online={on} />
                  {sel && (
                    <span className="absolute -right-1 -top-1 grid h-5 w-5 animate-stamp-in place-items-center rounded-full border-2 border-ink bg-paper text-ink">
                      <Check className="h-3 w-3" strokeWidth={3.5} />
                    </span>
                  )}
                </span>
                <span className="w-full truncate text-center text-[0.72rem] font-bold leading-tight">{name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border-2 border-dashed border-ink/30 p-3 text-center text-sm text-ink-soft">{children}</p>;
}

/**
 * Multi-select circular friend avatar row for inline lobby invites.
 * Online friends appear first with a green presence dot; already-invited
 * friends show a green "Sent" check pill and can't be re-sent.
 */
export function MultiFriendPicker({
  selected,
  inviteAction,
  sentUids = [],
  onToggle,
  disabled,
  accent = 'pink',
}: {
  selected: PickedFriend[];
  inviteAction?: React.ReactNode;
  sentUids?: string[];
  onToggle: (friend: PickedFriend) => void;
  disabled?: boolean;
  accent?: Accent;
}) {
  const { playSound } = useSound();
  const [friends, setFriends] = useState<FriendSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');

  useEffect(() => {
    if (disabled) return;
    socialGet<{ friends: FriendSummary[] }>('/api/friends')
      .then((r) => setFriends(r.friends))
      .catch(() => setFailed(true));
  }, [disabled]);

  const presence = useFriendsPresence(useMemo(() => friends?.map((f) => f.userId) ?? [], [friends]));
  const selectedIds = useMemo(() => new Set(selected.map((s) => s.uid)), [selected]);
  const sentSet = useMemo(() => new Set(sentUids), [sentUids]);

  const rows = useMemo(() => {
    const list = (friends ?? []).filter((f) => !q || (f.username ?? f.displayName ?? '').toLowerCase().includes(q.toLowerCase()));
    return list
      .map((f) => ({ f, on: Boolean(presence[f.userId]?.online) }))
      .sort((a, b) => Number(b.on) - Number(a.on) || (a.f.username ?? '').localeCompare(b.f.username ?? ''));
  }, [friends, presence, q]);

  const onlineCount = rows.filter((r) => r.on).length;
  const a = ACCENT[accent];

  if (disabled) return <Empty>Sign in to invite friends directly, or share the link above.</Empty>;
  if (failed) return <p className="text-xs font-semibold text-tomato">Couldn’t load your friends.</p>;
  if (!friends) {
    return (
      <div className="flex gap-2 py-0.5" aria-label="Loading friends">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-14 w-14 animate-pulse rounded-xl bg-ink/[0.06]" />
        ))}
      </div>
    );
  }
  if (!friends.length) return <Empty>No friends yet. Copy the link above to invite anyone.</Empty>;

  return (
    <div className="space-y-1">
      <div className="flex min-h-8 items-center gap-2">
        {inviteAction ?? (
          <span className="flex min-w-0 items-center gap-1.5 text-xs font-extrabold text-ink-soft">
            <span className={cn('h-2 w-2 shrink-0 rounded-full', onlineCount ? 'bg-kelly' : 'bg-ink/30')} />
            {selected.length ? `${selected.length} picked` : onlineCount ? `Invite friends · ${onlineCount} online` : 'Invite friends'}
          </span>
        )}
        {friends.length > 6 && (
          <label className="ml-auto flex h-8 w-24 shrink-0 items-center gap-1 rounded-full border-[1.5px] border-ink bg-paper px-2">
            <Search className="h-3 w-3 shrink-0 text-ink-soft" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Find"
              className="min-w-0 flex-1 bg-transparent text-xs outline-none"
              aria-label="Find a friend"
              {...NO_AUTOFILL}
              name="wm-multi-friend-filter"
            />
          </label>
        )}
      </div>

      {!rows.length && <p className="py-1.5 text-xs text-ink-soft">No friends match that name.</p>}
      <ul className="-mx-1 flex snap-x gap-1 overflow-x-auto overflow-y-hidden px-1 pb-0.5 pt-1 scrollbar-none touch-pan-x" aria-label="Invite friends">
        {rows.map(({ f, on }) => {
          const name = f.username ?? f.displayName ?? 'Friend';
          const isSent = sentSet.has(f.userId);
          const sel = !isSent && selectedIds.has(f.userId);
          return (
            <li key={f.userId} className="snap-start">
              <button
                type="button"
                disabled={isSent}
                aria-pressed={sel}
                aria-label={`${name}${isSent ? ', invited' : on ? ', online' : ''}`}
                onClick={() => {
                  playSound(sel ? 'quick_pop' : 'click_pallo');
                  onToggle({ uid: f.userId, name });
                }}
                className={cn(
                  'relative flex w-[4.1rem] flex-col items-center gap-0.5 rounded-xl px-1 py-1 [@media(max-height:690px)]:py-0.5 transition-[transform,background-color] duration-200 [transition-timing-function:cubic-bezier(.3,1.6,.5,1)]',
                  isSent
                    ? 'cursor-default border-2 border-kelly/60 bg-kelly/10 opacity-85'
                    : sel
                      ? cn(a.bg, a.on, '-translate-y-0.5 border-2 border-ink shadow-print-sm')
                      : 'border-2 border-transparent hover:border-ink/20 hover:bg-ink/[0.04]',
                  !on && !sel && !isSent && 'opacity-90'
                )}
              >
                <span className="relative grid h-[46px] w-[46px] place-items-center [@media(max-height:690px)]:h-[38px]">
                  <ProfileFrame name={name} src={f.photoURL} frame={f.cosmetics?.frame} colors={f.cosmetics?.frameColors} size={38} online={on} />
                  {sel && (
                    <span className="absolute -right-1 -top-1 grid h-4 w-4 animate-stamp-in place-items-center rounded-full border-2 border-ink bg-paper text-ink">
                      <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                    </span>
                  )}
                  {isSent && (
                    <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full border-2 border-ink bg-kelly text-on-kelly">
                      <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                    </span>
                  )}
                </span>
                <span className="w-full truncate text-center text-[0.68rem] font-bold leading-tight">
                  {name}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
