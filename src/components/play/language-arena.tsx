'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Coffee,
  FileText,
  Headphones,
  LayoutGrid,
  Mail,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Search,
  SkipForward,
  Sparkles,
  Ticket,
  Volume2,
  X,
} from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import {
  LANGUAGE_BY_CODE,
  LANGUAGE_HINT2_PENALTY,
  LANGUAGE_PURE_EAR_BONUS,
  LANGUAGE_SKIP_TOKEN,
  languageHint1Penalty,
  searchLanguages,
  type ArtifactKind,
  type LanguageAnswerLog,
  type LanguageCard,
  type LanguageEntry,
  type LanguageInputMode,
  type LanguagePresentation,
} from '@/lib/play/language';
import { cn } from '@/lib/utils';

const ARTIFACT_META: Record<ArtifactKind, { label: string; headerCls: string; Icon: typeof FileText }> = {
  clipping: { label: 'Press Clipping', headerCls: 'bg-ink text-paper', Icon: FileText },
  cafe: { label: 'Café Slip', headerCls: 'bg-sun text-on-sun', Icon: Coffee },
  ticket: { label: 'Rail Ticket', headerCls: 'bg-cobalt text-on-cobalt', Icon: Ticket },
  postcard: { label: 'Postcard Note', headerCls: 'bg-pink text-on-pink', Icon: Mail },
};

const WAVE_BAR_COUNT = 22;

function isRtlCode(code: string): boolean {
  return code === 'ar' || code === 'he' || code === 'fa' || code === 'ur';
}

function elapsedSince(start: number): number {
  return Math.max(200, start > 0 ? Date.now() - start : 200);
}

/** Deterministic Riso waveform bar heights (0.24..1.0) + shortwave frequency from audio URL. */
function waveProfile(seedStr: string): { bars: number[]; freq: string } {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < WAVE_BAR_COUNT; i++) {
    h ^= i + 17;
    h = Math.imul(h, 16777619);
    const raw = ((h >>> 0) % 1000) / 1000;
    // Envelope so center bars peak naturally like speech cadence
    const env = 0.55 + 0.45 * Math.sin(((i + 0.5) / WAVE_BAR_COUNT) * Math.PI);
    bars.push(Math.max(0.22, Math.min(1, (0.3 + raw * 0.7) * env)));
  }
  const mhz = (6.1 + (((h >>> 0) % 1180) / 100)).toFixed(2);
  return { bars, freq: `${mhz} MHz` };
}

