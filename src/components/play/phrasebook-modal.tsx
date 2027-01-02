'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Info, Play, Star } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { setCachedPlayView } from '@/lib/play/client-cache';
import {
  PHRASEBOOK_FOCUS_OPTIONS,
  PHRASEBOOK_TIERS,
  type PhrasebookFocusOption,
  type PhrasebookTierOption,
} from '@/lib/play/options';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import type { PlayView } from '@/lib/play/server';
import { socialPost } from '@/lib/social-client';
import { cn } from '@/lib/utils';

import { DailyFeatureBanner } from './daily-feature-banner';
import type { PickedFriend } from './friend-picker';
import { howToSteps } from './how-to';
import { MatchModePicker } from './match-mode-picker';
import { ModeInfoPanel } from './mode-kit';
import {
  GreekFlagStamp,
  GreekMeanderBand,
  SpanishAzulejoBand,
  SpanishFlagStamp,
  WordMatesBuddy,
} from './phrasebook-art';
import { BubbleCta } from './setup-wizard';

export function PhrasebookModal({
  open,
  lang,
  invitee,
  onClose,
}: {
  open: boolean;
  lang: 'el' | 'es';
  invitee?: PickedFriend | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const { userId } = useFirebase();
  const { playSound } = useSound();
  const seed = useQuipSeed(`${open}-${lang}`);

  const isGreek = lang === 'el';
  const title = isGreek ? 'Greek' : 'Spanish';
  const nativeLabel = isGreek ? 'Ελληνικά' : 'Español';
  const routePath = isGreek ? '/greek' : '/spanish';
  const helpId = isGreek ? 'greek' : 'spanish';

  const [tier, setTier] = useState<PhrasebookTierOption>('starter');
  const [focus, setFocus] = useState<PhrasebookFocusOption>('all');
  const [count, setCount] = useState<6 | 10>(6);
  const [style, setStyle] = useState<'pvp' | 'solo'>('pvp');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStyle('pvp');
    setErr(null);
    setInfo(false);
    setBusy(false);
    router.prefetch(routePath);
  }, [open, router, routePath]);

  const launchPlay = async () => {
    if (busy || !userId) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const res = await socialPost<{ id: string; view?: PlayView }>('/api/play', {
        game: 'phrasebook',
        style,
        invitee: style === 'pvp' ? invitee?.uid : undefined,
        phrasebook: { lang, tier, focus, count },
      });
      if (res.view) setCachedPlayView(userId, res.id, res.view);
      onClose();
      router.push(`/play/${res.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : `Couldn’t start ${title}`);
    } finally {
      setBusy(false);
    }
  };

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
        className="flex max-h-[min(92dvh,48rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl border-2 border-ink p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink [&>button:last-child]:bg-white [&>button:last-child]:text-[#1B1A1F]"
      >
        {/* Collector-grade national flag header + cultural frieze + WordMates Buddy */}
        {isGreek ? (
          <div className="relative shrink-0 overflow-hidden border-b-2 border-ink">
            <div
              className="relative bg-[#0D5EAF] px-5 pb-3.5 pt-4 text-white"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(180deg, transparent 0px, transparent 10px, rgba(255,255,255,0.14) 10px, rgba(255,255,255,0.14) 20px)',
              }}
            >
              {/* Subtle Santorini white cross glow in top-left corner */}
              <span
                aria-hidden
                className="pointer-events-none absolute -left-8 -top-8 h-32 w-32 rounded-full bg-white/10 blur-xl"
              />
              <div className="relative flex items-center gap-3 pr-9">
                <div className="h-[3rem] w-[4.1rem] shrink-0 -rotate-3 overflow-hidden rounded-xl border-2 border-ink bg-white p-1 shadow-[3px_3px_0_rgba(11,22,40,0.5)]">
                  <GreekFlagStamp className="rounded-[4px] border border-ink/20" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <DialogTitle className="font-display text-[1.8rem] font-black leading-none text-white drop-shadow-[0_1.5px_0_rgba(0,0,0,0.28)]">
                      Greek
                    </DialogTitle>
                    <span className="rounded-full border-[1.5px] border-ink bg-[#FAF8F2] px-2 py-0.5 font-display text-[0.62rem] font-black uppercase tracking-wide text-[#0D5EAF] shadow-[1.5px_1.5px_0_var(--shadow-ink)]">
                      {nativeLabel}
                    </span>
                  </div>
                  <DialogDescription className="mt-1 text-[0.84rem] font-semibold leading-snug text-white/95">
                    {pickQuip('greek', seed)}
                  </DialogDescription>
                  <button
                    type="button"
                    onClick={() => {
                      playSound('pop_tap');
                      setInfo(true);
                    }}
                    className="mt-2 inline-flex h-7 items-center gap-1 rounded-full border-2 border-ink bg-[#FAF8F2] px-2.5 text-[0.72rem] font-extrabold text-[#0D5EAF] shadow-[2px_2px_0_var(--shadow-ink)] transition-transform active:translate-x-px active:translate-y-px active:shadow-none"
                    aria-label="How Greek works"
                  >
                    <Info className="h-3.5 w-3.5" strokeWidth={2.75} /> How to play
                  </button>
                </div>
                <div className="hidden shrink-0 translate-y-1 min-[390px]:block">
                  <WordMatesBuddy mood="idle" lang="el" size={64} />
                </div>
              </div>
            </div>
            <GreekMeanderBand className="border-t-2 border-ink" />
          </div>
        ) : (
          <div className="relative shrink-0 overflow-hidden border-b-2 border-ink">
            {/* Authentic Spanish Rojigualda 1:2:1 triband */}
            <div aria-hidden className="h-3 w-full border-b-[1.5px] border-ink/30 bg-[#C60B1E]" />
            <div
              className="relative bg-[#F5C000] px-5 py-3 text-[#1B130C]"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 82% 28%, rgba(255,248,210,0.65) 0%, transparent 48%)',
              }}
            >
              <span
                aria-hidden
                className="halftone pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-20"
              />
              <div className="relative flex items-center gap-3 pr-9">
                <div className="h-[3rem] w-[4.1rem] shrink-0 -rotate-3 overflow-hidden rounded-xl border-2 border-ink bg-white p-1 shadow-[3px_3px_0_rgba(27,19,12,0.45)]">
                  <SpanishFlagStamp className="rounded-[4px] border border-ink/20" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <DialogTitle className="font-display text-[1.8rem] font-black leading-none text-[#1B130C]">
                      Spanish
                    </DialogTitle>
                    <span className="rounded-full border-[1.5px] border-ink bg-[#C60B1E] px-2 py-0.5 font-display text-[0.62rem] font-black uppercase tracking-wide text-white shadow-[1.5px_1.5px_0_var(--shadow-ink)]">
                      {nativeLabel}
                    </span>
                  </div>
                  <DialogDescription className="mt-1 text-[0.84rem] font-bold leading-snug text-[#1B130C]/90">
                    {pickQuip('spanish', seed)}
                  </DialogDescription>
                  <button
                    type="button"
                    onClick={() => {
                      playSound('pop_tap');
                      setInfo(true);
                    }}
                    className="mt-2 inline-flex h-7 items-center gap-1 rounded-full border-2 border-ink bg-[#FFF9EC] px-2.5 text-[0.72rem] font-extrabold text-[#C60B1E] shadow-[2px_2px_0_var(--shadow-ink)] transition-transform active:translate-x-px active:translate-y-px active:shadow-none"
                    aria-label="How Spanish works"
                  >
                    <Info className="h-3.5 w-3.5" strokeWidth={2.75} /> How to play
                  </button>
                </div>
                <div className="hidden shrink-0 translate-y-1 min-[390px]:block">
                  <WordMatesBuddy mood="idle" lang="es" size={64} />
                </div>
              </div>
            </div>
            <div aria-hidden className="h-3 w-full border-t-[1.5px] border-ink/30 bg-[#C60B1E]" />
            <SpanishAzulejoBand className="border-t-2 border-ink" />
          </div>
        )}

        <PrintScroll
          className={cn(
            isGreek
              ? 'bg-[#F3F8FE] dark:bg-[#0D1A2B]'
              : 'bg-[#FFF9EB] dark:bg-[#1E1410]'
          )}
          contentClassName="space-y-3.5 px-5 py-4"
        >
          <MatchModePicker
            value={style}
            options={['pvp', 'solo']}
            onChange={setStyle}
            disabled={busy}
            activeClassName={
              isGreek
                ? 'bg-[#0D5EAF] text-white shadow-print-sm'
                : 'bg-[#C60B1E] text-white shadow-print-sm'
            }
          />

          <DailyFeatureBanner
            game={isGreek ? 'greek' : 'spanish'}
            nationalTheme={isGreek ? 'greek' : 'spanish'}
            label={`Daily 6 ${title}`}
            subtitle={`6 curated ${nativeLabel} drills climbing A1 → C1`}
            accent={isGreek ? 'cobalt' : 'tomato'}
            onOpen={() => {
              onClose();
              router.push(`${routePath}?tab=daily`);
            }}
          />

          {/* Flag-styled CEFR Difficulty Ladder */}
          <div className="space-y-1.5">
            <span className="text-xs font-black uppercase tracking-wider text-ink-soft">
              Difficulty crest
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {PHRASEBOOK_TIERS.map((t) => {
                const active = tier === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setTier(t.id);
                    }}
                    className={cn(
                      'relative flex min-w-0 flex-col items-start overflow-hidden rounded-xl border-2 border-ink px-2.5 pb-2 pt-2.5 text-left leading-tight transition-colors',
                      active
                        ? isGreek
                          ? 'bg-[#0D5EAF] text-white shadow-print-sm'
                          : 'bg-[#F5C000] text-[#1B130C] shadow-print-sm'
                        : 'bg-card text-ink hover:bg-paper'
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'absolute inset-x-0 top-0 h-1.5',
                        isGreek
                          ? active
                            ? 'bg-[#FAF8F2]'
                            : 'bg-[#0D5EAF]'
                          : 'bg-[#C60B1E]'
                      )}
                    />
                    <span
                      className={cn(
                        'inline-flex items-center gap-[1px]',
                        active && isGreek && 'text-[#E5B32E]'
                      )}
                    >
                      {[0, 1, 2].map((s) => (
                        <Star
                          key={s}
                          className={cn('h-2.5 w-2.5', s < t.stars ? 'fill-current' : 'opacity-30')}
                          strokeWidth={2.5}
                        />
                      ))}
                    </span>
                    <span className="mt-1 block w-full truncate text-xs font-black">{t.label}</span>
                    <span className="block w-full truncate text-[0.58rem] font-bold opacity-85">
                      {t.cefr}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Exercise Style & Length */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-ink-soft">
                Exercise mix
              </span>
              <div className="flex gap-1">
                {([6, 10] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setCount(n);
                    }}
                    className={cn(
                      'h-6 rounded-full border-[1.5px] border-ink px-2.5 text-[0.66rem] font-black transition-colors',
                      count === n
                        ? isGreek
                          ? 'bg-[#0D5EAF] text-white'
                          : 'bg-[#F5C000] text-[#1B130C]'
                        : 'bg-card text-ink'
                    )}
                  >
                    {n} cards
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PHRASEBOOK_FOCUS_OPTIONS.map((f) => {
                const active = focus === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setFocus(f.id);
                    }}
                    className={cn(
                      'rounded-full border-[1.5px] border-ink px-2.5 py-1 text-[0.7rem] font-black transition-colors',
                      active
                        ? isGreek
                          ? 'bg-[#0D5EAF] text-white shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                          : 'bg-[#C60B1E] text-white shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                        : 'bg-paper text-ink hover:bg-card'
                    )}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {err && <p className="text-center text-xs font-bold text-tomato">{err}</p>}

          <BubbleCta
            accent={isGreek ? 'cobalt' : 'tomato'}
            loading={busy}
            disabled={!userId}
            className={
              isGreek
                ? '!bg-[#0D5EAF] !text-white'
                : '!bg-[#C60B1E] !text-white'
            }
            icon={<Play className="h-4 w-4 fill-current" />}
            onClick={() => void launchPlay()}
          >
            {style === 'solo'
              ? `Play ${title} Solo`
              : invitee
                ? `Challenge ${invitee.name}`
                : `Open ${title} 1v1 Lobby`}
          </BubbleCta>
        </PrintScroll>

        {/* Bottom authentic flag ribbon rim */}
        {isGreek ? (
          <div aria-hidden className="grid h-2.5 shrink-0 grid-cols-9 border-t-2 border-ink">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <span key={i} className={i % 2 === 0 ? 'bg-[#0D5EAF]' : 'bg-white'} />
            ))}
          </div>
        ) : (
          <div aria-hidden className="grid h-2.5 shrink-0 grid-cols-[1fr_2fr_1fr] border-t-2 border-ink">
            <span className="bg-[#C60B1E]" />
            <span className="bg-[#F5C000]" />
            <span className="bg-[#C60B1E]" />
          </div>
        )}

        <ModeInfoPanel
          open={info}
          onClose={() => setInfo(false)}
          accent={isGreek ? 'cobalt' : 'tomato'}
          title={title}
          helpId={helpId}
          steps={howToSteps(helpId)}
        />
      </DialogContent>
    </Dialog>
  );
}
