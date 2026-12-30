'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Compass, Lock, Play, Sparkles, Swords, User, Users } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { setCachedPlayView } from '@/lib/play/client-cache';
import {
  QUIZ_CATEGORIES,
  QUIZ_COUNTS,
  QUIZ_MAX_PLAYERS,
  QUIZ_MIN_PARTY,
  QUIZ_TIMERS,
  type QuizCategory,
  type QuizCount,
  type QuizTimerSeconds,
} from '@/lib/play/options';
import type { BotLevel, PlayStyle } from '@/lib/play/modes';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import type { PlayView } from '@/lib/play/server';
import { socialPost } from '@/lib/social-client';
import { cn, NO_AUTOFILL } from '@/lib/utils';

import type { PickedFriend } from './friend-picker';
import { howToSteps } from './how-to';
import { ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleCta } from './setup-wizard';

export function QuizModal({
  open,
  invitee,
  onClose,
}: {
  open: boolean;
  invitee?: PickedFriend | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const { userId } = useFirebase();
  const { playSound } = useSound();
  const seed = useQuipSeed(open);

  const [style, setStyle] = useState<PlayStyle>('solo');
  const [category, setCategory] = useState<QuizCategory>('All mixed');
  const [count, setCount] = useState<QuizCount>(10);
  const [secondsPerQ, setSecondsPerQ] = useState<QuizTimerSeconds>(15);
  const [bot, setBot] = useState<BotLevel>('steady');
  const [maxPlayers, setMaxPlayers] = useState<number>(QUIZ_MAX_PLAYERS);
  const [isPublic, setIsPublic] = useState(true);
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStyle(invitee ? 'pvp' : 'solo');
    setErr(null);
    setInfo(false);
    setBusy(false);
    setPasscode('');
    setIsPublic(true);
  }, [open, invitee]);

  const launchPlay = async () => {
    if (!userId || busy) return;
    if (style === 'party' && !isPublic && passcode.trim().length < 2) {
      setErr('Add a quick room passcode (2+ chars) or switch to Public.');
      return;
    }
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const res = await socialPost<{ id: string; view?: PlayView }>('/api/play', {
        game: 'quiz',
        style,
        bot: style === 'bot' ? bot : undefined,
        invitee: style === 'pvp' ? invitee?.uid : undefined,
        passcode: style === 'party' && !isPublic ? passcode.trim() : undefined,
        quiz: {
          category,
          count,
          secondsPerQ,
          maxPlayers: style === 'party' ? maxPlayers : 2,
          isPublic: style === 'party' ? isPublic : true,
        },
      });
      if (res.view) setCachedPlayView(userId, res.id, res.view);
      onClose();
      router.push(`/play/${res.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t launch Pop Press');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,48rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
        <ModeHeader
          accent="pink"
          icon={<Sparkles className="h-6 w-6" />}
          title="Pop Press"
          blurb={pickQuip('quiz', seed)}
          onInfo={() => {
            playSound('pop_tap');
            setInfo(true);
          }}
          titleSlot={(c, cls) => <DialogTitle className={cls}>{c}</DialogTitle>}
          descSlot={(c, cls) => <DialogDescription className={cn(cls, 'text-current')}>{c}</DialogDescription>}
        />

        <PrintScroll contentClassName="space-y-3.5 px-5 py-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Mode</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  router.push('/lobbies?section=quiz');
                }}
                className="inline-flex items-center gap-1 text-[0.7rem] font-extrabold text-cobalt underline underline-offset-2"
              >
                <Compass className="h-3 w-3" /> Join live room
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1 rounded-2xl border-2 border-ink bg-paper p-1">
              {(
                [
                  { id: 'solo', label: 'Solo', Icon: User },
                  { id: 'bot', label: 'Bot', Icon: Bot },
                  { id: 'pvp', label: '1v1', Icon: Swords },
                  { id: 'party', label: 'Party', Icon: Users },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = style === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setStyle(id);
                    }}
                    className={cn(
                      'flex h-10 flex-col items-center justify-center gap-0.5 rounded-xl border-[1.5px] text-[0.68rem] font-black transition-colors',
                      active
                        ? 'border-ink bg-pink text-on-pink shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                        : 'border-transparent text-ink-soft hover:bg-card hover:text-ink'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-black uppercase tracking-wider text-ink-soft">Category</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {QUIZ_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    setCategory(cat);
                  }}
                  className={cn(
                    'btn-bubble h-7 rounded-full px-2.5 text-[0.7rem] font-extrabold',
                    category === cat ? 'bg-pink text-on-pink' : 'bg-card text-ink'
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-ink-soft">Questions</p>
              <div className="mt-1 flex gap-1">
                {QUIZ_COUNTS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setCount(n);
                    }}
                    className={cn(
                      'h-9 flex-1 rounded-lg border-2 border-ink text-xs font-black',
                      count === n ? 'bg-ink text-paper' : 'bg-card'
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-ink-soft">Timer</p>
              <div className="mt-1 flex gap-1">
                {QUIZ_TIMERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setSecondsPerQ(s);
                    }}
                    className={cn(
                      'h-9 flex-1 rounded-lg border-2 border-ink text-xs font-black',
                      secondsPerQ === s ? 'bg-ink text-paper' : 'bg-card'
                    )}
                  >
                    {s}s
                  </button>
                ))}
              </div>
            </div>
          </div>

          {style === 'bot' && (
            <div className="flex gap-1.5">
              {(['easy', 'steady', 'sharp'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    setBot(lvl);
                  }}
                  className={cn(
                    'h-9 flex-1 rounded-lg border-2 border-ink text-xs font-black capitalize',
                    bot === lvl ? 'bg-sun text-on-sun' : 'bg-card'
                  )}
                >
                  {lvl}
                </button>
              ))}
            </div>
          )}

          {style === 'party' && (
            <div className="space-y-2.5 rounded-xl border-2 border-ink/20 bg-paper-sunk/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-ink-soft">Max seats</span>
                <div className="flex gap-1">
                  {[4, 6, 8].map((cap) => (
                    <button
                      key={cap}
                      type="button"
                      onClick={() => {
                        playSound('click_pallo');
                        setMaxPlayers(Math.max(QUIZ_MIN_PARTY, Math.min(QUIZ_MAX_PLAYERS, cap)));
                      }}
                      className={cn(
                        'h-7 w-9 rounded-md border-[1.5px] border-ink text-xs font-black',
                        maxPlayers === cap ? 'bg-kelly text-on-kelly' : 'bg-card'
                      )}
                    >
                      {cap}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    setIsPublic(true);
                  }}
                  className={cn(
                    'h-8 rounded-lg border-[1.5px] border-ink text-xs font-extrabold',
                    isPublic ? 'bg-ink text-paper' : 'bg-card'
                  )}
                >
                  Public room
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    setIsPublic(false);
                  }}
                  className={cn(
                    'inline-flex h-8 items-center justify-center gap-1 rounded-lg border-[1.5px] border-ink text-xs font-extrabold',
                    !isPublic ? 'bg-ink text-paper' : 'bg-card'
                  )}
                >
                  <Lock className="h-3 w-3" /> Passcode
                </button>
              </div>
              {!isPublic && (
                <Input
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value.slice(0, 12))}
                  placeholder="Room passcode"
                  {...NO_AUTOFILL}
                  className="h-9 bg-card text-sm font-bold"
                />
              )}
            </div>
          )}

          {err && <p className="text-center text-xs font-bold text-tomato">{err}</p>}

          <BubbleCta
            accent="pink"
            loading={busy}
            disabled={!userId}
            icon={<Play className="h-4 w-4 fill-current" />}
            onClick={() => void launchPlay()}
          >
            {style === 'party' ? 'Open Party Room' : style === 'pvp' ? 'Create 1v1 Duel' : style === 'bot' ? 'Play vs Bot' : 'Start Pop Press'}
          </BubbleCta>
        </PrintScroll>

        {info && (
          <div className="fixed inset-0 z-50">
            <ModeInfoPanel open onClose={() => setInfo(false)} accent="pink" title="Pop Press" steps={howToSteps('quiz')} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
