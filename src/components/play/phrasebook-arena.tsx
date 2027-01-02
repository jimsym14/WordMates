'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  Eye,
  EyeOff,
  Flame,
  Lightbulb,
  SkipForward,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import {
  encodeSynonymSubmission,
  PHRASEBOOK_HINT_PENALTY,
  PHRASEBOOK_SKIP_TOKEN,
  phrasebookAudioUrl,
  phrasebookChoicesFor,
  phrasebookSynonymColumnsFor,
  phrasebookTileBankFor,
  type PhrasebookAnswerLog,
  type PhraseExercise,
} from '@/lib/play/phrasebook';
import type {
  ClozeExercise,
  PhraseLang,
  SentenceMeaningExercise,
  SynonymsExercise,
  TranslateTypeExercise,
  WordMeaningExercise,
} from '@/lib/play/phrasebook-types';
import { cn } from '@/lib/utils';

import {
  AudioPlayButton,
  DifficultyCrest,
  FloatingScorePill,
  GreekMeanderBand,
  InkBurst,
  LiquidProgressBar,
  PhraseMascot,
  SpanishAzulejoBand,
  type MascotMood,
} from './phrasebook-art';

const KIND_BADGE: Record<PhraseExercise['kind'], { label: string; cls: string }> = {
  cloze: { label: 'Fill in the blank', cls: 'bg-sun text-on-sun' },
  word_meaning: { label: 'Word meaning', cls: 'bg-cobalt text-on-cobalt' },
  sentence_meaning: { label: 'Build the sentence', cls: 'bg-pink text-on-pink' },
  synonyms: { label: 'Match synonyms', cls: 'bg-kelly text-on-kelly' },
  translate_type: { label: 'Translate by typing', cls: 'bg-ink text-paper' },
};

const SPANISH_ACCENTS = ['á', 'é', 'í', 'ó', 'ú', 'ñ', '¿', '¡'] as const;
const GREEK_ACCENTS = ['ά', 'έ', 'ή', 'ί', 'ό', 'ύ', 'ώ'] as const;

const PRAISE_EL = ['Μπράβο!', 'Τέλεια!', 'Σωστά!', 'Υπέροχα!', 'Άψογα!'];
const PRAISE_ES = ['¡Genial!', '¡Exacto!', '¡Muy bien!', '¡Brillante!', '¡Fenomenal!'];

function pickPraise(lang: PhraseLang, seed: number): string {
  const pool = lang === 'el' ? PRAISE_EL : PRAISE_ES;
  return pool[Math.abs(seed) % pool.length];
}

function answerDisplayFor(ex: PhraseExercise): string {
  if (ex.kind === 'synonyms') return ex.pairs.map((p) => `${p.left} = ${p.right}`).join(' · ');
  if (ex.kind === 'translate_type') return ex.canonical;
  return ex.answer;
}

