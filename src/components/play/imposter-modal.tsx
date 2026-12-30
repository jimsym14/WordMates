'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Compass, Drama, Globe, Lock, Play, Users } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { setCachedPlayView } from '@/lib/play/client-cache';
import type { PlayView } from '@/lib/play/server';
import { socialPost } from '@/lib/social-client';
import { IMPOSTER_CATEGORIES, type ImposterCategory } from '@/lib/play/imposter';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import { cn } from '@/lib/utils';

import { ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleChoice, BubbleCta, BubblePillGroup, WizardFrame, type WizardChip } from './setup-wizard';
import { howToSteps } from './how-to';

type ImposterStep = 'entry' | 'deck' | 'rules' | 'privacy';

/** Animated bubbly step-by-step setup popup for hosting or browsing Imposter tables. */
export function ImposterModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { userId } = useFirebase();
  const { playSound } = useSound();
  const seed = useQuipSeed(open);

  const [step, setStep] = useState<ImposterStep>('entry');
  const [dir, setDir] = useState(1);

  const [category, setCategory] = useState<ImposterCategory>('All mixed');
  const [clueRounds, setClueRounds] = useState(2);
  const [imposterCount, setImposterCount] = useState(1);
  const [imposterHint, setImposterHint] = useState(true);
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep('entry');
    setDir(1);
    setErr(null);
    setInfo(false);
    setPasscode('');
    setBusy(false);
  }, [open]);

  const go = (next: ImposterStep, d: number) => {
    setErr(null);
    setDir(d);
    setStep(next);
  };

  const ready = Boolean(userId) && (visibility === 'public' || passcode.trim().length >= 2);

  const createTable = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const res = await socialPost<{ id: string; view?: PlayView }>('/api/play', {
        game: 'imposter',
        style: 'party',
        imposterConfig: {
          category,
          clueRounds,
          imposterCount,
          imposterHint,
          maxPlayers,
          visibility,
        },
        passcode: visibility === 'private' ? passcode.trim() : undefined,
      });
      if (userId && res.view) setCachedPlayView(userId, res.id, res.view);
      onClose();
      router.push(`/play/${res.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t open the table');
    } finally {
      setBusy(false);
    }
  };

  const stepIndex = step === 'entry' ? 0 : step === 'deck' ? 1 : step === 'rules' ? 2 : 3;
  const chips: WizardChip[] = [];
  if (step === 'rules' || step === 'privacy') {
    chips.push({ label: category, accent: 'tomato', onClick: () => go('deck', -1) });
  }
  if (step === 'privacy') {
    chips.push({ label: `${maxPlayers} seats · ${clueRounds} lap${clueRounds === 1 ? '' : 's'}`, accent: 'sun', onClick: () => go('rules', -1) });
  }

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
        className="flex max-h-[min(92dvh,46rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink"
      >
        <ModeHeader
          accent="tomato"
          icon={<Drama className="h-6 w-6" />}
          title="Imposter"
          blurb={pickQuip('imposter', seed)}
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
            stepIndex={stepIndex}
            totalSteps={4}
            accent="tomato"
            chips={chips}
            onBack={
              step === 'entry'
                ? undefined
                : () => {
                    if (step === 'deck') go('entry', -1);
                    else if (step === 'rules') go('deck', -1);
                    else go('rules', -1);
                  }
            }
            title={
              step === 'entry'
                ? 'Host or browse?'
                : step === 'deck'
                  ? 'Pick a word deck'
                  : step === 'rules'
                    ? 'Table rules'
                    : 'Who can sit down?'
            }
            subtitle={
              step === 'entry'
                ? 'Jump into a live room or set up your own party table.'
                : step === 'deck'
                  ? 'Every innocent gets a word from this deck.'
                  : step === 'rules'
                    ? 'Tune laps, seats, and imposter hints.'
                    : 'Open to the lobby or locked with a passcode.'
            }
          >
            {step === 'entry' && (
              <div className="space-y-2.5 pt-0.5">
                <BubbleChoice
                  icon={<Drama className="h-5 w-5" />}
                  title="Host a table"
                  badge="3–10 players"
                  description="Pick the deck, rules, and privacy step by step."
                  accent="tomato"
                  onClick={() => go('deck', 1)}
                />
                <BubbleChoice
                  icon={<Compass className="h-5 w-5" />}
                  title="Join an open table"
                  description="Browse live Imposter rooms waiting in Lobbies."
                  accent="sun"
                  onClick={() => {
                    onClose();
                    router.push('/lobbies?section=imposter');
                  }}
                />
              </div>
            )}

            {step === 'deck' && (
              <div className="space-y-4 pt-0.5">
                <div className="flex flex-wrap gap-2">
                  {IMPOSTER_CATEGORIES.map((cat) => {
                    const on = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setCategory(cat);
                        }}
                        className={cn(
                          'btn-bubble h-9 rounded-full px-3.5 text-xs font-extrabold',
                          on ? 'bg-tomato text-on-tomato' : 'bg-card text-ink hover:bg-paper-raised'
                        )}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
                <BubbleCta accent="tomato" icon={<ArrowRight className="h-4 w-4" />} onClick={() => go('rules', 1)}>
                  Next: Table rules
                </BubbleCta>
              </div>
            )}

            {step === 'rules' && (
              <div className="space-y-3.5 pt-0.5">
                <BubblePillGroup
                  label="Clue laps"
                  accent="tomato"
                  value={clueRounds}
                  onChange={setClueRounds}
                  options={[
                    { value: 1, label: '1 lap' },
                    { value: 2, label: '2 laps' },
                    { value: 3, label: '3 laps' },
                  ]}
                />
                <BubblePillGroup
                  label="Max seats"
                  icon={<Users className="h-4 w-4" />}
                  accent="tomato"
                  value={maxPlayers}
                  onChange={setMaxPlayers}
                  options={[
                    { value: 5, label: '5' },
                    { value: 8, label: '8' },
                    { value: 10, label: '10' },
                  ]}
                />
                <BubblePillGroup
                  label="Imposters"
                  accent="tomato"
                  value={imposterCount}
                  onChange={setImposterCount}
                  options={[
                    { value: 1, label: '1' },
                    { value: 2, label: '2 (6+)' },
                  ]}
                />
                <BubblePillGroup
                  label="Imposter sees"
                  accent="tomato"
                  value={imposterHint ? 'cat' : 'none'}
                  onChange={(v) => setImposterHint(v === 'cat')}
                  options={[
                    { value: 'cat', label: 'Category' },
                    { value: 'none', label: 'Nothing' },
                  ]}
                />
                <BubbleCta accent="tomato" icon={<ArrowRight className="h-4 w-4" />} onClick={() => go('privacy', 1)}>
                  Next: Privacy
                </BubbleCta>
              </div>
            )}

            {step === 'privacy' && (
              <div className="space-y-3.5 pt-0.5">
                <BubbleChoice
                  icon={<Globe className="h-5 w-5" />}
                  title="Open table"
                  description="Listed in Lobbies, plus a shareable code."
                  accent="kelly"
                  selected={visibility === 'public'}
                  trailing="check"
                  compact
                  onClick={() => setVisibility('public')}
                />
                <BubbleChoice
                  icon={<Lock className="h-5 w-5" />}
                  title="Private passcode"
                  description="Only friends with your passcode can join."
                  accent="sun"
                  selected={visibility === 'private'}
                  trailing="check"
                  compact
                  onClick={() => setVisibility('private')}
                />
                {visibility === 'private' && (
                  <input
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value.slice(0, 20))}
                    placeholder="Pick a quick passcode"
                    autoFocus
                    className="h-12 w-full rounded-2xl border-2 border-ink bg-card px-3.5 font-display text-base font-bold text-ink shadow-print-sm"
                    autoComplete="off"
                  />
                )}
                <BubbleCta
                  accent="tomato"
                  loading={busy}
                  disabled={!ready}
                  icon={<Play className="h-4 w-4 fill-current" />}
                  onClick={() => void createTable()}
                >
                  {!userId ? 'Connecting…' : busy ? 'Setting the table…' : 'Open table'}
                </BubbleCta>
              </div>
            )}

            {err && <p className="rounded-xl border-2 border-tomato bg-tomato/15 px-3 py-2 text-sm font-bold text-tomato">{err}</p>}
          </WizardFrame>
        </PrintScroll>

        <ModeInfoPanel open={info} onClose={() => setInfo(false)} accent="tomato" title="Imposter" steps={howToSteps('imposter')} />
      </DialogContent>
    </Dialog>
  );
}
