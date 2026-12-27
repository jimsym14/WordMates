'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Compass, Lock, Sparkles, Swords, User, Users } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { socialPost } from '@/lib/social-client';
import {
  QUIZ_CATEGORIES,
  QUIZ_COUNTS,
  QUIZ_MAX_PLAYERS,
  QUIZ_MIN_PARTY,
  QUIZ_TIMERS,
  type QuizCategory,
  type QuizCount,
  type QuizTimerSeconds,
} from '@/lib/play/quiz';
import type { BotLevel, PlayStyle } from '@/lib/play/modes';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import { cn, NO_AUTOFILL } from '@/lib/utils';

import type { PickedFriend } from './friend-picker';
import { howToSteps } from './how-to';
import { ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleChoice, BubbleCta, WizardFrame, type WizardChip } from './setup-wizard';

type QuizStep = 'style' | 'config';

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

  const [step, setStep] = useState<QuizStep>('style');
  const [dir, setDir] = useState(1);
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
    setStep(invitee ? 'config' : 'style');
    setStyle(invitee ? 'pvp' : 'solo');
    setDir(1);
    setErr(null);
    setInfo(false);
    setBusy(false);
    setPasscode('');
    setIsPublic(true);
  }, [open, invitee]);

  const go = (next: QuizStep, d: number) => {
    setErr(null);
    setDir(d);
    setStep(next);
  };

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
      const { id } = await socialPost<{ id: string }>('/api/play', {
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
      onClose();
      router.push(`/play/${id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t launch Pop Press');
    } finally {
      setBusy(false);
    }
  };

  const styleLabel =
    style === 'party'
      ? 'Party Room'
      : style === 'pvp'
        ? '1v1 Duel'
        : style === 'bot'
          ? 'Vs Bot'
          : 'Solo Showdown';

  const chips: WizardChip[] =
    step === 'config'
      ? [{ label: styleLabel, accent: 'pink', onClick: () => go('style', -1) }]
      : [];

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

        <PrintScroll contentClassName="px-5 py-4">
          <WizardFrame
            stepKey={step}
            direction={dir}
            stepIndex={step === 'style' ? 0 : 1}
            totalSteps={2}
            accent="pink"
            chips={chips}
            onBack={step === 'config' && !invitee ? () => go('style', -1) : undefined}
            title={step === 'style' ? 'How are we playing?' : 'Tune the edition'}
            subtitle={
              step === 'style'
                ? '180 fresh pop-culture, gaming, tech, science & world questions.'
                : 'Final Edition unlocks 2× Double Down — high risk, huge comeback.'
            }
          >
            {step === 'style' ? (
              <div className="space-y-2.5 pt-0.5">
                <BubbleChoice
                  icon={<User className="h-5 w-5" />}
                  title="Solo Showdown"
                  badge="Quick"
                  description="Beat your best with speed bonuses & one 50/50 Ink Blot."
                  accent="pink"
                  onClick={() => {
                    setStyle('solo');
                    go('config', 1);
                  }}
                />
                <BubbleChoice
                  icon={<Bot className="h-5 w-5" />}
                  title="Vs Bot"
                  description="Same exact deck against Easy, Steady, or Sharp."
                  accent="sun"
                  onClick={() => {
                    setStyle('bot');
                    go('config', 1);
                  }}
                />
                <BubbleChoice
                  icon={<Swords className="h-5 w-5" />}
                  title="1v1 Friend Duel"
                  description="Challenge a friend on identical questions — faster tiebreak."
                  accent="cobalt"
                  onClick={() => {
                    setStyle('pvp');
                    go('config', 1);
                  }}
                />
                <BubbleChoice
                  icon={<Users className="h-5 w-5" />}
                  title="Host Party Room"
                  badge="2–8 players"
                  description="Synchronized live questions, vote bars & podium celebration."
                  accent="kelly"
                  onClick={() => {
                    setStyle('party');
                    go('config', 1);
                  }}
                />
                <BubbleChoice
                  icon={<Compass className="h-5 w-5" />}
                  title="Join Party Room"
                  description="Browse live open Pop Press rooms in Lobbies."
                  accent="tomato"
                  onClick={() => {
                    onClose();
                    router.push('/lobbies?section=quiz');
                  }}
                />
              </div>
            ) : (
              <div className="space-y-4 pt-0.5">
                <div>
                  <p className="text-xs font-extrabold text-ink-soft">Category</p>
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
                          'btn-bubble h-8 rounded-full px-3 text-xs font-extrabold',
                          category === cat ? 'bg-pink text-on-pink' : 'bg-card text-ink',
                        )}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs font-extrabold text-ink-soft">Questions</p>
                    <div className="mt-1 flex gap-1.5">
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
                            count === n ? 'bg-ink text-paper' : 'bg-card',
                          )}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-ink-soft">Timer</p>
                    <div className="mt-1 flex gap-1.5">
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
                            secondsPerQ === s ? 'bg-ink text-paper' : 'bg-card',
                          )}
                        >
                          {s}s
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {style === 'bot' && (
                  <div>
                    <p className="text-xs font-extrabold text-ink-soft">Bot level</p>
                    <div className="mt-1 flex gap-1.5">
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
                            bot === lvl ? 'bg-sun text-on-sun' : 'bg-card',
                          )}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {style === 'party' && (
                  <div className="space-y-3 rounded-xl border-2 border-ink/20 bg-paper-sunk/60 p-3">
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
                              maxPlayers === cap ? 'bg-kelly text-on-kelly' : 'bg-card',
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
                          isPublic ? 'bg-ink text-paper' : 'bg-card',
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
                          !isPublic ? 'bg-ink text-paper' : 'bg-card',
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

                <BubbleCta accent="pink" disabled={busy || !userId} onClick={() => void launchPlay()}>
                  {busy
                    ? 'Setting up…'
                    : style === 'party'
                      ? 'Open Party Room'
                      : style === 'pvp'
                        ? 'Create 1v1 Duel'
                        : 'Start Pop Press'}
                </BubbleCta>
              </div>
            )}
          </WizardFrame>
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
