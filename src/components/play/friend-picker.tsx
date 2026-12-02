'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';

import { ProfileFrame } from '@/components/profile-frame';
import { useFriendsPresence } from '@/hooks/use-friends-presence';
import { socialGet } from '@/lib/social-client';
import type { FriendSummary } from '@/types/social';
import { cn } from '@/lib/utils';

export interface PickedFriend {
  uid: string;
  name: string;
}

/** Pick one friend: online first, searchable, with frames and pictures. */
export function FriendPicker({ value, onChange, disabled }: { value: PickedFriend | null; onChange: (f: PickedFriend | null) => void; disabled?: boolean }) {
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

  if (disabled) return <p className="rounded-md border-2 border-dashed border-ink/30 p-3 text-sm text-ink-soft">Guests can’t have friends yet. Share a link instead.</p>;
  if (failed) return <p className="text-sm text-tomato">Couldn’t load your friends.</p>;
  if (!friends) return <div className="h-24 animate-pulse rounded-md bg-ink/[0.05]" />;
  if (!friends.length) return <p className="rounded-md border-2 border-dashed border-ink/30 p-3 text-sm text-ink-soft">No friends yet. Add them from the Friends button, or share a link.</p>;

  return (
    <div>
      {friends.length > 6 && (
        <label className="mb-2 flex h-10 items-center gap-2 rounded-md border-2 border-ink bg-card px-2.5">
          <Search className="h-4 w-4 text-ink-soft" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a friend" className="min-w-0 flex-1 bg-transparent outline-none" aria-label="Find a friend" />
        </label>
      )}
      <ul className="max-h-56 space-y-1 overflow-y-auto pr-1" role="radiogroup" aria-label="Friend">
        {rows.map(({ f, on }) => {
          const name = f.username ?? f.displayName ?? 'Friend';
          const sel = value?.uid === f.userId;
          return (
            <li key={f.userId}>
              <button
                type="button"
                role="radio"
                aria-checked={sel}
                onClick={() => onChange(sel ? null : { uid: f.userId, name })}
                className={cn(
                  'flex w-full items-center gap-3 rounded-md border-2 px-2.5 py-2 text-left transition-colors',
                  sel ? 'border-ink bg-cobalt text-on-cobalt' : 'border-transparent hover:border-ink/30 hover:bg-ink/[0.04]'
                )}
              >
                <ProfileFrame name={name} src={f.photoURL} frame={f.cosmetics?.frame} size={36} online={on} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{name}</span>
                  <span className={cn('block text-xs', sel ? 'opacity-80' : 'text-ink-soft')}>{on ? 'Online' : 'Offline, gets a notification'}</span>
                </span>
                {sel && <Check className="h-5 w-5" />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