export function LanguageArena({
  card,
  nextAudioUrl = null,
  choices = [],
  presentation = 'radio',
  inputMode = 'type',
  roundIndex,
  totalRounds,
  score,
  streak = 0,
  hintsUsed,
  busy = false,
  result = null,
  onUnlockHint,
  onAnswer,
  onSkip,
  onTogglePresentation,
  onNext,
  nextLabel = 'Next dispatch',
  topSlot,
}: {
  card: LanguageCard;
  nextAudioUrl?: string | null;
  choices?: LanguageEntry[];
  presentation?: LanguagePresentation;
  /** Legacy compatibility prop — type+autocomplete is default; 'choices' forces 4 buttons immediately. */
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
  onSkip?: () => void;
  onTogglePresentation?: (next: LanguagePresentation) => void;
  onNext?: () => void;
  nextLabel?: string;
  topSlot?: React.ReactNode;
}) {
  const { playSound, triggerHaptic } = useSound();
  const lang = LANGUAGE_BY_CODE.get(card.code);
  const [typed, setTyped] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const startedAtRef = useRef(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Audio playback state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [slow, setSlow] = useState(false);
  const [progress, setProgress] = useState(0);
  const [audioNeedsTap, setAudioNeedsTap] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [playCount, setPlayCount] = useState(0);

  const done = Boolean(result);
  const isRadio = presentation === 'radio';
  const rtl = isRtlCode(card.code);
  const meta = ARTIFACT_META[card.kind];
  const ArtifactIcon = meta.Icon;
  const { bars, freq } = useMemo(() => waveProfile(card.audioUrl), [card.audioUrl]);
  const showChoices = inputMode === 'choices' || hintsUsed >= 2;
  const h1Cost = languageHint1Penalty(presentation);

  // Reset per-card input & timer
  useEffect(() => {
    startedAtRef.current = Date.now();
    const raf = window.requestAnimationFrame(() => {
      setTyped('');
      setHighlightIdx(0);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [card.code, card.prompt, roundIndex]);

  // Preload next dispatch audio silently (~11 KB) for instant round transitions
  useEffect(() => {
    if (!nextAudioUrl || typeof window === 'undefined') return;
    const pre = new Audio();
    pre.preload = 'auto';
    pre.src = nextAudioUrl;
    return () => {
      pre.src = '';
    };
  }, [nextAudioUrl]);

  // Manage primary HTMLAudioElement lifecycle per card
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prev = audioRef.current;
    if (prev) {
      prev.pause();
      prev.src = '';
    }

    const audio = new Audio(card.audioUrl);
    audio.preload = 'auto';
    audio.playbackRate = slow ? 0.85 : 1;
    audioRef.current = audio;

    let cancelled = false;
    let rafId = 0;

    const tick = () => {
      if (cancelled) return;
      if (audio.duration && Number.isFinite(audio.duration) && audio.duration > 0) {
        setProgress(Math.min(1, audio.currentTime / audio.duration));
      }
      if (!audio.paused && !audio.ended) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPlay = () => {
      if (cancelled) return;
      setPlaying(true);
      setAudioNeedsTap(false);
      setAudioError(false);
      setPlayCount((c) => c + 1);
      rafId = window.requestAnimationFrame(tick);
    };
    const onPause = () => {
      if (cancelled) return;
      setPlaying(false);
      window.cancelAnimationFrame(rafId);
    };
    const onEnded = () => {
      if (cancelled) return;
      setPlaying(false);
      setProgress(1);
      window.cancelAnimationFrame(rafId);
    };
    const onError = () => {
      if (cancelled) return;
      setPlaying(false);
      setAudioError(true);
    };

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    setPlaying(false);
    setProgress(0);
    setAudioError(false);
    setPlayCount(0);

    // Gently attempt autoplay in Radio mode; if browser requires gesture, highlight Play cleanly
    if (isRadio && !done) {
      audio
        .play()
        .then(() => {
          if (!cancelled) setAudioNeedsTap(false);
        })
        .catch(() => {
          if (!cancelled) setAudioNeedsTap(true);
        });
    } else {
      setAudioNeedsTap(false);
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audio.pause();
      audio.src = '';
    };
    // Only reload audio when card or presentation changes; slow speed updates live below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.audioUrl, isRadio]);

  // Sync playback rate live when toggling 0.85x Slow
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = slow ? 0.85 : 1;
    }
  }, [slow]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      return;
    }
    audio.currentTime = 0;
    audio.playbackRate = slow ? 0.85 : 1;
    setProgress(0);
    void audio.play().catch(() => {
      setAudioError(true);
    });
  }, [playing, slow]);

  const replayAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    audio.playbackRate = slow ? 0.85 : 1;
    setProgress(0);
    void audio.play().catch(() => {
      setAudioError(true);
    });
  }, [slow]);

  const suggestions = useMemo(() => searchLanguages(typed, 6), [typed]);

  const submit = (guess: string) => {
    const clean = guess.trim();
    if (!clean || busy || done) return;
    if (audioRef.current) audioRef.current.pause();
    playSound('click_pallo');
    onAnswer(clean, elapsedSince(startedAtRef.current));
  };

  const triggerSkip = () => {
    if (busy || done) return;
    if (audioRef.current) audioRef.current.pause();
    playSound('cancel');
    triggerHaptic('light');
    if (onSkip) onSkip();
    else onAnswer(LANGUAGE_SKIP_TOKEN, elapsedSince(startedAtRef.current));
  };

  if (!lang) return null;

  const isSkipped = Boolean(result && (result.skipped || result.guess === LANGUAGE_SKIP_TOKEN));
  const isPureEar = Boolean(result && result.correct && (result.pureEar ?? (isRadio && result.hintsUsed === 0)));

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

        <div className="flex items-center gap-1.5">
          {onTogglePresentation && (
            <button
              type="button"
              onClick={() => {
                playSound('click_pallo');
                onTogglePresentation(isRadio ? 'print' : 'radio');
              }}
              title={isRadio ? 'Muted? Switch to Print mode' : 'Switch to Radio audio mode'}
              className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-paper px-2.5 py-0.5 text-[0.7rem] font-extrabold text-ink hover:bg-card"
            >
              {isRadio ? <Headphones className="h-3 w-3 text-pink-text" /> : <FileText className="h-3 w-3 text-cobalt-text" />}
              {isRadio ? 'Radio' : 'Print'}
            </button>
          )}
          <span className="numeral rounded-full border-[1.5px] border-ink bg-ink px-2.5 py-0.5 text-paper">
            {score.toLocaleString()} pts
          </span>
        </div>
      </div>

      {/* Primary Dispatch Card: Radio Tuner (Audio-First) OR Printed Artifact (Casual) */}
      {isRadio ? (
        <div className="sheet board-paper overflow-hidden rounded-2xl border-2 border-ink bg-card shadow-print">
          {/* Shortwave Masthead */}
          <div className="flex items-center justify-between gap-2 border-b-2 border-ink bg-pink px-4 py-2 text-on-pink">
            <span className="inline-flex items-center gap-1.5 text-[0.7rem] font-black uppercase tracking-wider">
              <Radio className={cn('h-3.5 w-3.5', playing && 'animate-pulse')} />
              Shortwave Dispatch
              {lang.tier === 'deep' && (
                <span className="rounded-full border border-ink bg-sun px-1.5 py-0.2 text-[0.58rem] font-black text-on-sun">
                  DEEP CUT
                </span>
              )}
            </span>
            <span className="numeral text-[0.65rem] font-black opacity-90">
              {freq} · #{String(roundIndex + 1).padStart(2, '0')}
            </span>
          </div>

          <div className="space-y-3.5 p-4 sm:p-5">
            {/* Tactile Radio Deck */}
            <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-paper px-3.5 py-3 shadow-print-sm">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  togglePlay();
                }}
                aria-label={playing ? 'Pause dispatch' : 'Play dispatch'}
                className={cn(
                  'relative grid h-14 w-14 shrink-0 place-items-center rounded-xl border-2 border-ink bg-pink text-on-pink shadow-print-sm transition-transform active:translate-y-0.5 active:shadow-none',
                  audioNeedsTap && !playing && 'ring-2 ring-sun ring-offset-2 ring-offset-paper'
                )}
              >
                {playing ? (
                  <Pause className="h-6 w-6 fill-current" />
                ) : (
                  <Play className="ml-0.5 h-6 w-6 fill-current" />
                )}
              </button>

              {/* Interactive Riso Ink Waveform */}
              <button
                type="button"
                onClick={replayAudio}
                aria-label="Replay spoken dispatch"
                className="group flex min-w-0 flex-1 flex-col gap-1.5 text-left"
              >
                <div className="flex h-10 w-full items-center gap-[3px]">
                  {bars.map((height, i) => {
                    const barPos = (i + 1) / bars.length;
                    const filled = progress >= barPos;
                    const activePulse = playing && Math.abs(progress - barPos) < 0.12;
                    return (
                      <span
                        key={i}
                        style={{ height: `${Math.round(height * 100)}%` }}
                        className={cn(
                          'flex-1 rounded-full border border-ink/30 transition-[background-color,transform] duration-150',
                          filled || activePulse ? 'bg-pink border-ink' : 'bg-ink/15 group-hover:bg-ink/25',
                          activePulse && 'scale-y-110'
                        )}
                      />
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-[0.68rem] font-extrabold text-ink-soft">
                  <span className="inline-flex items-center gap-1">
                    <Volume2 className="h-3 w-3 text-ink" />
                    {audioError
                      ? 'Audio unavailable — tap Transcribe'
                      : playing
                        ? 'On air…'
                        : audioNeedsTap && playCount === 0
                          ? 'Tap play to listen'
                          : 'Tap to replay'}
                  </span>
                  {slow && <span className="text-cobalt-text">0.85×</span>}
                </div>
              </button>
            </div>

            {/* Secondary radio controls: Slow toggle + Pure Ear live status */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  playSound('click_pallo');
                  setSlow((s) => !s);
                }}
                aria-pressed={slow}
                className={cn(
                  'inline-flex h-7 items-center gap-1 rounded-full border-[1.5px] border-ink px-2.5 text-[0.7rem] font-black transition-colors',
                  slow ? 'bg-sun text-on-sun' : 'bg-paper text-ink hover:bg-card'
                )}
              >
                <RotateCcw className="h-3 w-3" />
                0.85× Slow
              </button>

              {!done && hintsUsed === 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-sun/30 px-2.5 py-0.5 text-[0.68rem] font-black text-ink">
                  <Headphones className="h-3 w-3" />
                  Pure Ear +{LANGUAGE_PURE_EAR_BONUS}
                </span>
              ) : !done && hintsUsed >= 1 ? (
                <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink/30 bg-paper px-2.5 py-0.5 text-[0.68rem] font-extrabold text-ink-soft">
                  <FileText className="h-3 w-3" />
                  Transcribed
                </span>
              ) : null}
            </div>

            {/* Hint 1 (Transcribe) or Reveal unlocks the written script (plus Region on Deep Cuts!) */}
            {(hintsUsed >= 1 || done) && (
              <div className="border-t-2 border-dashed border-ink/20 pt-3 text-center">
                <p className="mb-1 text-[0.62rem] font-black uppercase tracking-widest text-ink-soft">
                  On-Air Transcript
                </p>
                <p
                  dir={rtl ? 'rtl' : 'ltr'}
                  className={cn(
                    'font-display font-bold leading-snug text-ink',
                    card.prompt.length > 36 ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
                  )}
                >
                  {card.prompt}
                </p>
                {lang.tier === 'deep' && (
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                    <span className="rounded-full border-[1.5px] border-ink bg-paper px-2.5 py-0.5 text-[0.68rem] font-extrabold text-ink">
                      Region: {lang.region}
                    </span>
                    {done && (
                      <span className="rounded-full border-[1.5px] border-ink bg-sun/25 px-2.5 py-0.5 text-[0.68rem] font-extrabold text-ink">
                        Family: {lang.family}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Hint & Skip bar */}
            {!done && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                {hintsUsed < 2 ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      playSound('pop_tap');
                      triggerHaptic('light');
                      onUnlockHint();
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-sun/30 px-3 text-xs font-extrabold text-ink hover:bg-sun hover:text-on-sun disabled:opacity-40"
                  >
                    {hintsUsed === 0 ? (
                      <>
                        <FileText className="h-3.5 w-3.5" />
                        {lang.tier === 'deep' ? `Transcribe + region (−${h1Cost})` : `Transcribe text (−${h1Cost})`}
                      </>
                    ) : (
                      <>
                        <LayoutGrid className="h-3.5 w-3.5" />
                        Narrow to 4 picks (−{LANGUAGE_HINT2_PENALTY})
                      </>
                    )}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-ink-soft">
                    <LayoutGrid className="h-3.5 w-3.5" /> 4 sound-alikes unlocked
                  </span>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={triggerSkip}
                  className="inline-flex h-8 items-center gap-1 rounded-full border-[1.5px] border-ink/30 bg-paper px-2.5 text-xs font-extrabold text-ink-soft hover:border-tomato hover:text-tomato disabled:opacity-40"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  Skip
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Print Mode (Casual / Muted): Stylized Found-Print Artifact Card */
        <div className="sheet board-paper overflow-hidden rounded-2xl border-2 border-ink bg-card shadow-print">
          <div className={cn('flex items-center justify-between gap-2 border-b-2 border-ink px-4 py-2', meta.headerCls)}>
            <span className="inline-flex items-center gap-1.5 text-[0.7rem] font-black uppercase tracking-wider">
              <ArtifactIcon className="h-3.5 w-3.5" />
              {meta.label}
              {lang.tier === 'deep' && (
                <span className="rounded-full border border-ink bg-sun px-1.5 py-0.2 text-[0.58rem] font-black text-on-sun">
                  DEEP CUT
                </span>
              )}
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
              <div className="space-y-2 border-t border-dashed border-ink/25 pt-2.5">
                <p dir={rtl ? 'rtl' : 'ltr'} className="text-base font-semibold text-ink-soft">
                  {card.extraPrompt}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <span className="rounded-full border-[1.5px] border-ink bg-sun/25 px-2.5 py-0.5 text-[0.7rem] font-extrabold text-ink">
                    Family: {lang.family}
                  </span>
                  <span className="rounded-full border-[1.5px] border-ink bg-paper px-2.5 py-0.5 text-[0.7rem] font-extrabold text-ink">
                    {lang.region}
                  </span>
                </div>
              </div>
            )}

            {!done && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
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
                    {hintsUsed === 0 ? (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        2nd snippet + family (−{h1Cost})
                      </>
                    ) : (
                      <>
                        <LayoutGrid className="h-3.5 w-3.5" />
                        Narrow to 4 picks (−{LANGUAGE_HINT2_PENALTY})
                      </>
                    )}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-ink-soft">
                    <LayoutGrid className="h-3.5 w-3.5" /> 4 cousins unlocked
                  </span>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={triggerSkip}
                  className="inline-flex h-8 items-center gap-1 rounded-full border-[1.5px] border-ink/30 bg-paper px-2.5 text-xs font-extrabold text-ink-soft hover:border-tomato hover:text-tomato disabled:opacity-40"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  Skip
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Answers: Type + Autocomplete by default; Hint 2 unlocks 4 smart choices! */}
      {showChoices ? (
        <div className="space-y-1.5">
          {!done && hintsUsed >= 2 && (
            <p className="text-center text-[0.68rem] font-extrabold uppercase tracking-wider text-ink-soft">
              {isRadio ? '4 sound-alike candidates' : '4 script-cousin candidates'}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            {choices.map((opt) => {
              const isAnswer = opt.code === card.code;
              const isPicked = done && !isSkipped && result?.guess.toLowerCase() === opt.name.toLowerCase();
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
        </div>
      ) : !done ? (
        <div className="space-y-2">
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
              <input
                ref={inputRef}
                value={typed}
                disabled={busy}
                onChange={(e) => {
                  setTyped(e.target.value);
                  setHighlightIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setHighlightIdx((i) => Math.min(Math.max(0, suggestions.length - 1), i + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setHighlightIdx((i) => Math.max(0, i - 1));
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    submit(suggestions[highlightIdx]?.name ?? typed);
                  }
                }}
                placeholder="Type the language…"
                className="h-12 w-full rounded-xl border-2 border-ink bg-card pl-9 pr-3 text-base font-bold text-ink placeholder:text-ink-soft/65 outline-none focus-visible:border-cobalt"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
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

          {/* Inline autocomplete tray (mobile-keyboard safe, zero overlap!) */}
          {suggestions.length > 0 && (
            <div className="grid grid-cols-2 gap-1.5">
              {suggestions.map((opt, idx) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => submit(opt.name)}
                  className={cn(
                    'flex items-center justify-between gap-1.5 rounded-xl border-[1.5px] border-ink px-3 py-2 text-left text-xs font-extrabold transition-colors',
                    idx === highlightIdx
                      ? 'bg-cobalt text-on-cobalt shadow-print-sm'
                      : 'bg-card text-ink hover:bg-paper'
                  )}
                >
                  <span className="truncate font-display text-sm font-black">{opt.name}</span>
                  <span className={cn('shrink-0 text-[0.62rem]', idx === highlightIdx ? 'opacity-85' : 'text-ink-soft')}>
                    {opt.family}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Reveal Translation + Ear/Script Tell + Native Voice Replay */}
      {done && result && (
        <div className="sheet-flat rounded-2xl border-2 border-ink bg-card p-4 shadow-print-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {result.correct ? (
                  <span className="inline-flex items-center gap-1 font-display text-lg font-black text-kelly-text">
                    <Check className="h-4 w-4" strokeWidth={3} /> +{result.points}
                  </span>
                ) : isSkipped ? (
                  <span className="inline-flex items-center gap-1 font-display text-lg font-black text-ink-soft">
                    <SkipForward className="h-4 w-4" /> Skipped
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-display text-lg font-black text-tomato-text">
                    <X className="h-4 w-4" strokeWidth={3} /> Missed
                  </span>
                )}
                <span className="font-display text-lg font-black text-ink">{lang.name}</span>
                {isPureEar && (
                  <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-sun px-2 py-0.5 text-[0.65rem] font-black text-on-sun">
                    <Headphones className="h-3 w-3" /> Pure Ear +{LANGUAGE_PURE_EAR_BONUS}
                  </span>
                )}
              </div>

              {!result.correct && !isSkipped && result.guess && (
                <p className="text-[0.7rem] font-bold text-ink-soft">
                  You guessed <span className="text-tomato-text">{result.guess}</span> · {lang.family} ({lang.region})
                </p>
              )}

              <p className="text-xs font-bold italic text-ink">“{card.en}”</p>

              <p className="text-xs leading-relaxed text-ink-soft">
                <span className="font-extrabold text-cobalt-text">
                  {isRadio ? 'Ear tell:' : 'Script tell:'}
                </span>{' '}
                {isRadio ? lang.audioTell : lang.visualTell}
              </p>

              {!isRadio && (
                <button
                  type="button"
                  onClick={replayAudio}
                  className="mt-1 inline-flex h-7 items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-paper px-2.5 text-[0.7rem] font-extrabold text-ink hover:bg-pink hover:text-on-pink"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  {playing ? 'Playing…' : 'Hear native voice'}
                </button>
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
