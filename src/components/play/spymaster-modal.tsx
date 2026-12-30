'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Compass, KeyRound, Lock, Smartphone, Users } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { setCachedPlayView } from '@/lib/play/client-cache';
import type { PlayView } from '@/lib/play/server';
import { socialPost } from '@/lib/social-client';
import {
  SPY_CATEGORIES,
  SPY_MAX_PLAYERS,
  SPY_MIN_PLAYERS_COOP,
  SPY_MIN_PLAYERS_TEAMS,
  type SpyCategory,
  type SpyFormat,
} from '@/lib/play/spymaster';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import { cn, NO_AUTOFILL } from '@/lib/utils';

import { howToSteps } from './how-to';
import { ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleChoice, BubbleCta, WizardFrame, type WizardChip } from './setup-wizard';

type SpyStep = 'style' | 'config';

export function SpymasterModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { userId } = useFirebase();
  const { playSound } = useSound();
  const seed = useQuipSeed(open);

  const [step, setStep] = useState<SpyStep>('style');
  const [dir, setDir] = useState(1);
  const [format, setFormat] = useState<SpyFormat>('teams');
  const [category, setCategory] = useState<SpyCategory>('All mixed');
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

  const go = (next: SpyStep, d: number) => {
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
        game: 'spymaster',
        style: 'party',
        passcode: !isPublic ? passcode.trim() : undefined,
        spymasterConfig: {
          format,
          category,
          maxPlayers,
          visibility: !isPublic ? 'private' : 'public',
        },
      });
      if (userId && res.view) setCachedPlayView(userId, res.id, res.view);
      onClose();
      router.push(`/play/${res.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t open Press Desk');
    } finally {
      setBusy(false);
    }
  };

  const chips: WizardChip[] =
    step === 'config' ? [{ label: 'Online Party', accent: 'kelly', onClick: () => go('style', -1) }] : [];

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
          accent="kelly"
          icon={<KeyRound className="h-6 w-6" />}
          title="Press Desk"
          blurb={pickQuip('spymaster', seed)}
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
            accent="kelly"
            chips={chips}
            onBack={step === 'config' ? () => go('style', -1) : undefined}
            title={step === 'style' ? 'Pick your newsroom' : 'Set up the desk'}
            subtitle={
              step === 'style'
                ? '400 crisp leads across 4 themed decks.'
                : 'Server-verified keycards keep every match spoiler-free.'
            }
          >
            {step === 'style' ? (
              <div className="space-y-2.5 pt-0.5">
                <BubbleChoice
                  icon={<Smartphone className="h-5 w-5" />}
                  title="Pass & Play"
                  badge="Living room"
                  description="Shared 5×5 board with privacy-curtained Chiefs Keycard peek."
                  accent="kelly"
                  onClick={() => {
                    onClose();
                    router.push('/press-desk');
                  }}
                />
                <BubbleChoice
                  icon={<Users className="h-5 w-5" />}
                  title="Host Online Room"
                  badge="2–10 players"
                  description="Cobalt vs Pink teams or Co-op with live pings & anti-spoiler clues."
                  accent="cobalt"
                  onClick={() => go('config', 1)}
                />
                <BubbleChoice
                  icon={<Compass className="h-5 w-5" />}
                  title="Join Open Rooms"
                  description="Browse live Press Desk rooms in Lobbies."
                  accent="pink"
                  onClick={() => {
                    onClose();
                    router.push('/lobbies?section=spymaster');
                  }}
                />
              </div>
            ) : (
              <div className="space-y-4 pt-0.5">
                <div>
                  <p className="text-xs font-extrabold text-ink-soft">Format</p>
                  <div className="mt-1 grid grid-cols-2 gap-1.5">
                    {(['teams', 'coop'] as SpyFormat[]).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setFormat(fmt);
                        }}
                        className={cn(
                          'h-9 rounded-lg border-2 border-ink text-xs font-black',
                          format === fmt ? 'bg-kelly text-on-kelly' : 'bg-card',
                        )}
                      >
                        {fmt === 'teams' ? 'Teams (4–10)' : 'Co-op (2–10)'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-extrabold text-ink-soft">Word deck</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {SPY_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setCategory(cat);
                        }}
                        className={cn('btn-bubble h-8 rounded-full px-3 text-xs font-extrabold', category === cat ? 'bg-ink text-on-ink' : 'bg-card')}
                      >
                        {cat}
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
                            const min = format === 'coop' ? SPY_MIN_PLAYERS_COOP : SPY_MIN_PLAYERS_TEAMS;
                            setMaxPlayers(Math.max(min, Math.min(SPY_MAX_PLAYERS, cap)));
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

                <BubbleCta accent="kelly" disabled={busy || !userId} onClick={() => void launch()}>
                  {busy ? 'Opening…' : 'Open Press Desk Room'}
                </BubbleCta>
              </div>
            )}
          </WizardFrame>
        </PrintScroll>

        <ModeInfoPanel open={info} onClose={() => setInfo(false)} accent="kelly" title="Press Desk" steps={howToSteps('spymaster')} />
      </DialogContent>
    </Dialog>
  );
}
