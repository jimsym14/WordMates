'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { MessageCircle, Swords, UserPlus } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ProfileFrame } from '@/components/profile-frame';
import { useFriendsModal } from '@/components/friends-modal-provider';
import { useSound } from '@/components/sound-provider';
import { usePlayLauncher } from '@/components/play/play-launcher';
import { modeName } from '@/components/play/pair-record';
import { useToast } from '@/hooks/use-toast';
import { socialGet, socialPost } from '@/lib/social-client';
import { ratingBand } from '@/lib/ranked/elo';
import { WORD_GAMES } from '@/lib/play/modes';
import type { PairDoc } from '@/lib/play/pairs.server';
import { cn } from '@/lib/utils';
import { Banner, NameInk, TitleLine } from '@/components/cosmetics/looks';
import { useLooks } from '@/components/cosmetics/use-looks';
import { ACHIEVEMENT_BY_ID } from '@/lib/rewards/achievements';

interface PublicProfile {
  uid: string;
  username: string;
  photoURL: string | null;
  guest: boolean;
  frame: string;
  ink: string;
  title: string;
  banner: string;
  achievements: string[];
  level: number;
  rating: { elo: number; games: number; wins: number } | null;
  since: string | null;
  isMe: boolean;
  isFriend: boolean;
  pair: PairDoc | null;
}

const Ctx = createContext<{ open: (uid: string, name?: string) => void } | null>(null);

export function ProfileCardProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<{ uid: string; name?: string } | null>(null);
  const open = useCallback((uid: string, name?: string) => setTarget({ uid, name }), []);
  const value = useMemo(() => ({ open }), [open]);
  // Components above this provider (the friends modal) open cards with an event.
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ uid: string; name?: string }>).detail;
      if (d?.uid) open(d.uid, d.name);
    };
    window.addEventListener(PROFILE_EVENT, on);
    return () => window.removeEventListener(PROFILE_EVENT, on);
  }, [open]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <ProfileDialog target={target} onClose={() => setTarget(null)} />
    </Ctx.Provider>
  );
}

const PROFILE_EVENT = 'wm:open-profile';
const openByEvent = (uid: string, name?: string) => window.dispatchEvent(new CustomEvent(PROFILE_EVENT, { detail: { uid, name } }));

export function useProfileCard() {
  return useContext(Ctx) ?? { open: openByEvent };
}

/** A player's name that opens their profile card, in their name colour (and title, if asked). */
export function PlayerName({ uid, name, className, withTitle }: { uid: string; name: string; className?: string; withTitle?: boolean }) {
  const { open } = useProfileCard();
  const looks = useLooks(uid);
  return (
    <span className={cn('inline-flex min-w-0 max-w-full flex-col', withTitle ? 'items-start' : '')}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          open(uid, name);
        }}
        className={cn('max-w-full truncate rounded-sm underline decoration-ink/25 decoration-2 underline-offset-4 hover:decoration-pink focus-visible:outline-2', className)}
        aria-label={`${name}, view profile`}
      >
        <NameInk ink={looks?.ink}>{name}</NameInk>
      </button>
      {withTitle && <TitleLine title={looks?.title} />}
    </span>
  );
}

