'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Bot, Play, Swords, User } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { setCachedPlayView } from '@/lib/play/client-cache';
import { ETYMOLOGY_CATEGORIES, type EtymologyCategory } from '@/lib/play/options';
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

export function EtymologyModal({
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
  const [category, setCategory] = useState<EtymologyCategory>('All Origins');
  const [count, setCount] = useState<5 | 8>(5);
  const [inputMode, setInputMode] = useState<'choices' | 'type'>('choices');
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
    router.prefetch('/rootline');
  }, [open, invitee, router]);

  const launchPlay = async () => {
    if (busy) return;
    if (style === 'solo') {
      playSound('ready');
      onClose();
      router.push(`/rootline?tab=endless&category=${encodeURIComponent(category)}&input=${inputMode}`);
      return;
    }
    if (!userId) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const res = await socialPost<{ id: string; view?: PlayView }>('/api/play', {
        game: 'etymology',
        style,
        bot: style === 'bot' ? bot : undefined,
        invitee: style === 'pvp' ? invitee?.uid : undefined,
        etymology: { category, count, inputMode },
      });
      if (res.view) setCachedPlayView(userId, res.id, res.view);
      onClose();
      router.push(`/play/${res.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t start Rootline');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,48rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
        <ModeHeader
          accent="sun"
          icon={<BookOpen className="h-6 w-6" />}
          title="Rootline"
          blurb={pickQuip('etymology', seed)}
          onInfo={() => {
            playSound('pop_tap');
            setInfo(true);
          }}
          titleSlot={(c, cls) => <DialogTitle className={cls}>{c}</DialogTitle>}
          descSlot={(c, cls) => <DialogDescription className={cn(cls, 'text-current')}>{c}</DialogDescription>}
        />

        <PrintScroll contentClassName="space-y-3.5 px-5 py-4">
          <DailyFeatureBanner
            game="etymology"
            label="Daily 5-Card Folio"
            subtitle="Greek & world origins · Root Alchemy & false cousins"
            accent="sun"
            onOpen={() => {
              onClose();
              router.push('/rootline?tab=daily');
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
                        ? 'border-ink bg-sun text-on-sun shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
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

          <div>
            <p className="text-xs font-black uppercase tracking-wider text-ink-soft">Origin deck</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {ETYMOLOGY_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    setCategory(cat);
                  }}
                  className={cn(
                    'btn-bubble h-8 rounded-full px-3 text-xs font-extrabold',
                    category === cat ? 'bg-sun text-on-sun' : 'bg-card text-ink'
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(['choices', 'type'] as const).map((im) => (
              <button
                key={im}
                type="button"
                onClick={() => {
                  playSound('click_pallo');
                  setInputMode(im);
                }}
                className={cn(
                  'h-9 rounded-xl border-2 border-ink text-xs font-black',
                  inputMode === im ? 'bg-ink text-paper' : 'bg-card text-ink'
                )}
              >
                {im === 'choices' ? '4 Choices' : 'Letter Blanks (+50)'}
              </button>
            ))}
          </div>

          {style !== 'solo' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-ink-soft">Cards</p>
                <div className="mt-1 flex gap-1">
                  {([5, 8] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        playSound('click_pallo');
                        setCount(n);
                      }}
                      className={cn(
                        'h-9 flex-1 rounded-lg border-2 border-ink text-xs font-black',
                        count === n ? 'bg-sun text-on-sun' : 'bg-card'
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
                          bot === lvl ? 'bg-cobalt text-on-cobalt' : 'bg-card'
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
            accent="sun"
            loading={busy}
            disabled={style !== 'solo' && !userId}
            icon={<Play className="h-4 w-4 fill-current" />}
            onClick={() => void launchPlay()}
          >
            {style === 'solo' ? 'Play Endless Folio' : style === 'pvp' ? 'Create Rootline Duel' : 'Play vs Bot'}
          </BubbleCta>
        </PrintScroll>

        {info && (
          <div className="fixed inset-0 z-50">
            <ModeInfoPanel open onClose={() => setInfo(false)} accent="sun" title="Rootline" steps={howToSteps('etymology')} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
