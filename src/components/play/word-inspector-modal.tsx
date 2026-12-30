'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, ChevronLeft, ChevronRight, Compass, Loader2, Sparkles, X } from 'lucide-react';

import { useScrollLock } from '@/hooks/use-scroll-lock';
import { useSound } from '@/components/sound-provider';
import { trailPath } from '@/lib/play/engine';
import type { WordInfoPayload } from '@/app/api/word/info/route';
import { cn } from '@/lib/utils';
import { TrailPathPreview } from './trail-path-preview';

const CLIENT_CACHE = new Map<string, WordInfoPayload>();
const INFLIGHT = new Map<string, Promise<WordInfoPayload>>();

export function fetchWordInfo(word: string): Promise<WordInfoPayload> {
  const key = word.trim().toLowerCase();
  const hit = CLIENT_CACHE.get(key);
  if (hit) return Promise.resolve(hit);
  const running = INFLIGHT.get(key);
  if (running) return running;
  const p = fetch(`/api/word/info?word=${encodeURIComponent(key)}`)
    .then(async (res) => {
      if (!res.ok) throw new Error('Lookup failed');
      const data = (await res.json()) as WordInfoPayload;
      CLIENT_CACHE.set(key, data);
      return data;
    })
    .finally(() => {
      INFLIGHT.delete(key);
    });
  INFLIGHT.set(key, p);
  return p;
}

