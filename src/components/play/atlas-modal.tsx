'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Calendar, Globe2, MapPin, Play, Star, Swords, User } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { setCachedPlayView } from '@/lib/play/client-cache';
import { ATLAS_REGION_COUNTS, ATLAS_REGIONS, type AtlasRegionFilter } from '@/lib/play/options';
import type { BotLevel, PlayStyle } from '@/lib/play/modes';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import type { PlayView } from '@/lib/play/server';
import { socialPost } from '@/lib/social-client';
import { cn } from '@/lib/utils';

import { DailyFeatureBanner } from './daily-feature-banner';
import type { PickedFriend } from './friend-picker';
import { howToSteps } from './how-to';
import { ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleCta } from './setup-wizard';

export function AtlasModal({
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
  const [mode, setMode] = useState<'spot' | 'capitals'>('spot');
  const [inputMode, setInputMode] = useState<'choices' | 'type'>('choices');
  const [region, setRegion] = useState<AtlasRegionFilter>('World');
  const [requestedCount, setCount] = useState<3 | 5 | 8>(5);
  const available = ATLAS_REGION_COUNTS[region];
  const count = Math.min(requestedCount, available);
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
    router.prefetch('/atlas');
  }, [open, invitee, router]);

  const launchPlay = async () => {
    if (busy) return;
    if (style === 'solo') {
      playSound('ready');
      onClose();
      router.push(`/atlas?tab=endless&mode=${mode}&region=${encodeURIComponent(region)}&input=${inputMode}`);
      return;
    }
    if (!userId) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const res = await socialPost<{ id: string; view?: PlayView }>('/api/play', {
        game: 'atlas',
        style,
        bot: style === 'bot' ? bot : undefined,
        invitee: style === 'pvp' ? invitee?.uid : undefined,
        atlas: { mode, region, inputMode, count },
      });
      if (res.view) setCachedPlayView(userId, res.id, res.view);
      onClose();
      router.push(`/play/${res.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t start Atlas Spin');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,48rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
        <ModeHeader
          accent="cobalt"
          icon={<Globe2 className="h-6 w-6" />}
          title="Atlas Spin"
          blurb={pickQuip('atlas', seed)}
          onInfo={() => {
            playSound('pop_tap');
            setInfo(true);
          }}
          titleSlot={(c, cls) => <DialogTitle className={cls}>{c}</DialogTitle>}
          descSlot={(c, cls) => <DialogDescription className={cn(cls, 'text-current')}>{c}</DialogDescription>}
        />

        <PrintScroll contentClassName="space-y-3.5 px-5 py-4">
          <DailyFeatureBanner
            game="atlas"
            label="Daily 5-Stop Globe"
            subtitle="Blank 2-color world · ★ +150 Capital hits"
            accent="cobalt"
            onOpen={() => {
              onClose();
              router.push('/atlas?tab=daily');
            }}
          />

          <div className="space-y-1.5">
            <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Mode</span>
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl border-2 border-ink bg-paper p-1">
              {(
                [
                  { id: 'solo', label: 'Solo', Icon: User },
                  { id: 'bot', label: 'Vs Bot', Icon: Bot },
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
                      'flex h-10 items-center justify-center gap-1.5 rounded-xl border-[1.5px] text-xs font-black transition-colors',
                      active
                        ? 'border-ink bg-cobalt text-on-cobalt shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                        : 'border-transparent text-ink-soft hover:bg-card hover:text-ink'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                playSound('click_pallo');
                setMode('spot');
              }}
              className={cn(
                'flex flex-col items-center gap-0.5 rounded-xl border-2 border-ink py-2 text-center',
                mode === 'spot' ? 'bg-cobalt text-on-cobalt shadow-print-sm' : 'bg-card text-ink'
              )}
            >
              <MapPin className="h-4 w-4" />
              <span className="text-xs font-black">Spot Country</span>
              <span className="text-[0.6rem] font-semibold opacity-80">★ +150 capital</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playSound('click_pallo');
                setMode('capitals');
              }}
              className={cn(
                'flex flex-col items-center gap-0.5 rounded-xl border-2 border-ink py-2 text-center',
                mode === 'capitals' ? 'bg-sun text-on-sun shadow-print-sm' : 'bg-card text-ink'
              )}
            >
              <Star className="h-4 w-4" />
              <span className="text-xs font-black">Capitals</span>
              <span className="text-[0.6rem] font-semibold opacity-80">Globe highlight</span>
            </button>
          </div>

          {mode === 'capitals' && (
            <div className="grid grid-cols-2 gap-1.5">
              {(['choices', 'type'] as const).map((im) => (
                <button
                  key={im}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    setInputMode(im);
                  }}
                  className={cn(
                    'h-8 rounded-lg border-2 border-ink text-xs font-black',
                    inputMode === im ? 'bg-ink text-paper' : 'bg-card text-ink'
                  )}
                >
                  {im === 'choices' ? '4 Choices' : 'Type It (+50)'}
                </button>
              ))}
            </div>
          )}

          <div>
            <p className="text-xs font-black uppercase tracking-wider text-ink-soft">Region</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {ATLAS_REGIONS.map((reg) => (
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

          {style !== 'solo' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-ink-soft">Rounds</p>
                <div className="mt-1 flex gap-1">
                  {([3, 5, 8] as const).map((n) => (
                    <button
                      key={n}
                      disabled={n > available}
                      type="button"
                      onClick={() => {
                        playSound('click_pallo');
                        setCount(n);
                      }}
                      className={cn(
                        'h-9 flex-1 rounded-lg border-2 border-ink text-xs font-black disabled:opacity-40',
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
          )}

          {err && <p className="text-center text-xs font-bold text-tomato">{err}</p>}

          <BubbleCta
            accent="cobalt"
            loading={busy}
            disabled={style !== 'solo' && !userId}
            icon={style === 'solo' ? <Calendar className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
            onClick={() => void launchPlay()}
          >
            {style === 'solo' ? 'Play Endless Globe' : style === 'pvp' ? 'Create Globe Duel' : 'Play vs Bot'}
          </BubbleCta>
        </PrintScroll>

        {info && (
          <div className="fixed inset-0 z-50">
            <ModeInfoPanel open onClose={() => setInfo(false)} accent="cobalt" title="Atlas Spin" steps={howToSteps('atlas')} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