function ProfileDialog({ target, onClose }: { target: { uid: string; name?: string } | null; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const { playSound } = useSound();
  const { openFriendsModal } = useFriendsModal();
  const launcher = usePlayLauncher();
  const [p, setP] = useState<PublicProfile | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [requested, setRequested] = useState(false);

  useEffect(() => {
    if (!target) return;
    playSound('pop_tap');
    socialGet<PublicProfile>(`/api/profiles/${encodeURIComponent(target.uid)}`)
      .then(setP)
      .catch((e) => setErr(e instanceof Error ? e.message : 'Couldn’t load this profile'));
  }, [target, playSound]);

  const name = p?.username ?? target?.name ?? 'Player';
  const addFriend = async () => {
    try {
      await socialPost('/api/friends/request', { userId: target!.uid });
      setRequested(true);
      toast({ title: `Request sent to ${name}` });
    } catch (e) {
      toast({ variant: 'destructive', title: e instanceof Error ? e.message : 'Couldn’t send the request' });
    }
  };

  const records = useMemo(() => {
    if (!p?.pair || !target) return [];
    const modes = ['classic', ...WORD_GAMES.map((g) => g.id)];
    const out: { mode: string; text: string; day: string }[] = [];
    for (const m of modes) {
      const v = p.pair.versus?.[m];
      if (v) {
        const me = Object.entries(v.wins).find(([k]) => k !== target.uid)?.[1] ?? 0;
        const them = v.wins[target.uid] ?? 0;
        const dme = Object.entries(v.day.wins).find(([k]) => k !== target.uid)?.[1] ?? 0;
        const dthem = v.day.wins[target.uid] ?? 0;
        out.push({ mode: modeName(m), text: `${me}–${them}${v.draws ? ` (${v.draws} drawn)` : ''}`, day: `${dme}–${dthem}` });
      }
      const c = p.pair.coop?.[m];
      if (c) out.push({ mode: `${modeName(m)} co-op`, text: `${c.games} games, best ${c.best}`, day: `${c.day.games} today` });
    }
    return out;
  }, [p, target]);

  return (
    <Dialog
      open={Boolean(target)}
      onOpenChange={(o) => {
        if (o) return;
        setP(null);
        setErr(null);
        setRequested(false);
        onClose();
      }}
    >
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-sm gap-0 overflow-hidden p-0">
        <Banner banner={p?.banner} className="h-24 border-b-2 border-ink" />
        <div className="-mt-12 flex flex-col items-center px-5 pb-5 text-center">
          <div className="animate-[tile-boing_620ms_cubic-bezier(.3,1.5,.5,1)_both] rounded-full bg-paper">
            <ProfileFrame name={name} src={p?.photoURL} frame={p?.frame} size={96} />
          </div>
          <DialogHeader className="mt-2 space-y-0">
            <DialogTitle className="font-display text-2xl font-extrabold">
              <NameInk ink={p?.ink}>{name}</NameInk>
            </DialogTitle>
            <TitleLine title={p?.title} className="text-sm" />
            <DialogDescription className="text-sm text-ink-soft">
              {p ? `Level ${p.level}${p.rating ? `, rated ${p.rating.elo} (${ratingBand(p.rating.elo)})` : ''}` : err ?? 'Loading…'}
            </DialogDescription>
          </DialogHeader>

          {p?.rating && (
            <p className="mt-1 text-xs text-ink-soft">
              {p.rating.wins} ranked wins in {p.rating.games} games
            </p>
          )}

          {p && p.achievements.length > 0 && (
            <ul className="mt-3 flex flex-wrap justify-center gap-1.5" aria-label="Achievements">
              {p.achievements.map((id) => {
                const a = ACHIEVEMENT_BY_ID.get(id);
                if (!a) return null;
                return (
                  <li key={id} className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-card px-2 py-0.5 text-xs font-semibold" title={a.body}>
                    <span className="text-cobalt" aria-hidden>
                      ★
                    </span>
                    {a.name}
                  </li>
                );
              })}
            </ul>
          )}

          {records.length > 0 && (
            <div className="mt-4 w-full text-left">
              <p className="kicker">You and {name}</p>
              <table className="mt-1.5 w-full text-sm">
                <thead>
                  <tr className="border-b-2 border-ink text-xs text-ink-soft">
                    <th className="py-1 text-left font-semibold">Game</th>
                    <th className="py-1 text-right font-semibold">All time</th>
                    <th className="py-1 text-right font-semibold">Today</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r) => (
                    <tr key={r.mode} className="border-b border-ink/15">
                      <td className="py-1.5 font-semibold">{r.mode}</td>
                      <td className="numeral py-1.5 text-right">{r.text}</td>
                      <td className="numeral py-1.5 text-right text-ink-soft">{r.day}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {p && !p.isMe && (
            <div className="mt-5 grid w-full grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  launcher.openClassic('multiplayer', { invitee: { uid: p.uid, name } });
                }}
                className="btn-press h-11 bg-pink text-on-pink [--press:3px]"
                disabled={p.guest}
              >
                <Swords className="h-4 w-4" /> Challenge
              </button>
              {p.isFriend ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openFriendsModal();
                  }}
                  className="btn-press h-11 bg-card [--press:3px]"
                >
                  <MessageCircle className="h-4 w-4" /> Message
                </button>
              ) : (
                <button type="button" onClick={() => void addFriend()} disabled={requested || p.guest} className="btn-press h-11 bg-card [--press:3px]">
                  <UserPlus className="h-4 w-4" /> {requested ? 'Requested' : 'Add friend'}
                </button>
              )}
              {!p.guest && (
                <div className="col-span-2 mt-1 flex flex-wrap justify-center gap-1.5">
                  {WORD_GAMES.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        launcher.openWordGame(g.id, { invitee: { uid: p.uid, name }, style: 'pvp' });
                      }}
                      className="rounded-md border-[1.5px] border-ink/40 px-2.5 py-1 text-sm font-semibold hover:border-ink hover:bg-ink/[0.04]"
                    >
                      {g.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {p?.isMe && (
            <button
              type="button"
              onClick={() => {
                onClose();
                router.push('/settings');
              }}
              className="btn-press mt-5 h-11 w-full bg-card [--press:3px]"
            >
              Edit profile
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
