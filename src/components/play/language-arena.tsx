'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Coffee, FileText, Mail, Search, Sparkles, Ticket, X } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import {
  LANGUAGE_BY_CODE,
  LANGUAGE_HINT1_PENALTY,
  LANGUAGE_HINT2_PENALTY,
  searchLanguages,
  type ArtifactKind,
  type LanguageAnswerLog,
  type LanguageCard,
  type LanguageEntry,
  type LanguageInputMode,
} from '@/lib/play/language';
import { cn } from '@/lib/utils';

const ARTIFACT_META: Record<ArtifactKind, { label: string; headerCls: string; Icon: typeof FileText }> = {
  clipping: { label: 'Press Clipping', headerCls: 'bg-ink text-paper', Icon: FileText },
  cafe: { label: 'Café Slip', headerCls: 'bg-sun text-on-sun', Icon: Coffee },
  ticket: { label: 'Rail Ticket', headerCls: 'bg-cobalt text-on-cobalt', Icon: Ticket },
  postcard: { label: 'Postcard Note', headerCls: 'bg-pink text-on-pink', Icon: Mail },
};

function isRtlCode(code: string): boolean {
  return code === 'ar' || code === 'he' || code === 'fa' || code === 'ur';
}

function elapsedSince(start: number): number {
  return Math.max(200, start > 0 ? Date.now() - start : 200);
}

