'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Compass, Flame, Lock, User, Users } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { setCachedPlayView } from '@/lib/play/client-cache';
import type { PlayView } from '@/lib/play/server';
import { socialPost } from '@/lib/social-client';
import {
  BOMB_MAX_PLAYERS,
  BOMB_MIN_PARTY,
  BOMB_PACES,
  type BombPace,
} from '@/lib/play/bomb';
import type { BotLevel, PlayStyle } from '@/lib/play/modes';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import { cn, NO_AUTOFILL } from '@/lib/utils';

import { howToSteps } from './how-to';
import { ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleChoice, BubbleCta, WizardFrame, type WizardChip } from './setup-wizard';

type BombStep = 'style' | 'config';

export function BombModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { userId } = useFirebase();
  const { playSound } = useSound();
  const seed = useQuipSeed(open);

  const [step, setStep] = useState<BombStep>('style');
  const [dir, setDir] = useState(1);
  const [style, setStyle] = useState<PlayStyle>('party');
  const [pace, setPace] = useState<BombPace>('standard');
  const [startingHearts, setStartingHearts] = useState<2 | 3>(3);
  const [maxPlayers, setMaxPlayers] = useState<number>(BOMB_MAX_PLAYERS);
  const [bot, setBot] = useState<BotLevel>('steady');
  const [isPublic, setIsPublic] = useState(true);
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep('style');
    setStyle('party');
    setDir(1);
    setErr(null);
    setInfo(false);
    setBusy(false);
    setPasscode('');
    setIsPublic(true);
  }, [open]);

  const go = (next: BombStep, d: number) => {
    setErr(null);
    setDir(d);
    setStep(next);
  };

  const launch = async () => {
    if (!userId || busy) return;
    if (style === 'party' && !isPublic && passcode.trim().length < 2) {
      setErr('Add a quick passcode (2+ chars) or switch to Public.');
      return;
    }
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const res = await socialPost<{ id: string; view?: PlayView }>('/api/play', {
        game: 'bomb',
        style,
        bot: style === 'bot' ? bot : undefined,
        passcode: style === 'party' && !isPublic ? passcode.trim() : undefined,
        bombConfig: {
          pace,
          startingHearts,
          maxPlayers: style === 'party' ? maxPlayers : 2,
          visibility: style === 'party' && !isPublic ? 'private' : 'public',
        },
      });
      if (userId && res.view) setCachedPlayView(userId, res.id, res.view);
      onClose();
      router.push(`/play/${res.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t open Hot Type');
    } finally {
      setBusy(false);
    }
  };

  const chips: WizardChip[] =
    step === 'config'
      ? [{ label: style === 'bot' ? 'Vs Bot' : 'Party Room', accent: 'tomato', onClick: () => go('style', -1) }]
      : [];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,48rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
        <ModeHeader
          accent="tomato"
          icon={<Flame className="h-6 w-6" />}
          title="Hot Type"
          blurb={pickQuip('bomb', seed)}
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
            accent="tomato"
            chips={chips}
            onBack={step === 'config' ? () => go('style', -1) : undefined}
            title={step === 'style' ? 'Step into the pressroom' : 'Tune the fuse'}
            subtitle={
              step === 'style'
                ? 'Hot-potato word bomb with an Alphabet Rack heart refill.'
                : 'Every lap around the table trims 450ms off the clock.'
            }
          >
            {step === 'style' ? (
              <div className="space-y-2.5 pt-0.5">
                <BubbleChoice
                  icon={<User className="h-5 w-5" />}
                  title="Solo Survival"
                  badge="Instant"
                  description="3 hearts, escalating slugs, and local bests per pace."
                  accent="tomato"
                  onClick={() => {
                    onClose();
                    router.push('/hot-type');
                  }}
                />
                <BubbleChoice
                  icon={<Bot className="h-5 w-5" />}
                  title="Vs Bot"
                  description="Face off 1v1 against Easy, Steady, or Sharp."
                  accent="sun"
                  onClick={() => {
                    setStyle('bot');
                    go('config', 1);
                  }}
                />
                <BubbleChoice
                  icon={<Users className="h-5 w-5" />}
                  title="Host Party Room"
                  badge="2–8 players"
                  description="Live panic-typing preview, elimination hearts & podium."
                  accent="pink"
                  onClick={() => {
                    setStyle('party');
                    go('config', 1);
                  }}
                />
                <BubbleChoice
                  icon={<Compass className="h-5 w-5" />}
                  title="Join Party Room"
                  description="Browse open Hot Type tables in Lobbies."
                  accent="cobalt"
                  onClick={() => {
                    onClose();
                    router.push('/lobbies?section=bomb');
                  }}
                />
              </div>
            ) : (
              <div className="space-y-4 pt-0.5">
                <div>
                  <p className="text-xs font-extrabold text-ink-soft">Starting fuse</p>
                  <div className="mt-1.5 grid grid-cols-3 gap-2">
                    {(['fast', 'standard', 'chill'] as BombPace[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setPace(p);
                        }}
                        className={cn(
                          'h-11 rounded-xl border-2 border-ink text-xs font-black',
                          pace === p ? 'bg-tomato text-on-tomato' : 'bg-card',
                        )}
                      >
                        {BOMB_PACES[p].label} ({BOMB_PACES[p].seconds}s)
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-extrabold text-ink-soft">Starting hearts</p>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    {([2, 3] as const).map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setStartingHearts(h);
                        }}
                        className={cn(
                          'h-9 rounded-lg border-2 border-ink text-xs font-black',
                          startingHearts === h ? 'bg-ink text-on-ink' : 'bg-card',
                        )}
                      >
                        {h} Hearts
                      </button>
                    ))}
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
                              setMaxPlayers(Math.max(BOMB_MIN_PARTY, Math.min(BOMB_MAX_PLAYERS, cap)));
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
                        className={cn('h-8 rounded-lg border-[1.5px] border-ink text-xs font-extrabold', isPublic ? 'bg-ink text-on-ink' : 'bg-card')}
                      >
                        Public room
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setIsPublic(false);
                        }}
                        className={cn('inline-flex h-8 items-center justify-center gap-1 rounded-lg border-[1.5px] border-ink text-xs font-extrabold', !isPublic ? 'bg-ink text-on-ink' : 'bg-card')}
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

                <BubbleCta accent="tomato" disabled={busy || !userId} onClick={() => void launch()}>
                  {busy ? 'Opening…' : style === 'party' ? 'Open Party Room' : 'Light the fuse'}
                </BubbleCta>
              </div>
            )}
          </WizardFrame>
        </PrintScroll>

        {info && (
          <div className="fixed inset-0 z-50">
            <ModeInfoPanel open onClose={() => setInfo(false)} accent="tomato" title="Hot Type" steps={howToSteps('bomb')} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
