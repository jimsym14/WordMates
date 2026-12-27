'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Calendar, LayoutGrid, Swords } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { socialPost } from '@/lib/social-client';
import type { BotLevel, PlayStyle } from '@/lib/play/modes';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import { cn } from '@/lib/utils';

import type { PickedFriend } from './friend-picker';
import { howToSteps } from './how-to';
import { ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleChoice, BubbleCta, WizardFrame, type WizardChip } from './setup-wizard';

type ConnectionsStep = 'style' | 'config';

export function ConnectionsModal({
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

  const [step, setStep] = useState<ConnectionsStep>('style');
  const [dir, setDir] = useState(1);
  const [style, setStyle] = useState<PlayStyle>('bot');
  const [bot, setBot] = useState<BotLevel>('steady');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep(invitee ? 'config' : 'style');
    setStyle(invitee ? 'pvp' : 'bot');
    setDir(1);
    setErr(null);
    setInfo(false);
    setBusy(false);
  }, [open, invitee]);

  const go = (next: ConnectionsStep, d: number) => {
    setErr(null);
    setDir(d);
    setStep(next);
  };

  const launch = async () => {
    if (!userId || busy) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const { id } = await socialPost<{ id: string }>('/api/play', {
        game: 'connections',
        style,
        bot: style === 'bot' ? bot : undefined,
        invitee: style === 'pvp' ? invitee?.uid : undefined,
      });
      onClose();
      router.push(`/play/${id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t launch Headlines');
    } finally {
      setBusy(false);
    }
  };

  const chips: WizardChip[] =
    step === 'config'
      ? [{ label: style === 'pvp' ? '1v1 Duel' : 'Vs Bot', accent: 'cobalt', onClick: () => go('style', -1) }]
      : [];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,46rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
        <ModeHeader
          accent="cobalt"
          icon={<LayoutGrid className="h-6 w-6" />}
          title="Headlines"
          blurb={pickQuip('connections', seed)}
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
            accent="cobalt"
            chips={chips}
            onBack={step === 'config' && !invitee ? () => go('style', -1) : undefined}
            title={step === 'style' ? 'Pick an edition' : style === 'pvp' ? 'Challenge a friend' : 'Pick your rival'}
            subtitle={
              step === 'style'
                ? '40 handcrafted 4×4 puzzles with clever red herrings.'
                : 'Same 16 tiles. Fewer mistakes and faster clears win ties.'
            }
          >
            {step === 'style' ? (
              <div className="space-y-2.5 pt-0.5">
                <BubbleChoice
                  icon={<Calendar className="h-5 w-5" />}
                  title="Daily & Archive (40)"
                  badge="Share grid"
                  description="Today’s edition with streaks, emoji grid & 40-puzzle archive."
                  accent="cobalt"
                  onClick={() => {
                    onClose();
                    router.push('/headlines');
                  }}
                />
                <BubbleChoice
                  icon={<Bot className="h-5 w-5" />}
                  title="Vs Bot"
                  description="Race Easy, Steady, or Sharp on a fresh random edition."
                  accent="sun"
                  onClick={() => {
                    setStyle('bot');
                    go('config', 1);
                  }}
                />
                <BubbleChoice
                  icon={<Swords className="h-5 w-5" />}
                  title="1v1 Friend Duel"
                  description="Share a link and untangle the exact same board head-to-head."
                  accent="pink"
                  onClick={() => {
                    setStyle('pvp');
                    go('config', 1);
                  }}
                />
              </div>
            ) : (
              <div className="space-y-4 pt-0.5">
                {style === 'bot' && (
                  <div>
                    <p className="text-xs font-extrabold text-ink-soft">Bot level</p>
                    <div className="mt-1.5 flex gap-1.5">
                      {(['easy', 'steady', 'sharp'] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => {
                            playSound('click_pallo');
                            setBot(lvl);
                          }}
                          className={cn(
                            'h-10 flex-1 rounded-xl border-2 border-ink text-xs font-black capitalize',
                            bot === lvl ? 'bg-sun text-on-sun' : 'bg-card',
                          )}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {err && <p className="text-center text-xs font-bold text-tomato">{err}</p>}

                <BubbleCta accent="cobalt" disabled={busy || !userId} onClick={() => void launch()}>
                  {busy ? 'Printing…' : style === 'pvp' ? 'Create 1v1 Duel' : 'Start Headlines'}
                </BubbleCta>
              </div>
            )}
          </WizardFrame>
        </PrintScroll>

        {info && (
          <div className="fixed inset-0 z-50">
            <ModeInfoPanel open onClose={() => setInfo(false)} accent="cobalt" title="Headlines" steps={howToSteps('connections')} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
