'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Flag, Heart, Swords, User } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { socialPost } from '@/lib/social-client';
import { FLAG_REGIONS, type FlagInputMode, type FlagRegionFilter } from '@/lib/play/geo';
import type { BotLevel, PlayStyle } from '@/lib/play/modes';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import { cn } from '@/lib/utils';

import type { PickedFriend } from './friend-picker';
import { howToSteps } from './how-to';
import { ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleChoice, BubbleCta, WizardFrame, type WizardChip } from './setup-wizard';

type FlagStep = 'style' | 'config';

export function FlagModal({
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

  const [step, setStep] = useState<FlagStep>('style');
  const [dir, setDir] = useState(1);
  const [style, setStyle] = useState<PlayStyle>('solo');
  const [region, setRegion] = useState<FlagRegionFilter>('World');
  const [inputMode, setInputMode] = useState<FlagInputMode>('choices');
  const [count, setCount] = useState<5 | 10 | 15>(10);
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

  const go = (next: FlagStep, d: number) => {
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
        game: 'flags',
        style,
        bot: style === 'bot' ? bot : undefined,
        invitee: style === 'pvp' ? invitee?.uid : undefined,
        flags: { region, inputMode, count },
      });
      onClose();
      router.push(`/play/${id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t start Flag Dash');
    } finally {
      setBusy(false);
    }
  };

  const chips: WizardChip[] =
    step === 'config'
      ? [{ label: style === 'pvp' ? '1v1 Duel' : style === 'bot' ? 'Vs Bot' : 'Solo Sprint', accent: 'cobalt', onClick: () => go('style', -1) }]
      : [];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,46rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
        <ModeHeader
          accent="cobalt"
          icon={<Flag className="h-6 w-6" />}
          title="Flag Dash"
          blurb={pickQuip('flags', seed)}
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
            title={step === 'style' ? 'Pick your run' : 'Region & style'}
            subtitle={
              step === 'style'
                ? '120 crisp vector flags with Tricky Twins mode.'
                : 'Faster answers and streaks rack up huge bonuses.'
            }
          >
            {step === 'style' ? (
              <div className="space-y-2.5 pt-0.5">
                <BubbleChoice
                  icon={<User className="h-5 w-5" />}
                  title="Solo Sprint"
                  badge="10 flags"
                  description="Race yourself for a sharp score and flag recap."
                  accent="cobalt"
                  onClick={() => {
                    setStyle('solo');
                    go('config', 1);
                  }}
                />
                <BubbleChoice
                  icon={<Heart className="h-5 w-5" />}
                  title="Endless (3 Hearts)"
                  badge="Survival"
                  description="Keep going until you miss three flags."
                  accent="tomato"
                  onClick={() => {
                    onClose();
                    router.push('/flags');
                  }}
                />
                <BubbleChoice
                  icon={<Bot className="h-5 w-5" />}
                  title="Vs Bot"
                  description="Same flags, live pace against Easy, Steady, or Sharp."
                  accent="sun"
                  onClick={() => {
                    setStyle('bot');
                    go('config', 1);
                  }}
                />
                <BubbleChoice
                  icon={<Swords className="h-5 w-5" />}
                  title="1v1 Friend Duel"
                  description="Share a link and race the exact same flag deck."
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
                    {FLAG_REGIONS.map((reg) => (
                      <button
                        key={reg}
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setRegion(reg);
                        }}
                        className={cn(
                          'btn-bubble h-8 rounded-full px-3 text-xs font-extrabold',
                          region === reg ? 'bg-cobalt text-on-cobalt' : 'bg-card text-ink'
                        )}
                      >
                        {reg}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'choices', label: '4 Choices' },
                      { id: 'type', label: 'Type It (+50)' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        playSound('click_pallo');
                        setInputMode(opt.id);
                      }}
                      className={cn(
                        'h-10 rounded-xl border-2 border-ink text-xs font-black',
                        inputMode === opt.id ? 'bg-ink text-paper' : 'bg-card'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div>
                  <p className="text-xs font-extrabold text-ink-soft">Flags per sprint</p>
                  <div className="mt-1 flex gap-1.5">
                    {([5, 10, 15] as const).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setCount(n);
                        }}
                        className={cn(
                          'h-9 flex-1 rounded-lg border-2 border-ink text-xs font-black',
                          count === n ? 'bg-cobalt text-on-cobalt' : 'bg-card'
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

                <BubbleCta accent="cobalt" disabled={busy || !userId} onClick={() => void launchPlay()}>
                  {busy ? 'Setting up…' : style === 'pvp' ? 'Create Flag Duel' : 'Start Flag Dash'}
                </BubbleCta>
              </div>
            )}
          </WizardFrame>
        </PrintScroll>

        {info && (
          <div className="fixed inset-0 z-50">
            <ModeInfoPanel open onClose={() => setInfo(false)} accent="cobalt" title="Flag Dash" steps={howToSteps('flags')} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
