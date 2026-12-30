'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Compass, Lock, Radio, Smartphone, Users } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { setCachedPlayView } from '@/lib/play/client-cache';
import type { PlayView } from '@/lib/play/server';
import { socialPost } from '@/lib/social-client';
import {
  WAVELENGTH_CATEGORIES,
  WAVELENGTH_MAX_PLAYERS,
  WAVELENGTH_MIN_PLAYERS,
  WAVELENGTH_ROUNDS,
  type WavelengthCategory,
  type WavelengthRoundCount,
} from '@/lib/play/wavelength';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import { cn, NO_AUTOFILL } from '@/lib/utils';

import { howToSteps } from './how-to';
import { ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleChoice, BubbleCta, WizardFrame, type WizardChip } from './setup-wizard';

type WLStep = 'style' | 'config';

export function WavelengthModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { userId } = useFirebase();
  const { playSound } = useSound();
  const seed = useQuipSeed(open);

  const [step, setStep] = useState<WLStep>('style');
  const [dir, setDir] = useState(1);
  const [category, setCategory] = useState<WavelengthCategory>('All mixed');
  const [totalRounds, setTotalRounds] = useState<WavelengthRoundCount>(6);
  const [maxPlayers, setMaxPlayers] = useState<number>(8);
  const [isPublic, setIsPublic] = useState(true);
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep('style');
    setDir(1);
    setErr(null);
    setInfo(false);
    setBusy(false);
    setPasscode('');
    setIsPublic(true);
  }, [open]);

  const go = (next: WLStep, d: number) => {
    setErr(null);
    setDir(d);
    setStep(next);
  };

  const launch = async () => {
    if (!userId || busy) return;
    if (!isPublic && passcode.trim().length < 2) {
      setErr('Add a quick passcode (2+ chars) or switch to Public.');
      return;
    }
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const res = await socialPost<{ id: string; view?: PlayView }>('/api/play', {
        game: 'wavelength',
        style: 'party',
        passcode: !isPublic ? passcode.trim() : undefined,
        wavelengthConfig: {
          category,
          totalRounds,
          maxPlayers,
          visibility: !isPublic ? 'private' : 'public',
        },
      });
      if (userId && res.view) setCachedPlayView(userId, res.id, res.view);
      onClose();
      router.push(`/play/${res.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t open Dial In');
    } finally {
      setBusy(false);
    }
  };

  const chips: WizardChip[] =
    step === 'config' ? [{ label: 'Online Party', accent: 'sun', onClick: () => go('style', -1) }] : [];

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) return;
        if (info) {
          setInfo(false);
          return;
        }
        onClose();
      }}
    >
      <DialogContent
        topLayerOpen={info}
        onCloseTopLayer={() => setInfo(false)}
        className="flex max-h-[min(92dvh,48rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink"
      >
        <ModeHeader
          accent="sun"
          icon={<Radio className="h-6 w-6" />}
          title="Dial In"
          blurb={pickQuip('wavelength', seed)}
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
            accent="sun"
            chips={chips}
            onBack={step === 'config' ? () => go('style', -1) : undefined}
            title={step === 'style' ? 'Pick your table' : 'Tune the room'}
            subtitle={
              step === 'style'
                ? '120 spectrum cards for mind-reading laughs.'
                : 'Rotate Psychic duties every round with live pin reveals.'
            }
          >
            {step === 'style' ? (
              <div className="space-y-2.5 pt-0.5">
                <BubbleChoice
                  icon={<Smartphone className="h-5 w-5" />}
                  title="Pass & Play"
                  badge="Living room"
                  description="Teams + Left/Right steals or Co-op streak on one phone."
                  accent="sun"
                  onClick={() => {
                    onClose();
                    router.push('/dial-in');
                  }}
                />
                <BubbleChoice
                  icon={<Users className="h-5 w-5" />}
                  title="Host Online Party Room"
                  badge="2–10 players"
                  description="Private Psychic wedge, drag dials together & dramatic reveal."
                  accent="cobalt"
                  onClick={() => go('config', 1)}
                />
                <BubbleChoice
                  icon={<Compass className="h-5 w-5" />}
                  title="Join Party Room"
                  description="Browse live open Dial In rooms in Lobbies."
                  accent="pink"
                  onClick={() => {
                    onClose();
                    router.push('/lobbies?section=wavelength');
                  }}
                />
              </div>
            ) : (
              <div className="space-y-4 pt-0.5">
                <div>
                  <p className="text-xs font-extrabold text-ink-soft">Spectrum deck</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {WAVELENGTH_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setCategory(cat);
                        }}
                        className={cn('btn-bubble h-8 rounded-full px-3 text-xs font-extrabold', category === cat ? 'bg-sun text-on-sun' : 'bg-card')}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-extrabold text-ink-soft">Rounds</p>
                  <div className="mt-1 flex gap-1.5">
                    {WAVELENGTH_ROUNDS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setTotalRounds(r);
                        }}
                        className={cn('h-9 flex-1 rounded-lg border-2 border-ink text-xs font-black', totalRounds === r ? 'bg-ink text-on-ink' : 'bg-card')}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border-2 border-ink/20 bg-paper-sunk/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-ink-soft">Max seats</span>
                    <div className="flex gap-1">
                      {[4, 6, 8, 10].map((cap) => (
                        <button
                          key={cap}
                          type="button"
                          onClick={() => {
                            playSound('click_pallo');
                            setMaxPlayers(Math.max(WAVELENGTH_MIN_PLAYERS, Math.min(WAVELENGTH_MAX_PLAYERS, cap)));
                          }}
                          className={cn('h-7 w-9 rounded-md border-[1.5px] border-ink text-xs font-black', maxPlayers === cap ? 'bg-kelly text-on-kelly' : 'bg-card')}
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

                {err && <p className="text-center text-xs font-bold text-tomato">{err}</p>}

                <BubbleCta accent="sun" disabled={busy || !userId} onClick={() => void launch()}>
                  {busy ? 'Opening…' : 'Open Dial In Room'}
                </BubbleCta>
              </div>
            )}
          </WizardFrame>
        </PrintScroll>

        <ModeInfoPanel open={info} onClose={() => setInfo(false)} accent="sun" title="Dial In" steps={howToSteps('wavelength')} />
      </DialogContent>
    </Dialog>
  );
}
