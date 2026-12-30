'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Flag, Heart, Play, Swords, User } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { setCachedPlayView } from '@/lib/play/client-cache';
import { FLAG_REGIONS, type FlagRegionFilter } from '@/lib/play/options';
import type { BotLevel, PlayStyle } from '@/lib/play/modes';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import type { PlayView } from '@/lib/play/server';
import { socialPost } from '@/lib/social-client';
import { cn } from '@/lib/utils';

import type { PickedFriend } from './friend-picker';
import { howToSteps } from './how-to';
import { ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleCta } from './setup-wizard';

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

  const [style, setStyle] = useState<PlayStyle>('solo');
  const [region, setRegion] = useState<FlagRegionFilter>('World');
  const [inputMode, setInputMode] = useState<'choices' | 'type'>('choices');
  const [count, setCount] = useState<5 | 10 | 15>(10);
  const [bot, setBot] = useState<BotLevel>('steady');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStyle(invitee ? 'pvp' : 'solo');
    setErr(null);
    setInfo(false);
    setBusy(false);
    router.prefetch('/flags');
  }, [open, invitee, router]);

  const launchPlay = async () => {
    if (busy) return;
    if (style === 'party') {
      playSound('ready');
      onClose();
      router.push('/flags');
      return;
    }
    if (!userId) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const res = await socialPost<{ id: string; view?: PlayView }>('/api/play', {
        game: 'flags',
        style,
        bot: style === 'bot' ? bot : undefined,
        invitee: style === 'pvp' ? invitee?.uid : undefined,
        flags: { region, inputMode, count },
      });
      if (res.view) setCachedPlayView(userId, res.id, res.view);
      onClose();
      router.push(`/play/${res.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t start Flag Dash');
    } finally {
      setBusy(false);
    }
  };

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

        <PrintScroll contentClassName="space-y-3.5 px-5 py-4">
          <div className="space-y-1.5">
            <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Mode</span>
            <div className="grid grid-cols-4 gap-1 rounded-2xl border-2 border-ink bg-paper p-1">
              {(
                [
                  { id: 'solo', label: 'Sprint', Icon: User },
                  { id: 'party', label: 'Endless', Icon: Heart },
                  { id: 'bot', label: 'Bot', Icon: Bot },
                  { id: 'pvp', label: '1v1', Icon: Swords },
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
                        ? 'border-ink bg-cobalt text-on-cobalt shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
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

          {style !== 'party' ? (
            <>
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-ink-soft">Region</p>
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
                      'h-9 rounded-xl border-2 border-ink text-xs font-black',
                      inputMode === opt.id ? 'bg-ink text-paper' : 'bg-card'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <p className="text-xs font-black uppercase tracking-wider text-ink-soft">Flags</p>
                  <div className="mt-1 flex gap-1">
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
                    <p className="text-xs font-black uppercase tracking-wider text-ink-soft">Bot</p>
                    <div className="mt-1 flex gap-1">
                      {(['easy', 'steady', 'sharp'] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => {
                            playSound('click_pallo');
                            setBot(lvl);
                          }}
                          className={cn(
                            'h-9 flex-1 rounded-lg border-2 border-ink text-[0.65rem] font-black capitalize',
                            bot === lvl ? 'bg-sun text-on-sun' : 'bg-card'
                          )}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <p className="rounded-xl border-2 border-dashed border-ink/25 bg-paper px-3 py-3 text-center text-xs font-bold text-ink-soft">
              Endless 3-Hearts survival! Pick your region & mode directly on the Flag Dash floor.
            </p>
          )}

          {err && <p className="text-center text-xs font-bold text-tomato">{err}</p>}

          <BubbleCta
            accent="cobalt"
            loading={busy}
            disabled={style !== 'party' && !userId}
            icon={<Play className="h-4 w-4 fill-current" />}
            onClick={() => void launchPlay()}
          >
            {style === 'party'
              ? 'Play Endless 3-Hearts'
              : style === 'pvp'
                ? 'Create Flag Duel'
                : style === 'bot'
                  ? 'Play vs Bot'
                  : 'Start Flag Dash'}
          </BubbleCta>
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