function LineageStepArrow() {
  return (
    <svg
      width="10"
      height="7"
      viewBox="0 0 10 7"
      fill="none"
      aria-hidden
      className="-mt-0.5 shrink-0 text-ink/45"
    >
      <path
        d="M1.5 1.25L5 5.25L8.5 1.25"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WordInfoTabs({
  word,
  initialTab = 'def',
  compact = false,
  className,
}: {
  word: string;
  initialTab?: 'def' | 'etym';
  compact?: boolean;
  className?: string;
}) {
  const { playSound } = useSound();
  const wordKey = word.trim().toLowerCase();
  const [tab, setTab] = useState<'def' | 'etym'>(initialTab);
  const [result, setResult] = useState<{ key: string; data: WordInfoPayload | null; error: boolean } | null>(null);

  const cached = CLIENT_CACHE.get(wordKey) ?? null;
  const activeResult = cached ? { key: wordKey, data: cached, error: false } : result?.key === wordKey ? result : null;
  const data = activeResult?.data ?? null;
  const error = activeResult?.error ?? false;
  const loading = !activeResult;

  useEffect(() => {
    if (CLIENT_CACHE.has(wordKey)) return;
    let alive = true;
    fetchWordInfo(wordKey)
      .then((res) => {
        if (!alive) return;
        setResult({ key: wordKey, data: res, error: false });
      })
      .catch(() => {
        if (!alive) return;
        setResult({ key: wordKey, data: null, error: true });
      });
    return () => {
      alive = false;
    };
  }, [wordKey]);

  return (
    <div className={cn('space-y-4', className)}>
      {/* Balanced full-width segmented Definition / Etymology switcher */}
      <div
        className="grid w-full grid-cols-2 rounded-2xl border-2 border-ink bg-paper-sunk p-1 shadow-print-sm"
        role="tablist"
        aria-label="Word details"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'def'}
          onClick={() => {
            playSound('click_pallo');
            setTab('def');
          }}
          className={cn(
            'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-black tracking-wide transition-all',
            tab === 'def'
              ? 'border-[1.5px] border-ink bg-cobalt text-on-cobalt shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
              : 'text-ink-soft hover:text-ink'
          )}
        >
          <BookOpen className="h-3.5 w-3.5" />
          Definition
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'etym'}
          onClick={() => {
            playSound('click_pallo');
            setTab('etym');
          }}
          className={cn(
            'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-black tracking-wide transition-all',
            tab === 'etym'
              ? 'border-[1.5px] border-ink bg-pink text-on-pink shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
              : 'text-ink-soft hover:text-ink'
          )}
        >
          <Compass className="h-3.5 w-3.5" />
          Etymology
        </button>
      </div>

      {loading ? (
        <div className={cn('flex items-center justify-center gap-2 text-ink-soft', compact ? 'min-h-[4.5rem]' : 'min-h-[7rem]')}>
          <Loader2 className="h-4 w-4 animate-spin" />
          <span className="font-display text-sm italic">
            {tab === 'etym' ? 'Tracing word roots…' : 'Consulting the dictionary…'}
          </span>
        </div>
      ) : error || !data ? (
        <p className="rounded-2xl border-2 border-dashed border-ink/25 bg-card px-4 py-5 text-center font-display text-sm italic text-ink-soft">
          No entry on file for “{word}”.
        </p>
      ) : (
        <AnimatePresence mode="wait">
          {tab === 'def' ? (
            <motion.div
              key="def"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="select-text space-y-3 text-left"
            >
              {data.meanings.length === 0 ? (
                <p className="rounded-2xl border-2 border-dashed border-ink/25 bg-card px-4 py-5 text-center font-display text-sm italic text-ink-soft">
                  No definition listed for “{word}”.
                </p>
              ) : (
                data.meanings.map((m, mi) => (
                  <div
                    key={`${m.partOfSpeech}-${mi}`}
                    className="space-y-2.5 rounded-2xl border-2 border-ink/20 bg-card px-4 py-3.5"
                  >
                    {m.partOfSpeech && (
                      <span className="inline-block rounded-md border-[1.5px] border-ink bg-sun/35 px-2 py-0.5 font-display text-[0.7rem] font-black italic text-ink">
                        {m.partOfSpeech}
                      </span>
                    )}
                    <ol className="space-y-2">
                      {m.definitions.map((d, di) => (
                        <li key={di} className="flex gap-2.5">
                          <span className="numeral shrink-0 pt-0.5 text-xs font-black text-ink-soft">{di + 1}.</span>
                          <div className="min-w-0">
                            <p className={cn('font-display leading-snug text-ink', compact ? 'text-[0.94rem]' : 'text-[0.98rem]')}>
                              {d.definition}
                            </p>
                            {d.example && (
                              <p className="mt-1 font-display text-xs italic text-ink-soft">“{d.example}”</p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))
              )}
            </motion.div>
          ) : (
            <motion.div
              key="etym"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="select-text space-y-3.5 text-left"
            >
              {!data.etymology ? (
                <div className="rounded-2xl border-2 border-dashed border-ink/30 bg-card px-4 py-5 text-center">
                  <Sparkles className="mx-auto mb-1.5 h-5 w-5 text-ink-soft" />
                  <p className="font-display text-sm font-bold text-ink">Origin story still buried</p>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    Wiktionary doesn’t have a recorded etymology for “{data.rootWord ?? word}” yet.
                  </p>
                </div>
              ) : (
                <>
                  {/* Curated vertical editorial lineage stemma (oldest ancestor → modern English) */}
                  {data.etymology.lineage.length > 0 && (
                    <div className="rounded-2xl border-2 border-ink bg-card px-4 py-3.5 shadow-print-sm">
                      <div className="mb-3 flex items-center justify-between gap-2 border-b border-dashed border-ink/20 pb-2">
                        <span className="text-[0.66rem] font-black uppercase tracking-[0.14em] text-ink-soft">
                          Word lineage
                        </span>
                        {data.etymology.era && (
                          <span className="rounded-full border-[1.5px] border-ink/35 bg-sun/35 px-2.5 py-0.5 text-[0.65rem] font-black text-ink">
                            {data.etymology.era}
                          </span>
                        )}
                      </div>
                      <ol className="space-y-0">
                        {data.etymology.lineage.map((hop, idx) => {
                          const isFirst = idx === 0;
                          const isLast = idx === data.etymology!.lineage.length - 1;
                          const displayTerm = hop.term ?? (isLast ? (data.word || word) : undefined);
                          return (
                            <li key={`${hop.language}-${idx}`} className="flex items-stretch gap-3">
                              {/* Vertical ink rail with refined chevron connector */}
                              <div className="flex w-4 shrink-0 flex-col items-center">
                                <span
                                  aria-hidden
                                  className={cn(
                                    'mt-1.5 shrink-0 rounded-full border-2 border-ink',
                                    isFirst
                                      ? 'h-3 w-3 bg-sun shadow-[1px_1px_0_var(--shadow-ink)]'
                                      : isLast
                                        ? 'h-3 w-3 bg-pink shadow-[1px_1px_0_var(--shadow-ink)]'
                                        : 'h-2.5 w-2.5 bg-paper'
                                  )}
                                />
                                {!isLast && (
                                  <div className="my-0.5 flex flex-1 flex-col items-center justify-end">
                                    <span className="min-h-[0.85rem] w-[1.5px] flex-1 bg-ink/25" aria-hidden />
                                    <LineageStepArrow />
                                  </div>
                                )}
                              </div>

                              {/* Language & ancestral term aligned cleanly */}
                              <div
                                className={cn(
                                  'flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 gap-y-1',
                                  !isLast && 'pb-3'
                                )}
                              >
                                <span
                                  className={cn(
                                    'text-xs font-extrabold tracking-tight',
                                    isLast ? 'text-pink' : isFirst ? 'text-ink' : 'text-ink-soft'
                                  )}
                                >
                                  {hop.language}
                                </span>
                                {displayTerm && (
                                  <span
                                    className={cn(
                                      'max-w-full rounded-md px-2 py-0.5 leading-snug',
                                      isLast
                                        ? 'border-[1.5px] border-ink bg-pink/15 font-display text-xs font-black uppercase tracking-wider text-pink'
                                        : 'border border-ink/15 bg-paper font-display text-[0.94rem] font-bold italic text-ink'
                                    )}
                                  >
                                    {displayTerm}
                                  </span>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  )}

                  {/* Editorial etymology note card */}
                  <div className="daily-paper rounded-2xl border-2 border-ink bg-card px-4 py-3.5 shadow-print-sm">
                    <p className="mb-1.5 text-[0.65rem] font-black uppercase tracking-[0.14em] text-ink-soft">
                      Origin note
                    </p>
                    <p className="font-display text-[0.95rem] leading-[1.6] text-ink">
                      {data.etymology.summary}
                    </p>
                  </div>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}

/**
 * Pop-up Word Definition + Etymology Inspector modal usable across post-game results.
 */
export function WordInspectorModal({
  word,
  words = [],
  trailGrid,
  onSelectWord,
  onClose,
}: {
  word: string | null;
  words?: string[];
  /** Optional 16-cell Trail grid: when supplied, renders the animated letter path right above the definition. */
  trailGrid?: string[];
  onSelectWord?: (next: string) => void;
  onClose: () => void;
}) {
  const { playSound } = useSound();
  useScrollLock(Boolean(word));
  const bodyRef = useRef<HTMLDivElement>(null);
  const [fetched, setFetched] = useState<{ key: string; data: WordInfoPayload } | null>(null);
  const wordKey = word ? word.toLowerCase() : null;
  const meta = wordKey
    ? (CLIENT_CACHE.get(wordKey) ?? (fetched?.key === wordKey ? fetched.data : null))
    : null;

  useEffect(() => {
    if (!word || !wordKey) return;
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    if (CLIENT_CACHE.has(wordKey)) return;
    let alive = true;
    fetchWordInfo(word)
      .then((d) => {
        if (alive) setFetched({ key: wordKey, data: d });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [word, wordKey]);

  useEffect(() => {
    if (!word) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [word, onClose]);

  const idx = word ? words.findIndex((w) => w.toLowerCase() === word.toLowerCase()) : -1;
  const canPrev = Boolean(onSelectWord && idx > 0);
  const canNext = Boolean(onSelectWord && idx >= 0 && idx < words.length - 1);

  return (
    <AnimatePresence>
      {word && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <motion.div
            key="card"
            initial={{ y: 80, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 80, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label={`Definition and etymology of ${word}`}
            className="flex max-h-[82dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border-2 border-ink bg-paper shadow-[0_-6px_0_var(--shadow-ink)] sm:rounded-3xl sm:shadow-print"
          >
            {/* Header */}
            <div className="relative flex shrink-0 items-start justify-between gap-3 border-b-2 border-ink bg-sun px-5 py-4 text-on-sun">
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <h3 className="min-w-0 font-display text-[clamp(1.25rem,6.6vw,1.875rem)] font-black uppercase leading-tight tracking-wide [overflow-wrap:anywhere]">
                    {word}
                  </h3>
                  {meta?.phonetic && (
                    <span className="select-text font-mono text-xs font-bold opacity-85">{meta.phonetic}</span>
                  )}
                </div>
                {meta?.rootWord && meta.rootWord.toLowerCase() !== word.toLowerCase() && (
                  <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-paper px-2 py-0.5 text-[0.65rem] font-extrabold text-ink">
                    root: <span className="font-display font-black uppercase">{meta.rootWord}</span>
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close word inspector"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper text-ink shadow-print-sm active:translate-y-px active:shadow-none"
              >
                <X className="h-4 w-4" strokeWidth={2.75} />
              </button>
            </div>

            {/* Body */}
            <div ref={bodyRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 [overflow-wrap:anywhere]">
              {trailGrid && word && trailPath(trailGrid, word.toLowerCase()) && (
                <div className="flex justify-center rounded-2xl border-2 border-ink/20 bg-card p-3.5">
                  <TrailPathPreview grid={trailGrid} word={word} compact />
                </div>
              )}
              <WordInfoTabs word={word} />
            </div>

            {/* Optional prev/next word stepper */}
            {words.length > 1 && onSelectWord && (
              <div className="flex shrink-0 items-center justify-between border-t-2 border-ink/15 bg-card px-4 py-2.5 pb-[max(env(safe-area-inset-bottom),0.65rem)]">
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={() => {
                    if (!canPrev) return;
                    playSound('click_pallo');
                    onSelectWord(words[idx - 1]);
                  }}
                  className="inline-flex h-11 items-center gap-1 rounded-full border-[1.5px] border-ink bg-paper px-3 text-xs font-extrabold text-ink disabled:opacity-35"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Prev
                </button>
                <span className="numeral text-[0.7rem] font-bold text-ink-soft">
                  {idx >= 0 ? `${idx + 1} / ${words.length}` : ''}
                </span>
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={() => {
                    if (!canNext) return;
                    playSound('click_pallo');
                    onSelectWord(words[idx + 1]);
                  }}
                  className="inline-flex h-11 items-center gap-1 rounded-full border-[1.5px] border-ink bg-paper px-3 text-xs font-extrabold text-ink disabled:opacity-35"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
