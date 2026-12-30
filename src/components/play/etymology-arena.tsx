'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Link2, Sparkles, X } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import {
  ETYMOLOGY_BY_ID,
  ETYMOLOGY_HINT_PENALTY,
  type EtymologyAnswerLog,
  type EtymologyInputMode,
  type EtymologyQuestion,
} from '@/lib/play/etymology';
import { cn } from '@/lib/utils';

function elapsedSince(start: number): number {
  return Math.max(200, start > 0 ? Date.now() - start : 200);
}

export function EtymologyArena({
  question,
  inputMode = 'choices',
  roundIndex,
  totalRounds,
  score,
  streak = 0,
  busy = false,
  hintUsed,
  result = null,
  onUseHint,
  onAnswer,
  onNext,
  nextLabel = 'Next card',
  topSlot,
}: {
  question: EtymologyQuestion;
  inputMode?: EtymologyInputMode;
  roundIndex: number;
  totalRounds: number | null;
  score: number;
  streak?: number;
  busy?: boolean;
  hintUsed: boolean;
  result?: EtymologyAnswerLog | null;
  onUseHint: () => void;
  onAnswer: (guess: string, elapsedMs: number) => void;
  onNext?: () => void;
  nextLabel?: string;
  topSlot?: React.ReactNode;
}) {
  const { playSound, triggerHaptic } = useSound();
  const entry = ETYMOLOGY_BY_ID.get(question.entryId);
  const [typed, setTyped] = useState('');
  const startedAtRef = useRef(0);

  useEffect(() => {
    startedAtRef.current = Date.now();
    const raf = window.requestAnimationFrame(() => {
      setTyped('');
    });
    return () => window.cancelAnimationFrame(raf);
  }, [question.entryId, roundIndex]);

  const done = Boolean(result);

  const submit = (guess: string) => {
    const clean = guess.trim();
    if (!clean || busy || done) return;
    playSound('click_pallo');
    onAnswer(clean, elapsedSince(startedAtRef.current));
  };

  const formatLabel =
    question.format === 'alchemy'
      ? 'Root Alchemy'
      : question.format === 'shift'
        ? 'Original Meaning'
        : 'Imposter Cousin';

  const formatBadgeCls =
    question.format === 'alchemy'
      ? 'bg-cobalt text-on-cobalt'
      : question.format === 'shift'
        ? 'bg-sun text-on-sun'
        : 'bg-pink text-on-pink';

  const blankLetters = useMemo(
    () => (entry ? entry.word.split('') : []),
    [entry]
  );

  if (!entry) return null;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3 pb-6">
      {topSlot}

      {/* Top status bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-card px-2.5 py-0.5">
          <span className="numeral font-black">
            {totalRounds ? `${roundIndex + 1}/${totalRounds}` : `#${roundIndex + 1}`}
          </span>
          {streak >= 2 && <span className="text-kelly-text">· {streak} streak</span>}
        </span>
        <span className="numeral rounded-full border-[1.5px] border-ink bg-ink px-2.5 py-0.5 text-paper">
          {score.toLocaleString()} pts
        </span>
      </div>

      {/* Riso Dictionary Slip Card */}
      <div className="sheet board-paper overflow-hidden rounded-2xl border-2 border-ink bg-card shadow-print">
        {/* Card header */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-ink bg-paper px-4 py-2.5">
          <span className={cn('rounded-full border-[1.5px] border-ink px-2.5 py-0.5 text-[0.68rem] font-black uppercase tracking-wide', formatBadgeCls)}>
            {formatLabel}
          </span>
          <span className="text-[0.68rem] font-extrabold text-ink-soft">
            {hintUsed || done ? `${entry.originLang} · ${entry.era}` : entry.category}
          </span>
        </div>

        {/* Main prompt body */}
        <div className="space-y-3 p-4 sm:p-5">
          {question.format === 'alchemy' && entry.alchemy ? (
            <div className="space-y-3 text-center">
              <p className="text-xs font-bold text-ink-soft">
                Combine these ancient roots to form the English word:
              </p>
              <div className="flex items-center justify-center gap-2.5">
                {entry.alchemy.pieces.map((piece, idx) => (
                  <div key={idx} className="contents">
                    {idx === 1 && (
                      <span className="font-display text-2xl font-black text-ink-soft">+</span>
                    )}
                    <div className="flex min-w-[7.2rem] flex-col items-center rounded-xl border-2 border-ink bg-paper px-3 py-2.5 shadow-print-sm">
                      <span className="text-2xl leading-none" aria-hidden>{piece.emoji}</span>
                      <span className="mt-1 font-display text-sm font-black tracking-wide text-ink">
                        {piece.gloss}
                      </span>
                      {(hintUsed || done) && piece.native && (
                        <span className="mt-0.5 text-xs font-semibold text-cobalt-text">{piece.native}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <p className="rounded-xl border border-dashed border-ink/25 bg-paper/70 px-3 py-1.5 text-xs font-semibold italic text-ink-soft">
                Clue: “{entry.definition}”
              </p>
              {/* Letter blanks when typing */}
              {inputMode === 'type' && !done && (
                <div className="flex flex-wrap items-center justify-center gap-1 pt-0.5">
                  {blankLetters.map((ch, idx) => {
                    const userCh = typed.toUpperCase().replace(/[^A-Z]/g, '')[idx] ?? '';
                    return (
                      <span
                        key={idx}
                        className={cn(
                          'grid h-8 w-7 place-items-center rounded border-2 font-display text-sm font-black',
                          userCh ? 'border-ink bg-sun text-on-sun' : 'border-ink/40 bg-paper text-transparent'
                        )}
                      >
                        {userCh || ch}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          ) : question.format === 'shift' ? (
            <div className="space-y-2 text-center">
              <p className="kicker text-[0.68rem]">What did this originally mean?</p>
              <h2 className="font-display text-[clamp(1.5rem,7vw,2.25rem)] font-black tracking-tight text-ink [overflow-wrap:anywhere]">
                {entry.word}
              </h2>
              <p className="text-xs font-semibold text-ink-soft">
                Today: “{entry.definition}”
              </p>
              {(hintUsed || done) && (
                <p className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-sun/25 px-3 py-1 text-xs font-extrabold text-ink">
                  <span className="text-cobalt-text">{entry.nativeScript}</span>
                  <span className="text-ink-soft">({entry.translit})</span>
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2 text-center">
              <p className="kicker text-[0.68rem]">Tap the imposter (false cousin)</p>
              <p className="text-sm font-bold text-ink">
                3 of these share one ancient root. 1 is a lookalike stranger!
              </p>
              {(hintUsed || done) && entry.imposter && (
                <p className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-sun/25 px-3 py-1 text-xs font-extrabold text-ink">
                  <Link2 className="h-3.5 w-3.5 text-cobalt-text" />
                  Root: {entry.imposter.rootLabel}
                </p>
              )}
            </div>
          )}

          {/* Root Peek hint row */}
          {!done && (
            <div className="flex justify-center pt-1">
              {!hintUsed ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    playSound('pop_tap');
                    triggerHaptic('light');
                    onUseHint();
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-sun/25 px-3 text-xs font-extrabold text-ink hover:bg-sun hover:text-on-sun disabled:opacity-40"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Root Peek (−{ETYMOLOGY_HINT_PENALTY})
                </button>
              ) : (
                <span className="text-xs font-bold text-ink-soft">Origin peek unlocked</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Answer Options / Typing */}
      {question.format === 'alchemy' && inputMode === 'type' && !done ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(typed);
          }}
          className="flex gap-2"
        >
          <input
            value={typed}
            disabled={busy}
            onChange={(e) => setTyped(e.target.value.toUpperCase())}
            placeholder={`${entry.word.length} letters…`}
            className="h-12 min-w-0 flex-1 rounded-xl border-2 border-ink bg-card px-3.5 text-center font-display text-lg font-black uppercase tracking-widest outline-none focus-visible:border-cobalt"
            autoComplete="off"
          />
          <button
            type="submit"
            disabled={busy || !typed.trim()}
            className="btn-press h-12 shrink-0 bg-cobalt px-5 text-sm text-on-cobalt [--press:3px]"
          >
            Check
          </button>
        </form>
      ) : (
        <div className={cn('grid gap-2.5', question.format === 'imposter' ? 'grid-cols-2' : 'grid-cols-1')}>
          {question.options.map((opt) => {
            const isAnswer = opt.toLowerCase() === question.answer.toLowerCase();
            const isPicked = done && result?.guess.toLowerCase() === opt.toLowerCase();
            const isCousin =
              done &&
              question.format === 'imposter' &&
              Boolean(entry.imposter?.cousins.some((c) => c.toLowerCase() === opt.toLowerCase()));

            return (
              <button
                key={opt}
                type="button"
                disabled={busy || done}
                onClick={() => submit(opt)}
                className={cn(
                  'relative flex min-h-[3.1rem] items-center justify-between gap-2 rounded-xl border-2 border-ink px-4 py-2.5 text-left font-display text-sm font-black shadow-print-sm transition-[transform,background-color] duration-150',
                  !done && 'bg-card text-ink hover:-translate-y-0.5 hover:bg-sun/30 active:translate-y-0.5 active:shadow-none',
                  done && question.format === 'imposter' && isCousin && 'bg-kelly/20 text-ink border-kelly',
                  done && isAnswer && 'bg-kelly text-on-kelly',
                  done && isPicked && !isAnswer && 'bg-tomato text-on-tomato',
                  done && !isAnswer && !isPicked && !isCousin && 'bg-paper text-ink-soft opacity-60'
                )}
              >
                <span className={cn('min-w-0 [overflow-wrap:anywhere]', question.format === 'imposter' && 'mx-auto text-center tracking-wide')}>
                  {opt}
                </span>
                {done && isAnswer && <Check className="h-4 w-4 shrink-0" strokeWidth={3} />}
                {done && isPicked && !isAnswer && <X className="h-4 w-4 shrink-0" strokeWidth={3} />}
                {done && question.format === 'imposter' && isCousin && (
                  <span className="absolute -top-2 right-1.5 rounded-full border border-ink bg-kelly px-1.5 py-0.5 text-[0.55rem] font-black uppercase text-on-kelly">
                    Cousin
                  </span>
                )}
                {done && question.format === 'imposter' && isAnswer && (
                  <span className="absolute -top-2 right-1.5 rounded-full border border-ink bg-paper px-1.5 py-0.5 text-[0.55rem] font-black uppercase text-tomato-text">
                    Imposter!
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Post-answer Origin Story Card */}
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
                    <X className="h-4 w-4" strokeWidth={3} /> {question.answer}
                  </span>
                )}
                <span className="text-ink-soft">·</span>
                <span className="text-cobalt-text">{entry.nativeScript}</span>
              </p>
              <p className="text-xs font-extrabold text-ink">
                {entry.originLang} ({entry.era}) — literally “{entry.literalMeaning}”
              </p>
              <p className="text-xs leading-relaxed text-ink-soft">{entry.story}</p>
              {question.format === 'imposter' && entry.imposter && (
                <p className="text-[0.7rem] font-bold text-tomato-text">
                  {entry.imposter.imposterWord}: {entry.imposter.imposterOrigin}
                </p>
              )}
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
