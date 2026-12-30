'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Handshake, Play, Search, Swords, User } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { setCachedPlayView } from '@/lib/play/client-cache';
import { WORD_SEARCH_SIZES, type WordSearchSizeId } from '@/lib/play/options';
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

export function WordSearchModal({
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
  const [size, setSize] = useState<WordSearchSizeId>('classic');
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
    router.prefetch('/word-search');
  }, [open, invitee, router]);

  const launch = async () => {
    if (busy) return;
    if (style === 'solo') {
      playSound('ready');
      onClose();
      router.push(`/word-search?tab=endless&size=${size}`);
      return;
    }
    if (!userId) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const res = await socialPost<{ id: string; view?: PlayView }>('/api/play', {
        game: 'wordsearch',
        style,
        bot: style === 'bot' ? bot : undefined,
        invitee: style === 'pvp' || style === 'coop' ? invitee?.uid : undefined,
        wordsearch: { size },
      });
      if (res.view) setCachedPlayView(userId, res.id, res.view);
      onClose();
      router.push(`/play/${res.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t launch Word Search');
    } finally {
      setBusy(false);
    }
  };

  const modes: { id: PlayStyle; label: string; Icon: typeof User }[] = [
    { id: 'solo', label: 'Solo', Icon: User },
    { id: 'bot', label: 'Bot', Icon: Bot },
    { id: 'pvp', label: '1v1', Icon: Swords },
    { id: 'coop', label: 'Co-op', Icon: Handshake },
  ];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,46rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
        <ModeHeader
          accent="pink"
          icon={<Search className="h-6 w-6" />}
          title="Word Search"
          blurb={pickQuip('wordsearch', seed)}
          onInfo={() => {
            playSound('pop_tap');
            setInfo(true);
          }}
          titleSlot={(c, cls) => <DialogTitle className={cls}>{c}</DialogTitle>}
          descSlot={(c, cls) => <DialogDescription className={cn(cls, 'text-current')}>{c}</DialogDescription>}
        />

        <PrintScroll contentClassName="space-y-4 px-5 py-4">
          <DailyFeatureBanner
            game="wordsearch"
            label="Daily Magazine Grid"
            subtitle="Fresh 10×10 themed puzzle · 8 hidden words"
            accent="pink"
            onOpen={() => {
              onClose();
              router.push('/word-search?tab=daily');
            }}
          />

          <div className="space-y-1.5">
            <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Mode</span>
            <div className="grid grid-cols-4 gap-1.5 rounded-2xl border-2 border-ink bg-paper p-1">
              {modes.map(({ id, label, Icon }) => {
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
                        ? 'border-ink bg-pink text-on-pink shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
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

          <div className="space-y-1.5">
            <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Grid size</span>
            <div className="grid grid-cols-3 gap-2">
              {WORD_SEARCH_SIZES.map((s) => {
                const active = size === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setSize(s.id);
                    }}
                    className={cn(
                      'flex flex-col items-center gap-0.5 rounded-2xl border-2 border-ink py-2.5 text-center transition-transform hover:-translate-y-0.5',
                      active ? 'bg-pink text-on-pink shadow-print-sm' : 'bg-card text-ink'
                    )}
                  >
                    <span className="numeral font-display text-sm font-black leading-none">
                      {s.dim}×{s.dim}
                    </span>
                    <span className={cn('text-[0.64rem] font-bold', active ? 'opacity-90' : 'text-ink-soft')}>
                      {s.wordCount} words
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {style === 'bot' && (
            <div className="space-y-1.5">
              <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Bot level</span>
              <div className="flex gap-1.5">
                {(['easy', 'steady', 'sharp'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setBot(lvl);
                    }}
                    className={cn(
                      'h-9 flex-1 rounded-xl border-2 border-ink text-xs font-black capitalize',
                      bot === lvl ? 'bg-sun text-on-sun shadow-print-sm' : 'bg-card text-ink'
                    )}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          )}

          {err && <p className="text-center text-xs font-bold text-tomato">{err}</p>}

          <BubbleCta
            accent="pink"
            loading={busy}
            disabled={style !== 'solo' && !userId}
            icon={<Play className="h-4 w-4 fill-current" />}
            onClick={() => void launch()}
          >
            {style === 'solo'
              ? 'Play Word Search'
              : style === 'coop'
                ? 'Open Co-op Grid'
                : style === 'pvp'
                  ? 'Create 1v1 Race'
                  : 'Play vs Bot'}
          </BubbleCta>
        </PrintScroll>

        {info && (
          <div className="fixed inset-0 z-50">
            <ModeInfoPanel open onClose={() => setInfo(false)} accent="pink" title="Word Search" steps={howToSteps('wordsearch')} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
