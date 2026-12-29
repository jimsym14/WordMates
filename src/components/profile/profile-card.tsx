'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { MessageCircle, Swords, UserPlus } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PrintScroll } from '@/components/print-scroll';
import { ProfileFrame } from '@/components/profile-frame';
import { useFriendsModal } from '@/components/friends-modal-provider';
import { useSound } from '@/components/sound-provider';
import { usePlayLauncher } from '@/components/play/play-launcher';
import { RivalryBoard } from '@/components/chat/rivalry';
import { useFirebase } from '@/components/firebase-provider';
import { useToast } from '@/hooks/use-toast';
import { socialGet, socialPost } from '@/lib/social-client';
import { ratingBand } from '@/lib/ranked/elo';
import { WORD_GAMES } from '@/lib/play/modes';
import type { PairDoc } from '@/lib/play/pairs.server';
import { cn } from '@/lib/utils';
import { Banner, NameInk, TitleLine } from '@/components/cosmetics/looks';
import { useLooks } from '@/components/cosmetics/use-looks';
import { ACHIEVEMENT_BY_ID } from '@/lib/rewards/achievements';
import type { PatternColors } from '@/lib/rewards/palettes';

interface PublicProfile {
  uid: string;
  username: string;
  photoURL: string | null;
  guest: boolean;
  frame: string;
  frameColors?: PatternColors | null;
  ink: string;
  title: string;
  banner: string;
  bannerColors?: PatternColors | null;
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
  const { userId } = useFirebase();
  const router = useRouter();
  const { toast } = useToast();
  const { playSound } = useSound();
  const { openFriendsModal } = useFriendsModal();
  const launcher = usePlayLauncher();
  const [loaded, setLoaded] = useState<{ uid: string; data: PublicProfile | null; err: string | null } | null>(null);
  const [requestedUid, setRequestedUid] = useState<string | null>(null);

  const close = useCallback(() => {
    setLoaded(null);
    setRequestedUid(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!target) return;
    let cancelled = false;
    const uid = target.uid;
    playSound('pop_tap');
    socialGet<PublicProfile>(`/api/profiles/${encodeURIComponent(uid)}`)
      .then((next) => {
        if (!cancelled) setLoaded({ uid, data: next, err: null });
      })
      .catch((e) => {
        if (!cancelled) setLoaded({ uid, data: null, err: e instanceof Error ? e.message : 'Couldn’t load this profile' });
      });
    return () => {
      cancelled = true;
    };
  }, [target, playSound]);

  const otherUid = target?.uid ?? null;
  const p = otherUid && loaded?.uid === otherUid ? loaded.data : null;
  const err = otherUid && loaded?.uid === otherUid ? loaded.err : null;
  const requested = Boolean(otherUid && requestedUid === otherUid);
  const name = p?.username ?? target?.name ?? 'Player';
  const achievements = Array.isArray(p?.achievements) ? p.achievements : [];
  const addFriend = async () => {
    if (!otherUid) return;
    try {
      await socialPost('/api/friends/request', { userId: otherUid });
      setRequestedUid(otherUid);
      toast({ title: `Request sent to ${name}` });
    } catch (e) {
      toast({ variant: 'destructive', title: e instanceof Error ? e.message : 'Couldn’t send the request' });
    }
  };

  return (
    <Dialog
      open={Boolean(target)}
      onOpenChange={(o) => {
        if (o) return;
        close();
      }}
    >
      <DialogContent overlayClassName="z-[85]" className="z-[85] flex max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-sm flex-col gap-0 overflow-hidden p-0">
        <Banner banner={p?.banner} colors={p?.bannerColors} className="h-16 shrink-0 border-b-2 border-ink" />
        <PrintScroll contentClassName="flex flex-col items-center px-4 pb-4 text-center">
          <div className="-mt-9 animate-[tile-boing_620ms_cubic-bezier(.3,1.5,.5,1)_both] rounded-full bg-paper p-0.5 shadow-print-sm">
            <ProfileFrame name={name} src={p?.photoURL} frame={p?.frame} colors={p?.frameColors} size={72} />
          </div>
          <DialogHeader className="mt-1.5 space-y-0">
            <DialogTitle className="font-display text-xl font-extrabold leading-tight">
              <NameInk ink={p?.ink}>{name}</NameInk>
            </DialogTitle>
            <TitleLine title={p?.title} className="text-xs" />
            <DialogDescription className="text-xs text-ink-soft">
              {p ? `Level ${p.level ?? 1}${typeof p.rating?.elo === 'number' ? `, rated ${p.rating.elo} (${ratingBand(p.rating.elo)})` : ''}` : err ?? 'Loading…'}
            </DialogDescription>
          </DialogHeader>

          {typeof p?.rating?.elo === 'number' && (
            <p className="mt-0.5 text-[0.7rem] text-ink-soft">
              {p.rating.wins ?? 0} ranked wins in {p.rating.games ?? 0} games
            </p>
          )}

          {p && achievements.length > 0 && (
            <ul className="mt-2 flex flex-wrap justify-center gap-1" aria-label="Achievements">
              {achievements.map((id) => {
                const a = ACHIEVEMENT_BY_ID.get(id);
                if (!a) return null;
                return (
                  <li key={id} className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-card px-2 py-0.5 text-[0.68rem] font-semibold" title={a.body}>
                    <span className="text-cobalt" aria-hidden>
                      ★
                    </span>
                    {a.name}
                  </li>
                );
              })}
            </ul>
          )}

          {p?.pair && !p.isMe && userId && otherUid && (
            <div className="mt-3 w-full rounded-xl border-2 border-ink bg-card p-2.5 text-left shadow-print-sm">
              <p className="mb-1.5 flex items-center gap-1.5 font-display text-sm font-extrabold">
                <Swords className="h-3.5 w-3.5" /> You and {name}
              </p>
              <RivalryBoard pair={p.pair} me={userId} other={otherUid} otherName={name} initial="all" compact />
            </div>
          )}

          {p && !p.isMe && (
            <div className="mt-3 grid w-full grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const uid = p.uid;
                  close();
                  launcher.openClassic('multiplayer', { invitee: { uid, name } });
                }}
                className="btn-press h-10 bg-pink text-sm text-on-pink [--press:3px]"
                disabled={p.guest}
              >
                <Swords className="h-4 w-4" /> Challenge
              </button>
              {p.isFriend ? (
                <button
                  type="button"
                  onClick={() => {
                    close();
                    openFriendsModal();
                  }}
                  className="btn-press h-10 bg-card text-sm [--press:3px]"
                >
                  <MessageCircle className="h-4 w-4" /> Message
                </button>
              ) : (
                <button type="button" onClick={() => void addFriend()} disabled={requested || p.guest} className="btn-press h-10 bg-card text-sm [--press:3px]">
                  <UserPlus className="h-4 w-4" /> {requested ? 'Requested' : 'Add friend'}
                </button>
              )}
              {!p.guest && (
                <div className="col-span-2 flex flex-wrap justify-center gap-1">
                  {WORD_GAMES.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        const uid = p.uid;
                        close();
                        launcher.openWordGame(g.id, { invitee: { uid, name }, style: 'pvp' });
                      }}
                      className="rounded-md border-[1.5px] border-ink/40 px-2 py-0.5 text-xs font-semibold hover:border-ink hover:bg-ink/[0.04]"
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
                close();
                router.push('/settings');
              }}
              className="btn-press mt-4 h-10 w-full bg-card text-sm [--press:3px]"
            >
              Edit profile
            </button>
          )}
        </PrintScroll>
      </DialogContent>
    </Dialog>
  );
}