export function PhrasebookArena({
  exercise,
  seed,
  nextAudioUrl = null,
  roundIndex,
  totalRounds,
  score,
  streak = 0,
  hintsUsed,
  busy = false,
  result = null,
  onUseHint,
  onAnswer,
  onNext,
  nextLabel = 'Continue',
  topSlot,
}: {
  exercise: PhraseExercise;
  seed: string;
  nextAudioUrl?: string | null;
  roundIndex: number;
  totalRounds: number;
  score: number;
  streak?: number;
  hintsUsed: boolean;
  busy?: boolean;
  result?: PhrasebookAnswerLog | null;
  onUseHint: () => void;
  onAnswer: (guess: string, elapsedMs: number) => void;
  onNext?: () => void;
  nextLabel?: string;
  topSlot?: React.ReactNode;
}) {
  const { playSound, playCue } = useSound();
  const reduce = useReducedMotion();
  const cardKey = `${exercise.id}-${roundIndex}`;
  const audioUrl = phrasebookAudioUrl(exercise.id);
  const done = Boolean(result);

  // Audio playback state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [slowPlaying, setSlowPlaying] = useState(false);

  // Per-card readiness to drive bottom Check CTA
  const [draftGuess, setDraftGuess] = useState('');
  const startedAtRef = useRef(0);
  const [lastBurstId, setLastBurstId] = useState(0);

  // Sync start time & draft cleanly on card change (no synchronous setState warnings)
  useEffect(() => {
    startedAtRef.current = Date.now();
    const raf = window.requestAnimationFrame(() => {
      setDraftGuess('');
    });
    return () => window.cancelAnimationFrame(raf);
  }, [cardKey]);

  // Preload next clip silently for zero-lag transitions
  useEffect(() => {
    if (!nextAudioUrl || typeof window === 'undefined') return;
    const pre = new Audio();
    pre.preload = 'auto';
    pre.src = nextAudioUrl;
    return () => {
      pre.src = '';
    };
  }, [nextAudioUrl]);

  // Manage audio element lifecycle
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prev = audioRef.current;
    if (prev) {
      prev.pause();
      prev.src = '';
    }
    const audio = new Audio(audioUrl);
    audio.preload = 'auto';
    audioRef.current = audio;

    const onPlay = () => setPlaying(true);
    const onStop = () => {
      setPlaying(false);
      setSlowPlaying(false);
    };
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onStop);
    audio.addEventListener('ended', onStop);
    audio.addEventListener('error', onStop);

    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onStop);
      audio.removeEventListener('ended', onStop);
      audio.removeEventListener('error', onStop);
      audio.pause();
      audio.src = '';
    };
  }, [audioUrl]);

  const playAudio = useCallback((slow = false) => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = 0;
      audio.playbackRate = slow ? 0.8 : 1;
      setSlowPlaying(slow);
      void audio.play().catch(() => {
        setPlaying(false);
        setSlowPlaying(false);
      });
    } catch {
      /* audio optional */
    }
  }, []);

  // Gentle cue + celebratory burst when a result lands
  useEffect(() => {
    if (!result) return;
    if (result.correct) {
      setLastBurstId((n) => n + 1);
      playCue({ kind: 'lessonCorrect', streak: Math.max(1, streak) });
    } else if (result.skipped) {
      playSound('cancel');
    } else {
      playCue({ kind: 'lessonWrong' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result?.exerciseId, result?.correct, result?.skipped]);

  const submit = useCallback(
    (guessOverride?: string) => {
      if (busy || done) return;
      const value = (guessOverride ?? draftGuess).trim();
      if (!value) return;
      const elapsed = Math.max(200, startedAtRef.current > 0 ? Date.now() - startedAtRef.current : 200);
      onAnswer(value, elapsed);
    },
    [busy, done, draftGuess, onAnswer]
  );

  // Enter shortcut to Continue when answered
  useEffect(() => {
    if (!done || !onNext) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON' && document.activeElement !== document.body) return;
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done, onNext]);

  const kindMeta =
    exercise.kind === 'sentence_meaning' && exercise.style === 'nuance'
      ? { label: 'Sentence nuance', cls: 'bg-pink text-on-pink' }
      : KIND_BADGE[exercise.kind];

  const mascotMood: MascotMood = result
    ? result.correct
      ? streak >= 3
        ? 'streak'
        : 'celebrate'
      : 'oops'
    : playing
      ? 'listening'
      : draftGuess
        ? 'thinking'
        : 'idle';

  const isCloseWin = Boolean(
    result?.correct && (result.quality === 'accent' || result.quality === 'romanized' || result.quality === 'typo')
  );

  const canCheck = Boolean(draftGuess.trim()) && exercise.kind !== 'synonyms';

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3 pb-28 sm:pb-6">
      {topSlot}

      {/* Top HUD: liquid progress bar, streak flame, score */}
      <div className="flex items-center gap-2.5">
        <LiquidProgressBar
          current={done ? roundIndex + 1 : roundIndex}
          total={totalRounds}
          streak={streak}
          lang={exercise.lang}
          className="flex-1"
        />
        <AnimatePresence>
          {streak >= 2 && (
            <motion.span
              initial={reduce ? false : { scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              className="numeral inline-flex shrink-0 items-center gap-0.5 rounded-full border-2 border-ink bg-sun px-2 py-0.5 text-xs font-black text-on-sun shadow-[1.5px_1.5px_0_var(--shadow-ink)]"
            >
              <Flame className="h-3.5 w-3.5 fill-tomato text-ink" strokeWidth={2} />
              {streak}
            </motion.span>
          )}
        </AnimatePresence>
        <span className="numeral shrink-0 rounded-full border-2 border-ink bg-ink px-2.5 py-0.5 text-xs font-black text-paper">
          {score.toLocaleString()}
        </span>
      </div>

      {/* Meta strip: language badge + difficulty crest + counter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink px-2.5 py-0.5 font-display text-[0.66rem] font-black shadow-[1.5px_1.5px_0_var(--shadow-ink)]',
              exercise.lang === 'el' ? 'bg-[#0D5EAF] text-white' : 'bg-[#C60B1E] text-white'
            )}
          >
            {exercise.lang === 'el' ? 'ΕΛ · Greek' : 'ES · Spanish'}
          </span>
          <DifficultyCrest tier={exercise.tier} lang={exercise.lang} compact />
        </div>
        <span className="numeral text-[0.72rem] font-extrabold text-ink-soft">
          {roundIndex + 1} / {totalRounds} · {exercise.topic}
        </span>
      </div>

      {/* Main animated exercise sheet */}
      <AnimatePresence mode="wait">
        <motion.div
          key={cardKey}
          initial={reduce ? { opacity: 1 } : { opacity: 0, x: 26, scale: 0.985 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, x: -24, scale: 0.985 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="sheet board-paper relative overflow-hidden rounded-2xl border-2 border-ink bg-card shadow-print"
        >
          {/* National cultural frieze crowning the card */}
          {exercise.lang === 'el' ? (
            <GreekMeanderBand className="border-b-2 border-ink" />
          ) : (
            <SpanishAzulejoBand className="border-b-2 border-ink" />
          )}
          {/* Card Masthead */}
          <div
            className={cn(
              'flex items-center justify-between gap-2 border-b-2 border-ink px-4 py-2',
              exercise.lang === 'el'
                ? 'bg-[#EEF5FC] dark:bg-[#102033]'
                : 'bg-[#FFF6E0] dark:bg-[#241612]'
            )}
          >
            <span
              className={cn(
                'rounded-full border-[1.5px] border-ink px-2.5 py-0.5 font-display text-[0.66rem] font-black uppercase tracking-wide',
                kindMeta.cls
              )}
            >
              {kindMeta.label}
            </span>
            <PhraseMascot mood={mascotMood} lang={exercise.lang} size={44} />
          </div>

          <div className="space-y-4 p-4 sm:p-5">
            {exercise.kind === 'cloze' && (
              <ClozeView
                key={cardKey}
                cardKey={cardKey}
                ex={exercise}
                seed={seed}
                index={roundIndex}
                done={done}
                hintUsed={hintsUsed}
                selected={draftGuess}
                playing={playing}
                slowPlaying={slowPlaying}
                onPlay={playAudio}
                onSelect={setDraftGuess}
              />
            )}
            {exercise.kind === 'word_meaning' && (
              <WordMeaningView
                key={cardKey}
                ex={exercise}
                seed={seed}
                index={roundIndex}
                done={done}
                hintUsed={hintsUsed}
                selected={draftGuess}
                playing={playing}
                slowPlaying={slowPlaying}
                onPlay={playAudio}
                onSelect={setDraftGuess}
              />
            )}
            {exercise.kind === 'sentence_meaning' && (
              <SentenceMeaningView
                key={cardKey}
                cardKey={cardKey}
                ex={exercise}
                seed={seed}
                index={roundIndex}
                done={done}
                hintUsed={hintsUsed}
                selected={draftGuess}
                playing={playing}
                slowPlaying={slowPlaying}
                onPlay={playAudio}
                onSelect={setDraftGuess}
              />
            )}
            {exercise.kind === 'synonyms' && (
              <SynonymsView
                key={cardKey}
                ex={exercise}
                seed={seed}
                index={roundIndex}
                done={done}
                hintUsed={hintsUsed}
                onComplete={(encoded) => submit(encoded)}
              />
            )}
            {exercise.kind === 'translate_type' && (
              <TranslateTypeView
                key={cardKey}
                ex={exercise}
                done={done}
                hintUsed={hintsUsed}
                value={draftGuess}
                playing={playing}
                slowPlaying={slowPlaying}
                onPlay={playAudio}
                onChange={setDraftGuess}
                onSubmit={() => submit()}
              />
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Bottom Action Bar (swaps smoothly into Duolingo-style Feedback Drawer) */}
      <AnimatePresence mode="wait">
        {!result ? (
          <motion.div
            key={`actions-${cardKey}`}
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.16 }}
            className="flex items-center gap-2 pt-1"
          >
            <button
              type="button"
              disabled={hintsUsed || busy}
              onClick={() => {
                playSound('click_pallo');
                onUseHint();
              }}
              className={cn(
                'inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border-2 border-ink px-3 font-display text-xs font-black shadow-print-sm transition-colors disabled:opacity-50',
                hintsUsed ? 'bg-sun/35 text-ink' : 'bg-card text-ink hover:bg-sun/25'
              )}
            >
              <Lightbulb className="h-4 w-4 text-sun-text" />
              <span>{hintsUsed ? 'Hint on' : `Hint −${PHRASEBOOK_HINT_PENALTY}`}</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => submit(PHRASEBOOK_SKIP_TOKEN)}
              className="inline-flex h-11 shrink-0 items-center gap-1 rounded-xl border-2 border-ink/30 bg-card px-3 font-display text-xs font-bold text-ink-soft hover:border-ink hover:text-ink disabled:opacity-50"
            >
              <SkipForward className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Skip</span>
            </button>

            {exercise.kind !== 'synonyms' ? (
              <button
                type="button"
                disabled={!canCheck || busy}
                onClick={() => submit()}
                className={cn(
                  'btn-press ml-auto flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-ink font-display text-sm font-black [--press:3px] disabled:cursor-not-allowed disabled:opacity-45',
                  canCheck ? 'bg-kelly text-on-kelly' : 'bg-paper text-ink-soft'
                )}
              >
                {busy ? 'Checking…' : 'Check'}
              </button>
            ) : (
              <div className="ml-auto flex h-11 flex-1 items-center justify-center rounded-xl border-2 border-dashed border-ink/30 bg-paper px-3 text-center text-[0.72rem] font-bold text-ink-soft">
                Match all 4 pairs
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key={`feedback-${cardKey}`}
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className={cn(
              'relative overflow-hidden rounded-2xl border-2 border-ink p-4 shadow-print',
              result.correct
                ? isCloseWin
                  ? 'bg-sun/25'
                  : 'bg-kelly/20'
                : 'bg-tomato/15'
            )}
          >
            <div className="flex items-start gap-3">
              <div className="relative shrink-0">
                {result.correct && <InkBurst trigger={lastBurstId} />}
                <PhraseMascot mood={mascotMood} lang={exercise.lang} size={58} />
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 font-display text-lg font-black leading-none',
                      result.correct
                        ? isCloseWin
                          ? 'text-ink'
                          : 'text-kelly-text'
                        : 'text-tomato-text'
                    )}
                  >
                    {result.correct ? (
                      <Check className="h-5 w-5" strokeWidth={3} />
                    ) : result.skipped ? (
                      <SkipForward className="h-4 w-4" />
                    ) : (
                      <X className="h-5 w-5" strokeWidth={3} />
                    )}
                    {result.correct
                      ? isCloseWin
                        ? 'So close — counts!'
                        : pickPraise(exercise.lang, roundIndex + streak)
                      : result.skipped
                        ? 'Skipped — check this out'
                        : 'Good try!'}
                  </span>
                  {result.correct && (
                    <FloatingScorePill points={result.points} streak={streak} />
                  )}
                </div>

                {result.tip && (
                  <p className="inline-flex items-center gap-1 rounded-lg border border-ink/25 bg-card/85 px-2 py-0.5 text-[0.72rem] font-extrabold text-ink">
                    <Sparkles className="h-3 w-3 shrink-0 text-sun-text" />
                    <span>{result.tip}</span>
                  </p>
                )}

                {!result.correct && (
                  <div className="rounded-xl border-[1.5px] border-ink/25 bg-card px-2.5 py-1.5 text-xs">
                    <span className="font-bold text-ink-soft">Answer: </span>
                    <span className="font-display font-black text-ink">
                      {answerDisplayFor(exercise)}
                    </span>
                    {exercise.phonetic && (
                      <span className="ml-1.5 font-semibold text-ink-soft">
                        ({exercise.phonetic})
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-start gap-2 rounded-xl border border-dashed border-ink/30 bg-card/80 px-2.5 py-2 text-[0.76rem] font-semibold leading-snug text-ink">
                  <BookOpenCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cobalt-text" />
                  <span>{exercise.note}</span>
                </div>
              </div>
            </div>

            <div className="mt-3.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => playAudio(false)}
                className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border-2 border-ink bg-card px-3 font-display text-xs font-black text-ink shadow-print-sm hover:bg-paper"
              >
                <Volume2 className="h-4 w-4 text-cobalt-text" />
                Hear again
              </button>
              {onNext && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    onNext();
                  }}
                  className={cn(
                    'btn-press ml-auto inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-ink font-display text-sm font-black [--press:3px]',
                    result.correct ? 'bg-kelly text-on-kelly' : 'bg-ink text-paper'
                  )}
                >
                  {nextLabel}
                  <ArrowRight className="h-4 w-4" strokeWidth={2.8} />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── 1. Fill in the Blank (Cloze) ───────────────────────────────────────── */

function ClozeView({
  cardKey,
  ex,
  seed,
  index,
  done,
  hintUsed,
  selected,
  playing,
  slowPlaying,
  onPlay,
  onSelect,
}: {
  cardKey: string;
  ex: ClozeExercise;
  seed: string;
  index: number;
  done: boolean;
  hintUsed: boolean;
  selected: string;
  playing: boolean;
  slowPlaying: boolean;
  onPlay: (slow?: boolean) => void;
  onSelect: (val: string) => void;
}) {
  const { playCue } = useSound();
  const options = useMemo(() => phrasebookChoicesFor(ex, seed, index), [ex, seed, index]);
  const eliminated = useMemo(() => {
    if (!hintUsed) return new Set<string>();
    return new Set(ex.distractors.slice(0, 2));
  }, [hintUsed, ex.distractors]);

  const [before, after = ''] = ex.sentence.split('___');

  return (
    <LayoutGroup id={`cloze-${cardKey}`}>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <AudioPlayButton
            compact
            lang={ex.lang}
            label="Listen"
            playing={playing}
            slowPlaying={slowPlaying}
            onPlay={() => onPlay(false)}
            onPlaySlow={() => onPlay(true)}
          />
          {hintUsed && (
            <span className="text-[0.68rem] font-extrabold text-sun-text">2 wrong tiles crossed out</span>
          )}
        </div>

        {/* Sentence with animated flying blank slot */}
        <div className="rounded-xl border-2 border-ink/20 bg-paper p-4 text-center">
          <p className="font-display text-[1.28rem] font-black leading-relaxed text-ink sm:text-[1.42rem]">
            <span>{before}</span>
            <span className="mx-1 inline-flex min-w-[5.25rem] items-center justify-center align-baseline">
              {selected ? (
                <motion.button
                  layoutId={`cloze-tile-${cardKey}-${selected}`}
                  type="button"
                  disabled={done}
                  onClick={() => {
                    if (done) return;
                    playCue({ kind: 'tileReturn' });
                    onSelect('');
                  }}
                  transition={{ type: 'spring', stiffness: 460, damping: 30 }}
                  className={cn(
                    'inline-flex items-center rounded-xl border-2 border-ink px-3 py-0.5 font-display text-base font-black shadow-[2px_2px_0_var(--shadow-ink)] sm:text-lg',
                    done
                      ? selected === ex.answer
                        ? 'bg-kelly text-on-kelly'
                        : 'bg-tomato text-on-tomato'
                      : 'bg-sun text-on-sun'
                  )}
                >
                  {selected}
                </motion.button>
              ) : (
                <span className="inline-block h-8 w-24 translate-y-1.5 rounded-xl border-2 border-dashed border-ink/45 bg-card" />
              )}
            </span>
            <span>{after}</span>
          </p>
          <p className="mt-2.5 text-xs font-bold text-ink-soft">“{ex.english}”</p>
        </div>

        {hintUsed && (
          <p className="rounded-xl border-[1.5px] border-sun bg-sun/15 px-3 py-2 text-xs font-bold text-ink">
            <span className="font-black">Hint: </span>
            {ex.hint}
          </p>
        )}

        {/* Tile bank */}
        <div className="grid grid-cols-2 gap-2.5">
          {options.map((opt) => {
            const isPicked = selected === opt;
            const isCrossed = eliminated.has(opt) && !done;
            return (
              <div key={opt} className="min-h-[3rem]">
                {isPicked ? (
                  <div className="h-12 w-full rounded-xl border-2 border-dashed border-ink/20 bg-paper/70" />
                ) : (
                  <motion.button
                    layoutId={`cloze-tile-${cardKey}-${opt}`}
                    type="button"
                    disabled={done || isCrossed}
                    onClick={() => {
                      playCue({ kind: 'tilePick', step: 1 });
                      onSelect(opt);
                    }}
                    transition={{ type: 'spring', stiffness: 460, damping: 30 }}
                    className={cn(
                      'btn-press flex h-12 w-full items-center justify-center rounded-xl border-2 border-ink bg-card px-2 font-display text-sm font-black text-ink [--press:3px] hover:bg-paper disabled:cursor-not-allowed disabled:opacity-35',
                      isCrossed && 'line-through',
                      done && opt === ex.answer && 'bg-kelly/25'
                    )}
                  >
                    {opt}
                  </motion.button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </LayoutGroup>
  );
}

/* ── 2. Word Meaning ────────────────────────────────────────────────────── */

function WordMeaningView({
  ex,
  seed,
  index,
  done,
  hintUsed,
  selected,
  playing,
  slowPlaying,
  onPlay,
  onSelect,
}: {
  ex: WordMeaningExercise;
  seed: string;
  index: number;
  done: boolean;
  hintUsed: boolean;
  selected: string;
  playing: boolean;
  slowPlaying: boolean;
  onPlay: (slow?: boolean) => void;
  onSelect: (val: string) => void;
}) {
  const { playCue } = useSound();
  const options = useMemo(() => phrasebookChoicesFor(ex, seed, index), [ex, seed, index]);
  const [showPhonetic, setShowPhonetic] = useState(ex.tier === 'starter');

  // Number key shortcuts 1–4
  useEffect(() => {
    if (done) return;
    const onKey = (e: KeyboardEvent) => {
      if (['1', '2', '3', '4'].includes(e.key)) {
        const opt = options[Number(e.key) - 1];
        if (opt) {
          playCue({ kind: 'tilePick', step: Number(e.key) - 1 });
          onSelect(opt);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done, options, onSelect, playCue]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center rounded-xl border-2 border-ink/20 bg-paper px-4 py-5 text-center">
        <span className="rounded-full border border-ink/30 bg-card px-2.5 py-0.5 text-[0.62rem] font-black uppercase tracking-widest text-ink-soft">
          {ex.partOfSpeech} · {ex.direction === 'to_en' ? 'What does this mean?' : `How do you say this in ${ex.lang === 'el' ? 'Greek' : 'Spanish'}?`}
        </span>

        <p className="mt-2 font-display text-3xl font-black tracking-tight text-ink sm:text-4xl">
          {ex.prompt}
        </p>

        {ex.phonetic && ex.direction === 'to_en' && (
          <div className="mt-1.5 flex items-center gap-1.5">
            {showPhonetic || done ? (
              <span className="rounded-md bg-card px-2 py-0.5 text-xs font-extrabold text-cobalt-text">
                /{ex.phonetic}/
              </span>
            ) : null}
            {!done && (
              <button
                type="button"
                onClick={() => setShowPhonetic((s) => !s)}
                className="inline-flex items-center gap-1 rounded-full border border-ink/25 bg-card px-2 py-0.5 text-[0.64rem] font-bold text-ink-soft hover:border-ink hover:text-ink"
              >
                {showPhonetic ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                {showPhonetic ? 'Hide guide' : 'Sound guide'}
              </button>
            )}
          </div>
        )}

        <div className="mt-3">
          <AudioPlayButton
            lang={ex.lang}
            label="Play audio"
            playing={playing}
            slowPlaying={slowPlaying}
            onPlay={() => onPlay(false)}
            onPlaySlow={() => onPlay(true)}
          />
        </div>
      </div>

      {(hintUsed || done) && (
        <div className="rounded-xl border-[1.5px] border-sun bg-sun/15 px-3 py-2 text-xs">
          <p className="font-display font-black text-ink">{ex.exampleSentence}</p>
          {done && <p className="mt-0.5 font-semibold text-ink-soft">{ex.exampleEnglish}</p>}
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {options.map((opt, idx) => {
          const isPicked = selected === opt;
          const isRight = done && opt === ex.answer;
          const isWrong = done && isPicked && opt !== ex.answer;
          return (
            <button
              key={opt}
              type="button"
              disabled={done}
              onClick={() => {
                playCue({ kind: 'tilePick', step: idx });
                onSelect(opt);
              }}
              className={cn(
                'btn-press flex min-h-[3.25rem] items-center gap-2.5 rounded-xl border-2 border-ink px-3.5 py-2 text-left text-sm font-black [--press:3px] transition-colors',
                isRight
                  ? 'bg-kelly text-on-kelly'
                  : isWrong
                    ? 'bg-tomato text-on-tomato'
                    : isPicked
                      ? 'bg-sun text-on-sun'
                      : 'bg-card text-ink hover:bg-paper'
              )}
            >
              <span
                className={cn(
                  'grid h-6 w-6 shrink-0 place-items-center rounded-md border-[1.5px] border-ink text-[0.68rem] font-black',
                  isPicked || isRight || isWrong ? 'bg-paper text-ink' : 'bg-paper/80 text-ink-soft'
                )}
              >
                {idx + 1}
              </span>
              <span className="leading-snug">{opt}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ── 3. Sentence Meaning (Word Tiles OR Idiomatic Nuance) ──────────────── */

function SentenceMeaningView({
  cardKey,
  ex,
  seed,
  index,
  done,
  hintUsed,
  selected,
  playing,
  slowPlaying,
  onPlay,
  onSelect,
}: {
  cardKey: string;
  ex: SentenceMeaningExercise;
  seed: string;
  index: number;
  done: boolean;
  hintUsed: boolean;
  selected: string;
  playing: boolean;
  slowPlaying: boolean;
  onPlay: (slow?: boolean) => void;
  onSelect: (val: string) => void;
}) {
  if (ex.style === 'tiles' && ex.answerTokens) {
    return (
      <SentenceTilesSubView
        cardKey={cardKey}
        ex={ex}
        seed={seed}
        index={index}
        done={done}
        hintUsed={hintUsed}
        playing={playing}
        slowPlaying={slowPlaying}
        onPlay={onPlay}
        onSelect={onSelect}
      />
    );
  }
  return (
    <SentenceNuanceSubView
      ex={ex}
      seed={seed}
      index={index}
      done={done}
      hintUsed={hintUsed}
      selected={selected}
      playing={playing}
      slowPlaying={slowPlaying}
      onPlay={onPlay}
      onSelect={onSelect}
    />
  );
}

function SentenceTilesSubView({
  cardKey,
  ex,
  seed,
  index,
  done,
  hintUsed,
  playing,
  slowPlaying,
  onPlay,
  onSelect,
}: {
  cardKey: string;
  ex: SentenceMeaningExercise;
  seed: string;
  index: number;
  done: boolean;
  hintUsed: boolean;
  playing: boolean;
  slowPlaying: boolean;
  onPlay: (slow?: boolean) => void;
  onSelect: (val: string) => void;
}) {
  const { playCue } = useSound();
  const bank = useMemo(() => phrasebookTileBankFor(ex, seed, index), [ex, seed, index]);
  const [pickedUids, setPickedUids] = useState<string[]>([]);
  const [openGloss, setOpenGloss] = useState<string | null>(null);

  const byUid = useMemo(() => new Map(bank.map((t) => [t.uid, t])), [bank]);
  const pickedSet = useMemo(() => new Set(pickedUids), [pickedUids]);

  const updatePicked = (next: string[]) => {
    setPickedUids(next);
    const sentence = next.map((uid) => byUid.get(uid)?.text ?? '').join(' ');
    onSelect(sentence);
  };

  // Hint automatically seats the first correct word if not already there
  useEffect(() => {
    if (!hintUsed || done || pickedUids.length > 0 || !ex.answerTokens?.[0]) return;
    const first = bank.find((t) => t.text === ex.answerTokens![0]);
    if (first) {
      const raf = window.requestAnimationFrame(() => {
        setPickedUids([first.uid]);
        onSelect(first.text);
      });
      return () => window.cancelAnimationFrame(raf);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hintUsed]);

  const showGlossTap = ex.tier === 'starter' || hintUsed || done;

  return (
    <LayoutGroup id={`sent-${cardKey}`}>
      <div className="space-y-4">
        <div className="space-y-2.5 rounded-xl border-2 border-ink/20 bg-paper p-4">
          <div className="flex items-center justify-between gap-2">
            <AudioPlayButton
              compact
              lang={ex.lang}
              label="Listen"
              playing={playing}
              slowPlaying={slowPlaying}
              onPlay={() => onPlay(false)}
              onPlaySlow={() => onPlay(true)}
            />
            {showGlossTap && ex.glosses?.length ? (
              <span className="text-[0.65rem] font-extrabold text-ink-soft">Tap chips to peek</span>
            ) : null}
          </div>

          <p className="font-display text-xl font-black leading-snug text-ink sm:text-2xl">
            {ex.sentence}
          </p>

          {showGlossTap && ex.glosses?.length ? (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {ex.glosses.map((g) => {
                const open = openGloss === g.token;
                return (
                  <button
                    key={g.token}
                    type="button"
                    onClick={() => setOpenGloss(open ? null : g.token)}
                    className={cn(
                      'rounded-lg border border-dashed px-2 py-0.5 text-[0.7rem] font-bold transition-colors',
                      open
                        ? 'border-ink bg-sun text-on-sun'
                        : 'border-ink/35 bg-card text-ink-soft hover:border-ink hover:text-ink'
                    )}
                  >
                    <span>{g.token}</span>
                    {open && <span className="ml-1 font-black">= {g.gloss}</span>}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* Ruled Answer Tray */}
        <div className="min-h-[4.25rem] rounded-xl border-2 border-ink/25 bg-card p-2.5 shadow-[inset_0_2px_0_hsl(var(--ink)/0.04)]">
          {pickedUids.length === 0 ? (
            <p className="py-3 text-center text-xs font-bold text-ink-soft">
              Tap words below to translate the sentence…
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {pickedUids.map((uid) => {
                const item = byUid.get(uid);
                if (!item) return null;
                return (
                  <motion.button
                    layoutId={`tok-${cardKey}-${uid}`}
                    key={uid}
                    type="button"
                    disabled={done}
                    onClick={() => {
                      playCue({ kind: 'tileReturn' });
                      updatePicked(pickedUids.filter((x) => x !== uid));
                    }}
                    transition={{ type: 'spring', stiffness: 460, damping: 30 }}
                    className={cn(
                      'rounded-xl border-2 border-ink px-3 py-1.5 font-display text-sm font-black shadow-[2px_2px_0_var(--shadow-ink)]',
                      done ? 'bg-paper text-ink' : 'bg-sun text-on-sun'
                    )}
                  >
                    {item.text}
                  </motion.button>
                );
              })}
            </div>
          )}
        </div>

        {/* Word Bank */}
        <div className="flex flex-wrap justify-center gap-2">
          {bank.map((item) => {
            const used = pickedSet.has(item.uid);
            return (
              <div key={item.uid} className="min-h-[2.4rem]">
                {used ? (
                  <span
                    className="inline-flex h-9 items-center rounded-xl border-2 border-dashed border-ink/15 bg-paper/70 px-3 font-display text-sm font-black text-transparent select-none"
                    aria-hidden
                  >
                    {item.text}
                  </span>
                ) : (
                  <motion.button
                    layoutId={`tok-${cardKey}-${item.uid}`}
                    type="button"
                    disabled={done}
                    onClick={() => {
                      playCue({ kind: 'tilePick', step: pickedUids.length });
                      updatePicked([...pickedUids, item.uid]);
                    }}
                    transition={{ type: 'spring', stiffness: 460, damping: 30 }}
                    className="btn-press inline-flex h-9 items-center rounded-xl border-2 border-ink bg-card px-3 font-display text-sm font-black text-ink [--press:2px] hover:bg-paper"
                  >
                    {item.text}
                  </motion.button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </LayoutGroup>
  );
}

function SentenceNuanceSubView({
  ex,
  seed,
  index,
  done,
  hintUsed,
  selected,
  playing,
  slowPlaying,
  onPlay,
  onSelect,
}: {
  ex: SentenceMeaningExercise;
  seed: string;
  index: number;
  done: boolean;
  hintUsed: boolean;
  selected: string;
  playing: boolean;
  slowPlaying: boolean;
  onPlay: (slow?: boolean) => void;
  onSelect: (val: string) => void;
}) {
  const { playCue } = useSound();
  const options = useMemo(() => phrasebookChoicesFor(ex, seed, index), [ex, seed, index]);

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl border-2 border-ink/20 bg-paper p-4">
        <div className="flex items-center justify-between gap-2">
          <AudioPlayButton
            compact
            lang={ex.lang}
            label="Hear phrase"
            playing={playing}
            slowPlaying={slowPlaying}
            onPlay={() => onPlay(false)}
            onPlaySlow={() => onPlay(true)}
          />
        </div>
        <p className="font-display text-xl font-black leading-snug text-ink sm:text-[1.38rem]">
          “{ex.sentence}”
        </p>
        {(hintUsed || done) && (
          <p className="rounded-lg border border-sun bg-sun/20 px-2.5 py-1 text-xs font-bold text-ink">
            Key expression: <span className="font-black">{ex.vocabWord}</span>
            {ex.phonetic ? ` (${ex.phonetic})` : ''}
          </p>
        )}
      </div>

      <div className="space-y-2">
        {options.map((opt, idx) => {
          const isPicked = selected === opt;
          const isRight = done && opt === ex.answer;
          const isWrong = done && isPicked && opt !== ex.answer;
          return (
            <button
              key={opt}
              type="button"
              disabled={done}
              onClick={() => {
                playCue({ kind: 'tilePick', step: idx });
                onSelect(opt);
              }}
              className={cn(
                'btn-press flex w-full items-center gap-2.5 rounded-xl border-2 border-ink px-3.5 py-2.5 text-left text-[0.82rem] font-extrabold leading-snug [--press:2px]',
                isRight
                  ? 'bg-kelly text-on-kelly'
                  : isWrong
                    ? 'bg-tomato text-on-tomato'
                    : isPicked
                      ? 'bg-sun text-on-sun'
                      : 'bg-card text-ink hover:bg-paper'
              )}
            >
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded border border-ink bg-paper text-[0.65rem] font-black text-ink">
                {idx + 1}
              </span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ── 4. Synonym Pair Matching Board (4 × 2) ─────────────────────────────── */

function SynonymsView({
  ex,
  seed,
  index,
  done,
  hintUsed,
  onComplete,
}: {
  ex: SynonymsExercise;
  seed: string;
  index: number;
  done: boolean;
  hintUsed: boolean;
  onComplete: (encoded: string) => void;
}) {
  const { playCue } = useSound();
  const cols = useMemo(() => phrasebookSynonymColumnsFor(ex, seed, index), [ex, seed, index]);

  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [selectedRight, setSelectedRight] = useState<number | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [wrongPair, setWrongPair] = useState<[number, number] | null>(null);
  const [lastMatch, setLastMatch] = useState<number | null>(null);

  const hintIdx = useMemo(() => {
    if (!hintUsed || done) return null;
    return [0, 1, 2, 3].find((idx) => !matched.includes(idx)) ?? null;
  }, [hintUsed, done, matched]);

  const checkPair = (l: number, r: number) => {
    if (l === r) {
      const nextMatched = [...matched, l];
      setMatched(nextMatched);
      setSelectedLeft(null);
      setSelectedRight(null);
      setWrongPair(null);
      setLastMatch(l);
      playCue({ kind: 'pairMatch', pairIndex: nextMatched.length - 1 });
      if (nextMatched.length === 4) {
        const pairs: [number, number][] = nextMatched.map((idx) => [idx, idx]);
        window.setTimeout(() => {
          onComplete(encodeSynonymSubmission(pairs, mistakes));
        }, 380);
      }
    } else {
      setMistakes((m) => m + 1);
      setWrongPair([l, r]);
      playCue({ kind: 'lessonWrong' });
      window.setTimeout(() => {
        setWrongPair(null);
        setSelectedLeft(null);
        setSelectedRight(null);
      }, 420);
    }
  };

  const tapLeft = (idx: number) => {
    if (done || matched.includes(idx) || wrongPair) return;
    if (selectedRight !== null) {
      checkPair(idx, selectedRight);
    } else {
      playCue({ kind: 'tilePick', step: idx });
      setSelectedLeft(selectedLeft === idx ? null : idx);
    }
  };

  const tapRight = (idx: number) => {
    if (done || matched.includes(idx) || wrongPair) return;
    if (selectedLeft !== null) {
      checkPair(selectedLeft, idx);
    } else {
      playCue({ kind: 'tilePick', step: idx + 1 });
      setSelectedRight(selectedRight === idx ? null : idx);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-extrabold text-ink-soft">
        <span>Tap one word from each column that means the same</span>
        <span className="numeral rounded-full border border-ink/30 bg-paper px-2 py-0.5 text-[0.68rem] font-black text-ink">
          {matched.length}/4
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {/* Left Column */}
        <div className="space-y-2">
          {cols.left.map((item) => {
            const isMatched = matched.includes(item.idx);
            const isSelected = selectedLeft === item.idx;
            const isWrong = wrongPair?.[0] === item.idx;
            const isHint = hintIdx === item.idx;
            return (
              <motion.button
                key={`l-${item.idx}`}
                type="button"
                disabled={isMatched || done}
                animate={isWrong ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
                transition={{ duration: 0.3 }}
                onClick={() => tapLeft(item.idx)}
                className={cn(
                  'relative flex min-h-[3.5rem] w-full flex-col items-center justify-center rounded-xl border-2 px-2 py-2 text-center transition-colors',
                  isMatched
                    ? 'border-kelly bg-kelly/20 text-ink opacity-70'
                    : isWrong
                      ? 'border-tomato bg-tomato/25 text-ink'
                      : isSelected
                        ? 'border-ink bg-sun text-on-sun shadow-print-sm'
                        : isHint
                          ? 'border-cobalt bg-cobalt/20 text-ink shadow-print-sm'
                          : 'border-ink bg-card text-ink shadow-[2px_2px_0_var(--shadow-ink)] hover:bg-paper'
                )}
              >
                {lastMatch === item.idx && <InkBurst trigger={`m-l-${item.idx}`} />}
                <span className="font-display text-sm font-black leading-tight sm:text-[0.95rem]">
                  {item.text}
                </span>
                {item.phonetic && (ex.tier === 'starter' || isMatched) && (
                  <span className="mt-0.5 text-[0.6rem] font-semibold opacity-70">
                    {item.phonetic}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Right Column */}
        <div className="space-y-2">
          {cols.right.map((item) => {
            const isMatched = matched.includes(item.idx);
            const isSelected = selectedRight === item.idx;
            const isWrong = wrongPair?.[1] === item.idx;
            const isHint = hintIdx === item.idx;
            return (
              <motion.button
                key={`r-${item.idx}`}
                type="button"
                disabled={isMatched || done}
                animate={isWrong ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
                transition={{ duration: 0.3 }}
                onClick={() => tapRight(item.idx)}
                className={cn(
                  'relative flex min-h-[3.5rem] w-full flex-col items-center justify-center rounded-xl border-2 px-2 py-2 text-center transition-colors',
                  isMatched
                    ? 'border-kelly bg-kelly/20 text-ink opacity-70'
                    : isWrong
                      ? 'border-tomato bg-tomato/25 text-ink'
                      : isSelected
                        ? 'border-ink bg-sun text-on-sun shadow-print-sm'
                        : isHint
                          ? 'border-cobalt bg-cobalt/20 text-ink shadow-print-sm'
                          : 'border-ink bg-card text-ink shadow-[2px_2px_0_var(--shadow-ink)] hover:bg-paper'
                )}
              >
                {lastMatch === item.idx && <InkBurst trigger={`m-r-${item.idx}`} />}
                <span className="font-display text-sm font-black leading-tight sm:text-[0.95rem]">
                  {item.text}
                </span>
                {item.phonetic && (ex.tier === 'starter' || isMatched) && (
                  <span className="mt-0.5 text-[0.6rem] font-semibold opacity-70">
                    {item.phonetic}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Matched pair gloss badges */}
      {matched.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {matched.map((idx) => (
            <span
              key={`g-${idx}`}
              className="inline-flex items-center gap-1 rounded-full border border-kelly bg-kelly/15 px-2.5 py-0.5 text-[0.68rem] font-bold text-ink"
            >
              <Check className="h-3 w-3 text-kelly" strokeWidth={3} />
              <span>{ex.pairs[idx].gloss}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── 5. Translate by Typing ─────────────────────────────────────────────── */

function TranslateTypeView({
  ex,
  done,
  hintUsed,
  value,
  playing,
  slowPlaying,
  onPlay,
  onChange,
  onSubmit,
}: {
  ex: TranslateTypeExercise;
  done: boolean;
  hintUsed: boolean;
  value: string;
  playing: boolean;
  slowPlaying: boolean;
  onPlay: (slow?: boolean) => void;
  onChange: (val: string) => void;
  onSubmit: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const targetIsGreek = ex.lang === 'el' && ex.direction === 'to_target';
  const targetIsSpanish = ex.lang === 'es' && ex.direction === 'to_target';
  const accents = targetIsGreek ? GREEK_ACCENTS : targetIsSpanish ? SPANISH_ACCENTS : [];

  const directionBadge =
    ex.lang === 'el'
      ? ex.direction === 'to_target'
        ? 'EN → ΕΛ'
        : 'ΕΛ → EN'
      : ex.direction === 'to_target'
        ? 'EN → ES'
        : 'ES → EN';

  const maskedHint = useMemo(() => {
    const words = ex.canonical.split(/\s+/);
    if (words.length === 1) {
      return `${words[0].slice(0, 2)}${'·'.repeat(Math.max(2, words[0].length - 2))}`;
    }
    return `${words[0]} ${words.slice(1).map((w) => `${w[0]}${'·'.repeat(Math.max(1, w.length - 1))}`).join(' ')}`;
  }, [ex.canonical]);

  const insertChar = (ch: string) => {
    if (done) return;
    onChange(value + ch);
    inputRef.current?.focus();
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2.5 rounded-xl border-2 border-ink/20 bg-paper p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full border border-ink bg-card px-2.5 py-0.5 font-display text-[0.65rem] font-black uppercase text-ink">
            {directionBadge}
          </span>
          {ex.direction === 'to_en' && (
            <AudioPlayButton
              compact
              lang={ex.lang}
              label="Listen"
              playing={playing}
              slowPlaying={slowPlaying}
              onPlay={() => onPlay(false)}
              onPlaySlow={() => onPlay(true)}
            />
          )}
          {targetIsGreek && (
            <span className="rounded-full border border-cobalt bg-cobalt/15 px-2 py-0.5 text-[0.62rem] font-black text-cobalt-text">
              Greek or Greeklish OK
            </span>
          )}
        </div>
        <p className="font-display text-2xl font-black leading-snug text-ink">
          {ex.prompt}
        </p>
      </div>

      {hintUsed && (
        <div className="space-y-1 rounded-xl border-[1.5px] border-sun bg-sun/15 px-3 py-2 text-xs">
          <p className="font-bold text-ink">{ex.hint}</p>
          <p className="font-mono text-xs font-black tracking-wide text-ink-soft">
            {maskedHint}
          </p>
        </div>
      )}

      <div className="space-y-2">
        <input
          ref={inputRef}
          type="text"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          disabled={done}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && value.trim()) {
              e.preventDefault();
              onSubmit();
            }
          }}
          placeholder={
            ex.direction === 'to_en'
              ? 'Type the English meaning…'
              : ex.lang === 'el'
                ? 'Type in Greek or Greeklish…'
                : 'Type in Spanish…'
          }
          className="h-12 w-full rounded-xl border-2 border-ink bg-card px-3.5 font-display text-base font-bold text-ink shadow-[inset_0_2px_0_hsl(var(--ink)/0.05)] placeholder:font-sans placeholder:text-sm placeholder:font-semibold placeholder:text-ink-soft focus:border-cobalt focus:outline-none disabled:opacity-70"
        />

        {accents.length > 0 && !done && (
          <div className="flex flex-wrap items-center gap-1.5">
            {accents.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => insertChar(ch)}
                className="grid h-8 min-w-[2.1rem] place-items-center rounded-lg border-[1.5px] border-ink bg-paper px-1.5 font-display text-sm font-black text-ink shadow-[1px_1px_0_var(--shadow-ink)] hover:bg-sun/35 active:translate-y-0.5"
              >
                {ch}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