export function LanguageArena({
  card,
  choices = [],
  inputMode = 'choices',
  roundIndex,
  totalRounds,
  score,
  streak = 0,
  hintsUsed,
  busy = false,
  result = null,
  onUnlockHint,
  onAnswer,
  onNext,
  nextLabel = 'Next dispatch',
  topSlot,
}: {
  card: LanguageCard;
  choices?: LanguageEntry[];
  inputMode?: LanguageInputMode;
  roundIndex: number;
  totalRounds: number | null;
  score: number;
  streak?: number;
  hintsUsed: number;
  busy?: boolean;
  result?: LanguageAnswerLog | null;
  onUnlockHint: () => void;
  onAnswer: (guess: string, elapsedMs: number) => void;
  onNext?: () => void;
  nextLabel?: string;
  topSlot?: React.ReactNode;
}) {
  const { playSound, triggerHaptic } = useSound();
  const lang = LANGUAGE_BY_CODE.get(card.code);
  const [typed, setTyped] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const startedAtRef = useRef(0);

  useEffect(() => {
    startedAtRef.current = Date.now();
    const raf = window.requestAnimationFrame(() => {
      setTyped('');
      setHighlightIdx(0);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [card.code, card.prompt, roundIndex]);

  const suggestions = useMemo(() => searchLanguages(typed, 6), [typed]);
  const done = Boolean(result);
  const rtl = isRtlCode(card.code);
  const meta = ARTIFACT_META[card.kind];
  const ArtifactIcon = meta.Icon;

  const submit = (guess: string) => {
    const clean = guess.trim();
    if (!clean || busy || done) return;
    playSound('click_pallo');
    onAnswer(clean, elapsedSince(startedAtRef.current));
  };

  if (!lang) return null;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3 pb-6">
      {topSlot}

      {/* Top status bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-card px-2.5 py-0.5">
          <span className="numeral font-black">
            {totalRounds ? `${roundIndex + 1}/${totalRounds}` : `#${roundIndex + 1}`}
          </span>
          {streak >= 2 && <span className="text-cobalt-text">· {streak} streak</span>}
        </span>
        <span className="numeral rounded-full border-[1.5px] border-ink bg-ink px-2.5 py-0.5 text-paper">
          {score.toLocaleString()} pts
        </span>
      </div>

      {/* Stylized Found-Print Artifact Card */}
      <div className="sheet board-paper overflow-hidden rounded-2xl border-2 border-ink bg-card shadow-print">
        <div className={cn('flex items-center justify-between gap-2 border-b-2 border-ink px-4 py-2', meta.headerCls)}>
          <span className="inline-flex items-center gap-1.5 text-[0.7rem] font-black uppercase tracking-wider">
            <ArtifactIcon className="h-3.5 w-3.5" />
            {meta.label}
          </span>
          <span className="numeral text-[0.65rem] font-black opacity-85">
            DISPATCH #{String(roundIndex + 1).padStart(2, '0')}
          </span>
        </div>

        <div className="space-y-3 p-5 text-center">
          <p
            dir={rtl ? 'rtl' : 'ltr'}
            className={cn(
              'font-display font-bold leading-snug text-ink',
              card.prompt.length > 36 ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-[1.75rem]'
            )}
          >
            {card.prompt}
          </p>

          {(hintsUsed >= 1 || done) && (
            <div className="border-t border-dashed border-ink/25 pt-2.5">
              <p dir={rtl ? 'rtl' : 'ltr'} className="text-base font-semibold text-ink-soft">
                {card.extraPrompt}
              </p>
            </div>
          )}

          {(hintsUsed >= 2 || done) && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
              <span className="rounded-full border-[1.5px] border-ink bg-sun/25 px-2.5 py-0.5 text-[0.7rem] font-extrabold text-ink">
                Family: {lang.family}
              </span>
              <span className="rounded-full border-[1.5px] border-ink bg-paper px-2.5 py-0.5 text-[0.7rem] font-extrabold text-ink">
                {lang.region}
              </span>
            </div>
          )}

          {!done && (
            <div className="flex justify-center pt-1">
              {hintsUsed < 2 ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    playSound('pop_tap');
                    triggerHaptic('light');
                    onUnlockHint();
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-sun/25 px-3 text-xs font-extrabold text-ink hover:bg-sun hover:text-on-sun disabled:opacity-40"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {hintsUsed === 0
                    ? `Hint: 2nd snippet (−${LANGUAGE_HINT1_PENALTY})`
                    : `Hint: Family & region (−${LANGUAGE_HINT2_PENALTY})`}
                </button>
              ) : (
                <span className="text-xs font-bold text-ink-soft">All clues stamped</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Answers */}
      {inputMode === 'choices' || done ? (
        <div className="grid grid-cols-2 gap-2.5">
          {choices.map((opt) => {
            const isAnswer = opt.code === card.code;
            const isPicked = done && result?.guess.toLowerCase() === opt.name.toLowerCase();
            return (
              <button
                key={opt.code}
                type="button"
                disabled={busy || done}
                onClick={() => submit(opt.name)}
                className={cn(
                  'flex min-h-[3.1rem] items-center justify-center gap-1.5 rounded-xl border-2 border-ink px-3 py-2 text-center font-display text-sm font-black shadow-print-sm transition-[transform,background-color] duration-150',
                  !done && 'bg-card text-ink hover:-translate-y-0.5 hover:bg-cobalt/15 active:translate-y-0.5 active:shadow-none',
                  done && isAnswer && 'bg-kelly text-on-kelly',
                  done && isPicked && !isAnswer && 'bg-tomato text-on-tomato',
                  done && !isAnswer && !isPicked && 'bg-paper text-ink-soft opacity-55'
                )}
              >
                <span className="leading-tight [overflow-wrap:anywhere]">{opt.name}</span>
                {done && isAnswer && <Check className="h-4 w-4 shrink-0" strokeWidth={3} />}
                {done && isPicked && !isAnswer && <X className="h-4 w-4 shrink-0" strokeWidth={3} />}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="relative">
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
              <input
                value={typed}
                disabled={busy}
                onChange={(e) => {
                  setTyped(e.target.value);
                  setHighlightIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setHighlightIdx((i) => Math.min(suggestions.length - 1, i + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setHighlightIdx((i) => Math.max(0, i - 1));
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    submit(suggestions[highlightIdx]?.name ?? typed);
                  }
                }}
                placeholder="Type the language…"
                className="h-12 w-full rounded-xl border-2 border-ink bg-card pl-9 pr-3 text-base font-bold outline-none focus-visible:border-cobalt"
                autoComplete="off"
              />
            </div>
            <button
              type="button"
              disabled={busy || !typed.trim()}
              onClick={() => submit(suggestions[highlightIdx]?.name ?? typed)}
              className="btn-press h-12 shrink-0 bg-cobalt px-4 text-sm text-on-cobalt [--press:3px]"
            >
              Check
            </button>
          </div>
          {suggestions.length > 0 && (
            <ul className="absolute inset-x-0 bottom-full z-30 mb-1.5 overflow-hidden rounded-xl border-2 border-ink bg-card shadow-print-sm">
              {suggestions.map((opt, idx) => (
                <li key={opt.code}>
                  <button
                    type="button"
                    onClick={() => submit(opt.name)}
                    className={cn(
                      'flex w-full items-center justify-between px-3.5 py-2 text-left text-sm font-bold',
                      idx === highlightIdx ? 'bg-cobalt text-on-cobalt' : 'text-ink hover:bg-ink/[0.06]'
                    )}
                  >
                    <span>{opt.name}</span>
                    <span className="text-[0.68rem] opacity-75">{opt.family}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Reveal Translation + Visual Tell Stamp */}
      {done && result && (
        <div className="sheet-flat rounded-2xl border-2 border-ink bg-card p-4 shadow-print-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="flex flex-wrap items-center gap-1.5 font-display text-lg font-black leading-tight">
                {result.correct ? (
                  <span className="inline-flex items-center gap-1 text-kelly-text">
                    <Check className="h-4 w-4" strokeWidth={3} /> +{result.points}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-tomato-text">
                    <X className="h-4 w-4" strokeWidth={3} /> Missed
                  </span>
                )}
                <span className="text-ink">{lang.name}</span>
              </p>
              <p className="text-xs font-bold italic text-ink">“{card.en}”</p>
              <p className="text-xs leading-relaxed text-ink-soft">
                <span className="font-extrabold text-cobalt-text">Tell:</span> {lang.visualTell}
              </p>
            </div>
            {onNext && (
              <button
                type="button"
                onClick={onNext}
                className="btn-press h-10 shrink-0 bg-kelly px-3.5 text-xs text-on-kelly [--press:2px]"
              >
                {nextLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
