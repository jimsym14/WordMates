'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Calendar, Globe2, Swords, User } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { socialPost } from '@/lib/social-client';
import { OUTLINE_REGIONS, type OutlineRegionFilter } from '@/lib/play/outline';
import type { BotLevel, PlayStyle } from '@/lib/play/modes';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import { cn } from '@/lib/utils';

import type { PickedFriend } from './friend-picker';
import { howToSteps } from './how-to';
import { ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleChoice, BubbleCta, WizardFrame, type WizardChip } from './setup-wizard';

type OutlineStep = 'style' | 'config';

export function OutlineModal({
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

  const [step, setStep] = useState<OutlineStep>('style');
  const [dir, setDir] = useState(1);
  const [style, setStyle] = useState<PlayStyle>('solo');
  const [region, setRegion] = useState<OutlineRegionFilter>('World');
  const [count, setCount] = useState<3 | 5 | 8>(5);
  const [bot, setBot] = useState<BotLevel>('steady');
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
  }, [open, invitee]);

  const go = (next: OutlineStep, d: number) => {
    setErr(null);
    setDir(d);
    setStep(next);
  };

  const launchPlay = async () => {
    if (!userId || busy) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const { id } = await socialPost<{ id: string }>('/api/play', {
        game: 'outline',
        style,
        bot: style === 'bot' ? bot : undefined,
        invitee: style === 'pvp' ? invitee?.uid : undefined,
        outline: { region, count },
      });
      onClose();
      router.push(`/play/${id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t start Borderline');
    } finally {
      setBusy(false);
    }
  };

  const chips: WizardChip[] =
    step === 'config'
      ? [{ label: style === 'pvp' ? '1v1 Duel' : style === 'bot' ? 'Vs Bot' : 'Expedition', accent: 'kelly', onClick: () => go('style', -1) }]
      : [];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,46rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
        <ModeHeader
          accent="kelly"
          icon={<Globe2 className="h-6 w-6" />}
          title="Borderline"
          blurb={pickQuip('outline', seed)}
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
            onBack={step === 'config' && !invitee ? () => go('style', -1) : undefined}
            title={step === 'style' ? 'Pick your map' : 'Region & length'}
            subtitle={
              step === 'style'
                ? '120 real Natural Earth country outlines with compass radar.'
                : 'Follow distance & bearing clues to nail each border.'
            }
          >
            {step === 'style' ? (
              <div className="space-y-2.5 pt-0.5">
                <BubbleChoice
                  icon={<Calendar className="h-5 w-5" />}
                  title="Daily & Endless Atlas"
                  badge="Shareable"
                  description="Solve today’s outline with a shareable compass grid or play endlessly."
                  accent="kelly"
                  onClick={() => {
                    onClose();
                    router.push('/borderline');
                  }}
                />
                <BubbleChoice
                  icon={<User className="h-5 w-5" />}
                  title="Solo Expedition"
                  badge="5 outlines"
                  description="Scored multi-country run with silhouette recap."
                  accent="cobalt"
                  onClick={() => {
                    setStyle('solo');
                    go('config', 1);
                  }}
                />
                <BubbleChoice
                  icon={<Bot className="h-5 w-5" />}
                  title="Vs Bot"
                  description="Race Easy, Steady, or Sharp on the same outlines."
                  accent="sun"
                  onClick={() => {
                    setStyle('bot');
                    go('config', 1);
                  }}
                />
                <BubbleChoice
                  icon={<Swords className="h-5 w-5" />}
                  title="1v1 Friend Duel"
                  description="Share a link and race the exact same country outlines."
                  accent="pink"
                  onClick={() => {
                    setStyle('pvp');
                    go('config', 1);
                  }}
                />
              </div>
            ) : (
              <div className="space-y-4 pt-0.5">
                <div>
                  <p className="text-xs font-extrabold text-ink-soft">Region</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {OUTLINE_REGIONS.map((reg) => (
                      <button
                        key={reg}
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setRegion(reg);
                        }}
                        className={cn(
                          'btn-bubble h-8 rounded-full px-3 text-xs font-extrabold',
                          region === reg ? 'bg-kelly text-on-kelly' : 'bg-card text-ink'
                        )}
                      >
                        {reg}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-extrabold text-ink-soft">Outlines per run</p>
                  <div className="mt-1 flex gap-1.5">
                    {([3, 5, 8] as const).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setCount(n);
                        }}
                        className={cn(
                          'h-9 flex-1 rounded-lg border-2 border-ink text-xs font-black',
                          count === n ? 'bg-kelly text-on-kelly' : 'bg-card'
                        )}
                      >
                        {n}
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
                            bot === lvl ? 'bg-sun text-on-sun' : 'bg-card'
                          )}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {err && <p className="text-center text-xs font-bold text-tomato">{err}</p>}

                <BubbleCta accent="kelly" disabled={busy || !userId} onClick={() => void launchPlay()}>
                  {busy ? 'Mapping…' : style === 'pvp' ? 'Create Outline Duel' : 'Start Expedition'}
                </BubbleCta>
              </div>
            )}
          </WizardFrame>
        </PrintScroll>

        {info && (
          <div className="fixed inset-0 z-50">
            <ModeInfoPanel open onClose={() => setInfo(false)} accent="kelly" title="Borderline" steps={howToSteps('outline')} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
