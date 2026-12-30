'use client';

import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  HelpCircle,
  Lightbulb,
  ListChecks,
  Sparkles,
  X,
} from 'lucide-react';

import { HELP_GUIDES } from '@/components/play/help-visualizers';
import type { HowToId } from '@/components/play/how-to';
import { ACCENT, type Accent } from '@/components/play/mode-primitives';
import { PrintScroll } from '@/components/print-scroll';
import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';

const STAGE_TINT: Record<Accent, string> = {
  pink: 'bg-pink/[0.11]',
  cobalt: 'bg-cobalt/[0.11]',
  kelly: 'bg-kelly/[0.11]',
  sun: 'bg-sun/[0.16]',
  tomato: 'bg-tomato/[0.11]',
};

/**
 * Rich, interactive visual tutorial & help modal for every game in WordMates.
 * Accessible from:
 * - Any live game screen via the top-bar `?` Help button and Settings drawer
 * - Any setup modal via "How to play"
 * - Any game card on the Front Page or Arcade & Party floor
 */
export function GameHelpModal({
  open,
  onClose,
  id,
  accentOverride,
  fixed = true,
}: {
  open: boolean;
  onClose: () => void;
  id: HowToId;
  accentOverride?: Accent;
  /** True = full-screen overlay (in-game / hub); false = covers a parent setup dialog. */
  fixed?: boolean;
}) {
  const reduced = useReducedMotion();
  const { playSound } = useSound();
  const [activeId, setActiveId] = useState<HowToId>(id);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [viewMode, setViewMode] = useState<'slides' | 'all'>('slides');
  const swipeRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (open) {
      setActiveId(id);
      setStep(0);
      setDir(1);
      setViewMode('slides');
    }
  }, [open, id]);

  const guide = HELP_GUIDES[activeId] ?? HELP_GUIDES.solo;
  const accent = accentOverride ?? guide.accent;
  const a = ACCENT[accent];
  const slides = guide.slides;
  const current = slides[step] ?? slides[0];
  const isFirst = step === 0;
  const isLast = step >= slides.length - 1;

  const goStep = (next: number) => {
    const clamped = Math.max(0, Math.min(slides.length - 1, next));
    if (clamped === step) return;
    playSound('click_pallo');
    setDir(clamped > step ? 1 : -1);
    setStep(clamped);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (viewMode === 'slides' && e.key === 'ArrowRight') {
        e.preventDefault();
        setDir(1);
        setStep((s) => Math.min(slides.length - 1, s + 1));
      } else if (viewMode === 'slides' && e.key === 'ArrowLeft') {
        e.preventDefault();
        setDir(-1);
        setStep((s) => Math.max(0, s - 1));
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose, slides.length, viewMode]);

  if (!open) return null;

  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    if (t) swipeRef.current = { x: t.clientX, y: t.clientY };
  };

  const onTouchEnd = (e: TouchEvent) => {
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start || viewMode !== 'slides') return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    if (dx < 0) goStep(step + 1);
    else goStep(step - 1);
  };

  return (
    <div
      className={cn(
        'inset-0 flex flex-col justify-end bg-ink/45 backdrop-blur-[3px] animate-in fade-in-0 sm:items-center sm:justify-center sm:p-4',
        fixed ? 'fixed z-[70] sm:bg-ink/55' : 'absolute z-30'
      )}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`How to play ${guide.title}`}
        className={cn(
          'flex w-full flex-col overflow-hidden border-ink bg-paper animate-in duration-200',
          fixed ? 'max-h-[92dvh]' : 'max-h-full',
          'max-sm:rounded-t-2xl max-sm:border-t-2 max-sm:shadow-[0_-4px_0_var(--shadow-ink)] max-sm:slide-in-from-bottom-8',
          'sm:max-w-[30rem] sm:rounded-2xl sm:border-2 sm:shadow-print sm:zoom-in-95 sm:fade-in-0'
        )}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {/* Colored Print Header */}
        <div className={cn('relative shrink-0 overflow-hidden border-b-2 border-ink px-4 pb-3.5 pt-4 sm:px-5', a.bg, a.on)}>
          <span className="halftone pointer-events-none absolute -right-8 -top-8 h-36 w-36 rounded-full opacity-25" aria-hidden />
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-paper text-ink shadow-print-sm">
                <HelpCircle className="h-5 w-5" strokeWidth={2.5} />
              </span>
              <div className="min-w-0">
                <p className="text-[0.68rem] font-black uppercase tracking-wider opacity-85">
                  How to Play · {guide.players} · {guide.pace}
                </p>
                <h2 className="truncate font-display text-2xl font-black leading-tight">
                  {guide.title}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                playSound('quick_pop');
                onClose();
              }}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border-2 border-ink bg-paper text-ink shadow-[2px_2px_0_var(--shadow-ink)] transition-transform active:translate-x-px active:translate-y-px active:shadow-none"
              aria-label="Close help"
            >
              <X className="h-4 w-4" strokeWidth={2.75} />
            </button>
          </div>

          {/* Variant tabs (if game has variants) + View switcher */}
          <div className="relative mt-3 flex flex-wrap items-center justify-between gap-2">
            {guide.variants ? (
              <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Game variant">
                {guide.variants.map((v) => {
                  const on = v.id === activeId;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => {
                        if (on) return;
                        playSound('click_pallo');
                        setActiveId(v.id);
                        setStep(0);
                        setDir(1);
                      }}
                      className={cn(
                        'rounded-full border-[1.5px] border-ink px-2.5 py-0.5 text-[0.72rem] font-extrabold transition-colors',
                        on ? 'bg-ink text-paper shadow-[1.5px_1.5px_0_var(--shadow-ink)]' : 'bg-paper/90 text-ink hover:bg-paper'
                      )}
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="line-clamp-1 text-xs font-bold opacity-95">{guide.summary}</p>
            )}

            <div className="ml-auto inline-flex rounded-full border-[1.5px] border-ink bg-paper/90 p-0.5 text-ink">
              <button
                type="button"
                onClick={() => {
                  playSound('click_pallo');
                  setViewMode('slides');
                }}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.68rem] font-extrabold transition-colors',
                  viewMode === 'slides' ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink'
                )}
              >
                <BookOpen className="h-3 w-3" /> Tutorial
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound('click_pallo');
                  setViewMode('all');
                }}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.68rem] font-extrabold transition-colors',
                  viewMode === 'all' ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink'
                )}
              >
                <ListChecks className="h-3 w-3" /> Quick Rules
              </button>
            </div>
          </div>
        </div>

        {/* Body */}
        <PrintScroll contentClassName="px-4 py-4 sm:px-5">
          {viewMode === 'slides' ? (
            <div className="space-y-3.5">
              {/* Step Pill Strip */}
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-ink-soft">
                  <Sparkles className="h-3.5 w-3.5 text-ink" />
                  Step {step + 1} of {slides.length}
                </span>
                <div className="flex items-center gap-1.5">
                  {slides.map((s, idx) => {
                    const active = idx === step;
                    return (
                      <button
                        key={s.title}
                        type="button"
                        onClick={() => goStep(idx)}
                        aria-label={`Step ${idx + 1}: ${s.title}`}
                        aria-current={active ? 'step' : undefined}
                        className={cn(
                          'h-2.5 rounded-full border-[1.5px] border-ink transition-all',
                          active ? cn('w-8', a.bg) : 'w-2.5 bg-card hover:bg-ink/25'
                        )}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Animated Interactive Visualizer Slide */}
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${activeId}-${step}`}
                  initial={reduced ? { opacity: 1 } : { opacity: 0, x: dir * 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, x: dir * -24 }}
                  transition={{ duration: reduced ? 0.05 : 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-3.5"
                >
                  {/* Large Animated Diagram Stage */}
                  <div
                    className={cn(
                      'relative flex min-h-[11.25rem] w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-ink bg-paper p-4 shadow-print-sm sm:min-h-[12.25rem]',
                      STAGE_TINT[accent]
                    )}
                  >
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-0 opacity-[0.13]"
                      style={{
                        backgroundImage: 'radial-gradient(hsl(var(--ink)) 1px, transparent 1px)',
                        backgroundSize: '14px 14px',
                      }}
                    />
                    <div className="relative z-10 flex w-full items-center justify-center">
                      {current.renderVisual()}
                    </div>
                  </div>

                  {/* Step Title & Clear Copy */}
                  <div className="rounded-xl border-2 border-ink bg-card p-3.5 shadow-print-sm">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-ink font-display text-xs font-black',
                          a.bg,
                          a.on
                        )}
                      >
                        {step + 1}
                      </span>
                      <h3 className="font-display text-lg font-black leading-tight">
                        {current.title}
                      </h3>
                    </div>
                    <p className="mt-2 text-sm font-semibold leading-relaxed text-ink">
                      {current.body}
                    </p>
                    {current.tip && (
                      <div className="mt-2.5 flex items-start gap-2 rounded-lg border-[1.5px] border-dashed border-ink/35 bg-paper px-2.5 py-2 text-xs font-bold text-ink-soft">
                        <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink" />
                        <span>{current.tip}</span>
                      </div>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          ) : (
            /* Quick Rules: all steps stacked cleanly */
            <div className="space-y-3">
              <p className="text-sm font-semibold text-ink-soft">{guide.summary}</p>
              <ol className="space-y-2.5">
                {slides.map((s, idx) => (
                  <li
                    key={s.title}
                    className="rounded-xl border-2 border-ink bg-card p-3 shadow-print-sm"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-ink font-display text-xs font-black',
                          a.bg,
                          a.on
                        )}
                      >
                        {idx + 1}
                      </span>
                      <h3 className="font-display text-base font-black leading-tight">{s.title}</h3>
                    </div>
                    <p className="mt-1.5 text-xs font-semibold leading-relaxed text-ink">{s.body}</p>
                    {s.tip && (
                      <p className="mt-1.5 flex items-start gap-1.5 text-[0.72rem] font-bold text-ink-soft">
                        <Lightbulb className="mt-0.5 h-3 w-3 shrink-0 text-ink" />
                        <span>{s.tip}</span>
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </PrintScroll>

        {/* Tactile Footer Navigation */}
        <div className="flex shrink-0 items-center justify-between gap-2.5 border-t-2 border-ink bg-card px-4 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:px-5">
          {viewMode === 'slides' ? (
            <>
              <button
                type="button"
                disabled={isFirst}
                onClick={() => goStep(step - 1)}
                className="btn-press h-10 gap-1.5 bg-paper px-3.5 text-xs font-black text-ink disabled:opacity-40 [--press:3px]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>

              {isLast ? (
                <button
                  type="button"
                  onClick={() => {
                    playSound('ready');
                    onClose();
                  }}
                  className={cn('btn-press h-10 flex-1 gap-1.5 px-4 text-sm font-black [--press:3px]', a.bg, a.on)}
                >
                  <Check className="h-4 w-4" strokeWidth={3} />
                  Got it, let’s play!
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => goStep(step + 1)}
                  className={cn('btn-press h-10 flex-1 gap-1.5 px-4 text-sm font-black [--press:3px]', a.bg, a.on)}
                >
                  Next step
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                playSound('ready');
                onClose();
              }}
              className={cn('btn-press h-10 w-full gap-1.5 px-4 text-sm font-black [--press:3px]', a.bg, a.on)}
            >
              <Check className="h-4 w-4" strokeWidth={3} />
              Got it!
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
