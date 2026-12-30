'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Ban, Compass, Globe, Lock, Play, Smartphone, Users } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { setCachedPlayView } from '@/lib/play/client-cache';
import type { PlayView } from '@/lib/play/server';
import { socialPost } from '@/lib/social-client';
import { TABOO_CATEGORIES, type TabooCategory, type TabooFormat } from '@/lib/play/taboo';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import { cn } from '@/lib/utils';

import { ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleChoice, BubbleCta, WizardFrame, type WizardChip } from './setup-wizard';
import { howToSteps } from './how-to';

type TabooStep = 'entry' | 'format' | 'deck' | 'privacy';

/** Setup wizard for Redacted (Taboo): Pass & Play living-room mode or Online rooms. */
export function TabooModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { userId } = useFirebase();
  const { playSound } = useSound();
  const seed = useQuipSeed(open);

  const [step, setStep] = useState<TabooStep>('entry');
  const [dir, setDir] = useState(1);

  const [format, setFormat] = useState<TabooFormat>('teams');
  const [category, setCategory] = useState<TabooCategory>('All mixed');
  const [turnSeconds, setTurnSeconds] = useState(60);
  const [roundsPerTeam, setRoundsPerTeam] = useState(2);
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

  const go = (next: TabooStep, d: number) => {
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
        game: 'taboo',
        style: 'party',
        tabooConfig: {
          format,
          category,
          turnSeconds,
          roundsPerTeam,
          skipLimit: 3,
          maxPlayers: 8,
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

  const stepIndex = step === 'entry' ? 0 : step === 'format' ? 1 : step === 'deck' ? 2 : 3;
  const chips: WizardChip[] = [];
  if (step === 'deck' || step === 'privacy') {
    chips.push({ label: format === 'teams' ? 'Team Battle' : 'Co-op Blitz', accent: 'sun', onClick: () => go('format', -1) });
  }
  if (step === 'privacy') {
    chips.push({ label: `${category} · ${turnSeconds}s`, accent: 'cobalt', onClick: () => go('deck', -1) });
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
          accent="sun"
          icon={<Ban className="h-6 w-6" />}
          title="Redacted"
          blurb={pickQuip('taboo', seed)}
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
            accent="sun"
            chips={chips}
            onBack={
              step === 'entry'
                ? undefined
                : () => {
                    if (step === 'format') go('entry', -1);
                    else if (step === 'deck') go('format', -1);
                    else go('deck', -1);
                  }
            }
            title={
              step === 'entry'
                ? 'How are you playing?'
                : step === 'format'
                  ? 'Pick a format'
                  : step === 'deck'
                    ? 'Deck & turn clock'
                    : 'Who can join?'
            }
            subtitle={
              step === 'entry'
                ? 'Pass one phone around the room or host a live online match.'
                : step === 'format'
                  ? 'Two teams with a Buzz button, or everyone guessing together.'
                  : step === 'deck'
                    ? '180 modern cards across 6 decks.'
                    : 'Open to Lobbies or locked with a passcode.'
            }
          >
            {step === 'entry' && (
              <div className="space-y-2.5 pt-0.5">
                <BubbleChoice
                  icon={<Smartphone className="h-5 w-5" />}
                  title="Party Pass & Play"
                  badge="1 phone"
                  description="Loud living-room buzzer, 2–4 teams, tap to flip disputes."
                  accent="sun"
                  onClick={() => {
                    onClose();
                    router.push('/play/taboo-party');
                  }}
                />
                <BubbleChoice
                  icon={<Users className="h-5 w-5" />}
                  title="Host Online Table"
                  badge="2–10 players"
                  description="Auto-checked clues, live guess feed, and opposing buzzer."
                  accent="cobalt"
                  onClick={() => go('format', 1)}
                />
                <BubbleChoice
                  icon={<Compass className="h-5 w-5" />}
                  title="Join Open Table"
                  description="Browse live Redacted rooms waiting in Lobbies."
                  accent="kelly"
                  onClick={() => {
                    onClose();
                    router.push('/lobbies?section=taboo');
                  }}
                />
              </div>
            )}

            {step === 'format' && (
              <div className="space-y-2.5 pt-0.5">
                <BubbleChoice
                  icon={<Users className="h-5 w-5" />}
                  title="Team Battle"
                  badge="4–10 players"
                  description="Cobalt vs Pink with opposing team Buzz button."
                  accent="cobalt"
                  onClick={() => {
                    setFormat('teams');
                    go('deck', 1);
                  }}
                />
                <BubbleChoice
                  icon={<Play className="h-5 w-5" />}
                  title="Co-op Blitz"
                  badge="2–10 players"
                  description="Everyone on one team racing for the highest score."
                  accent="kelly"
                  onClick={() => {
                    setFormat('coop');
                    go('deck', 1);
                  }}
                />
              </div>
            )}

            {step === 'deck' && (
              <div className="space-y-4 pt-0.5">
                <div className="flex flex-wrap gap-1.5">
                  {TABOO_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        playSound('click_pallo');
                        setCategory(cat);
                      }}
                      className={cn(
                        'btn-bubble h-9 rounded-full px-3 text-xs font-extrabold',
                        category === cat ? 'bg-sun text-on-sun' : 'bg-card text-ink hover:bg-paper-raised'
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs font-extrabold text-ink-soft">Turn clock</p>
                    <div className="mt-1 flex gap-1">
                      {[45, 60, 90].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            playSound('click_pallo');
                            setTurnSeconds(s);
                          }}
                          className={cn(
                            'h-9 flex-1 rounded-lg border-2 border-ink text-xs font-black',
                            turnSeconds === s ? 'bg-ink text-paper' : 'bg-card'
                          )}
                        >
                          {s}s
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-ink-soft">Rounds</p>
                    <div className="mt-1 flex gap-1">
                      {[2, 3, 4].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            playSound('click_pallo');
                            setRoundsPerTeam(r);
                          }}
                          className={cn(
                            'h-9 flex-1 rounded-lg border-2 border-ink text-xs font-black',
                            roundsPerTeam === r ? 'bg-ink text-paper' : 'bg-card'
                          )}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <BubbleCta accent="sun" icon={<ArrowRight className="h-4 w-4" />} onClick={() => go('privacy', 1)}>
                  Next: Privacy
                </BubbleCta>
              </div>
            )}

            {step === 'privacy' && (
              <div className="space-y-3 pt-0.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setVisibility('public');
                    }}
                    className={cn(
                      'flex h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-ink text-xs font-black',
                      visibility === 'public' ? 'bg-sun text-on-sun shadow-print-sm' : 'bg-card'
                    )}
                  >
                    <Globe className="h-4 w-4" /> Public lobby
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setVisibility('private');
                    }}
                    className={cn(
                      'flex h-11 items-center justify-center gap-1.5 rounded-xl border-2 border-ink text-xs font-black',
                      visibility === 'private' ? 'bg-sun text-on-sun shadow-print-sm' : 'bg-card'
                    )}
                  >
                    <Lock className="h-4 w-4" /> Passcode
                  </button>
                </div>

                {visibility === 'private' && (
                  <input
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value.slice(0, 20))}
                    placeholder="Pick a short passcode…"
                    className="h-11 w-full rounded-xl border-2 border-ink bg-card px-3 font-display text-base font-bold tracking-wider"
                    autoComplete="off"
                  />
                )}

                {err && <p className="text-center text-xs font-bold text-tomato">{err}</p>}

                <BubbleCta
                  accent="sun"
                  disabled={!ready || busy}
                  onClick={() => void createTable()}
                >
                  {busy ? 'Opening table…' : 'Open Redacted table'}
                </BubbleCta>
              </div>
            )}
          </WizardFrame>
        </PrintScroll>

        <ModeInfoPanel open={info} onClose={() => setInfo(false)} accent="sun" title="Redacted" steps={howToSteps('taboo')} />
      </DialogContent>
    </Dialog>
  );
}
