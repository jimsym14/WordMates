'use client';

import { useEffect, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { Check, ChevronDown, ChevronUp, Eye, EyeOff, X } from 'lucide-react';

import { useFirebase } from '@/components/firebase-provider';
import { ProfileFrame } from '@/components/profile-frame';
import type { CrosswordBoard } from '@/lib/play/crossword';
import { cn } from '@/lib/utils';

export type LiveWordsPayload = {
  count: number;
  score: number;
  updatedAt?: number;
};

export type LiveCwPayload = {
  solved: number;
  total: number;
  score: number;
  solvedIds?: string[];
  done?: boolean;
};

export type LiveMarksPayload = {
  doneCount: number;
  total?: number;
  score: number;
  marks?: ('hit' | 'miss')[];
  finished?: boolean;
};

export type LiveConnectionsPayload = {
  solved: number;
  mistakes: number;
  score: number;
  solvedTiers?: number[];
  done?: boolean;
};

export type LiveSpeedPayload = {
  solved: number;
  tries: number;
  end?: number | null;
  done?: boolean;
  /** Compact array of recent row mark strings (e.g. ["cypaa", "ccccc"]) for current word. */
  lastRows?: string[];
};

const BAND_CLS = ['game-band-0', 'game-band-1', 'game-band-2', 'game-band-3'];

/**
 * Shown on Ready screens when the opponent has already started playing a puzzle/word game:
 * clearly communicates that live spectating is locked until you finish (anti-spoiler!).
 */
export function LiveSpectateLockedNote({ rivalName, className }: { rivalName: string; className?: string }) {
  return (
    <div
      className={cn(
        'flex items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed border-ink/35 bg-paper-sunk/70 px-3 py-2 text-center text-xs font-bold text-ink-soft',
        className
      )}
    >
      <EyeOff className="h-3.5 w-3.5 shrink-0" />
      <span>Live spectate of {rivalName} unlocks once you finish your run.</span>
    </div>
  );
}

/**
 * Ultra-lightweight, event-driven RTDB live spectate card.
 * ONLY mount this on Waiting screens after the viewer has already finished their own run!
 */
export function LiveSpectateCard({
  playId,
  otherUid,
  otherName,
  mode,
  total,
  myScore,
  recentWords = [],
  crosswordBoard,
  className,
}: {
  playId: string;
  otherUid: string;
  otherName: string;
  mode: 'rack' | 'trail' | 'splice' | 'crossword' | 'connections' | 'flags' | 'outline' | 'quiz' | 'speed' | 'atlas' | 'etymology' | 'language' | 'phrasebook';
  total?: number;
  myScore?: number;
  /** Supplied by the viewer-filtered play API, never the public progress feed. */
  recentWords?: string[];
  crosswordBoard?: CrosswordBoard | null;
  className?: string;
}) {
  const { rtdb } = useFirebase();
  const [expanded, setExpanded] = useState(true);
  const [wordsData, setWordsData] = useState<LiveWordsPayload | null>(null);
  const [cwData, setCwData] = useState<LiveCwPayload | null>(null);
  const [connData, setConnData] = useState<LiveConnectionsPayload | null>(null);
  const [marksData, setMarksData] = useState<LiveMarksPayload | null>(null);
  const [speedData, setSpeedData] = useState<LiveSpeedPayload | null>(null);

  useEffect(() => {
    if (!rtdb || !playId || !otherUid) return;
    const node =
      mode === 'rack' || mode === 'trail' || mode === 'splice'
        ? 'words'
        : mode === 'crossword'
          ? 'cw'
          : mode === 'connections'
            ? 'connections'
            : mode === 'flags'
              ? 'flags'
              : mode === 'outline'
                ? 'outline'
                : mode === 'quiz'
                  ? 'quiz'
                  : mode === 'atlas'
                    ? 'atlas'
                    : mode === 'etymology'
                      ? 'etymology'
                      : mode === 'language'
                        ? 'language'
                        : mode === 'phrasebook'
                          ? 'phrasebook'
                          : 'speed';

    return onValue(
      ref(rtdb, `games/play_${playId}/typing/${otherUid}/${node}`),
      (snap) => {
        const val = snap.val();
        if (!val) return;
        if (node === 'words') setWordsData(val as LiveWordsPayload);
        else if (node === 'cw') setCwData(val as LiveCwPayload);
        else if (node === 'connections') setConnData(val as LiveConnectionsPayload);
        else if (node === 'speed') setSpeedData(val as LiveSpeedPayload);
        else {
          const raw = val as Record<string, unknown>;
          const doneCount = Number(raw.doneCount ?? raw.answered ?? 0);
          const score = Number(raw.score ?? 0);
          const marks = Array.isArray(raw.marks) ? (raw.marks as ('hit' | 'miss')[]) : undefined;
          setMarksData({
            doneCount,
            score,
            marks,
            finished: Boolean(raw.finished ?? raw.done),
          });
        }
      },
      () => {}
    );
  }, [rtdb, playId, otherUid, mode]);

  const liveScore =
    mode === 'rack' || mode === 'trail' || mode === 'splice'
      ? (wordsData?.score ?? null)
      : mode === 'crossword'
        ? (cwData?.score ?? null)
        : mode === 'connections'
          ? (connData?.score ?? null)
          : mode === 'speed'
            ? (speedData?.solved ?? null)
            : (marksData?.score ?? null);

  return (
    <div className={cn('overflow-hidden rounded-2xl border-2 border-ink bg-card text-left shadow-print-sm', className)}>
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="flex w-full items-center gap-2.5 border-b-2 border-ink bg-paper-sunk/80 px-3 py-2 text-left"
      >
        <ProfileFrame uid={otherUid} name={otherName} size={32} online />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-xs font-black">
            <span className="inline-flex items-center gap-1 rounded-full border border-ink bg-tomato px-1.5 py-0.5 text-[0.58rem] uppercase leading-none text-on-tomato">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-paper" />
              Live
            </span>
            <span className="truncate">{otherName}</span>
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-[0.68rem] font-bold text-ink-soft">
            <Eye className="h-3 w-3" /> Spectating in real time
          </p>
        </div>
        {liveScore !== null && (
          <span className="numeral shrink-0 rounded-lg border-[1.5px] border-ink bg-paper px-2 py-0.5 text-sm font-black text-ink">
            {liveScore.toLocaleString()}
            {mode === 'speed' ? ' solved' : ''}
          </span>
        )}
        {expanded ? <ChevronUp className="h-4 w-4 shrink-0 text-ink-soft" /> : <ChevronDown className="h-4 w-4 shrink-0 text-ink-soft" />}
      </button>

      {expanded && (
        <div className="space-y-2.5 p-3">
          {/* RACK / TRAIL / SPLICE */}
          {(mode === 'rack' || mode === 'trail' || mode === 'splice') && (
            <>
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span>{wordsData?.count ?? 0} words found</span>
                {myScore !== undefined && wordsData && (
                  <span className={cn('numeral', wordsData.score > myScore ? 'text-tomato' : 'text-kelly')}>
                    {wordsData.score > myScore
                      ? `+${(wordsData.score - myScore).toLocaleString()} ahead`
                      : wordsData.score < myScore
                        ? `${(myScore - wordsData.score).toLocaleString()} behind you`
                        : 'Tied!'}
                  </span>
                )}
              </div>
              {myScore !== undefined && wordsData && (
                <div className="h-2.5 overflow-hidden rounded-full border border-ink/20 bg-paper-sunk">
                  <div
                    className="h-full rounded-full bg-cobalt transition-[width] duration-300"
                    style={{
                      width: `${Math.min(100, myScore > 0 ? Math.round((wordsData.score / myScore) * 100) : 50)}%`,
                    }}
                  />
                </div>
              )}
              {recentWords.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {recentWords.map((w, i) => (
                    <span
                      key={`${w}-${i}`}
                      className={cn(
                        'rounded-lg border-[1.5px] border-ink px-2 py-0.5 font-display text-xs font-black uppercase animate-press-in',
                        i === recentWords.length - 1 ? 'bg-kelly text-on-kelly shadow-[1px_1px_0_var(--shadow-ink)]' : 'bg-paper text-ink'
                      )}
                    >
                      {w}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-center text-xs font-semibold text-ink-soft">Waiting for their next word…</p>
              )}
            </>
          )}

          {/* CROSSWORD MINI GRID */}
          {mode === 'crossword' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span>
                  {cwData?.solved ?? 0}/{cwData?.total ?? total ?? 0} words
                </span>
                <span className="numeral text-cobalt">{(cwData?.score ?? 0).toLocaleString()} pts</span>
              </div>
              {crosswordBoard && (
                <MiniCrosswordGrid board={crosswordBoard} solvedIds={cwData?.solvedIds ?? []} />
              )}
            </div>
          )}

          {/* CONNECTIONS BANDS */}
          {mode === 'connections' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span>{connData?.solved ?? 0}/4 headlines</span>
                <span className="flex items-center gap-1">
                  {Array.from({ length: 4 }, (_, i) => (
                    <span
                      key={i}
                      className={cn(
                        'h-2.5 w-2.5 rounded-full border border-ink',
                        i < (4 - (connData?.mistakes ?? 0)) ? 'bg-ink' : 'bg-tomato/25'
                      )}
                    />
                  ))}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[0, 1, 2, 3].map((tier) => {
                  const cracked = connData?.solvedTiers?.includes(tier) || (!connData?.solvedTiers && tier < (connData?.solved ?? 0));
                  return (
                    <div
                      key={tier}
                      className={cn(
                        'h-5 rounded-md border-[1.5px] transition-all duration-300',
                        cracked ? `${BAND_CLS[tier]} border-ink shadow-[1px_1px_0_var(--shadow-ink)]` : 'border-dashed border-ink/30 bg-paper-sunk'
                      )}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* FLAGS / OUTLINE / QUIZ / ATLAS / ETYMOLOGY / LANGUAGE PIPS */}
          {(mode === 'flags' || mode === 'outline' || mode === 'quiz' || mode === 'atlas' || mode === 'etymology' || mode === 'language' || mode === 'phrasebook') && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span>
                  {marksData?.doneCount ?? 0}/{total ?? 0} answered
                </span>
                <span className="numeral text-ink-soft">{(marksData?.score ?? 0).toLocaleString()} pts</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: Math.min(20, total ?? 0) }, (_, i) => {
                  const mark = marksData?.marks?.[i];
                  const done = i < (marksData?.doneCount ?? 0);
                  const current = i === (marksData?.doneCount ?? 0) && !marksData?.finished;
                  return (
                    <span
                      key={i}
                      className={cn(
                        'grid h-6 w-6 place-items-center rounded-md border-[1.5px] text-[0.65rem] font-black transition-all',
                        mark === 'hit'
                          ? 'border-ink bg-kelly text-on-kelly'
                          : mark === 'miss'
                            ? 'border-ink bg-tomato text-on-tomato'
                            : done
                              ? 'border-ink bg-cobalt text-on-cobalt'
                              : current
                                ? 'animate-pulse border-ink bg-sun text-on-sun'
                                : 'border-dashed border-ink/25 bg-paper-sunk text-ink-soft'
                      )}
                    >
                      {mark === 'hit' ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                      ) : mark === 'miss' ? (
                        <X className="h-3.5 w-3.5" strokeWidth={3} />
                      ) : (
                        i + 1
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* SPEED MINI WORDLE GRID */}
          {mode === 'speed' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span>{speedData?.solved ?? 0} solved</span>
                <span className="numeral text-ink-soft">{speedData?.tries ?? 0} guesses</span>
              </div>
              {speedData?.lastRows && speedData.lastRows.length > 0 ? (
                <div className="flex flex-col items-center gap-1 rounded-xl border border-ink/15 bg-paper p-2">
                  {speedData.lastRows.slice(-6).map((row, ri) => (
                    <div key={ri} className="flex gap-1">
                      {row.split('').map((ch, ci) => (
                        <span
                          key={ci}
                          className={cn(
                            'h-4 w-4 rounded-[3px] border border-ink/70',
                            ch === 'c' ? 'bg-kelly' : ch === 'p' ? 'bg-sun' : 'bg-ink/35'
                          )}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-xs font-semibold text-ink-soft">Watching their next word…</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MiniCrosswordGrid({ board, solvedIds }: { board: CrosswordBoard; solvedIds: string[] }) {
  const solvedCells = new Set<string>();
  const solvedSet = new Set(solvedIds);
  for (const e of board.entries) {
    if (!solvedSet.has(e.id)) continue;
    for (let i = 0; i < e.word.length; i++) {
      const r = e.row + (e.dir === 'down' ? i : 0);
      const c = e.col + (e.dir === 'across' ? i : 0);
      solvedCells.add(`${r},${c}`);
    }
  }
  const activeCells = new Set<string>();
  for (const e of board.entries) {
    for (let i = 0; i < e.word.length; i++) {
      const r = e.row + (e.dir === 'down' ? i : 0);
      const c = e.col + (e.dir === 'across' ? i : 0);
      activeCells.add(`${r},${c}`);
    }
  }

  return (
    <div
      className="mx-auto grid w-fit gap-[2px] rounded-lg border-2 border-ink bg-ink p-1"
      style={{ gridTemplateColumns: `repeat(${board.cols}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: board.rows * board.cols }, (_, idx) => {
        const r = Math.floor(idx / board.cols);
        const c = idx % board.cols;
        const k = `${r},${c}`;
        const open = activeCells.has(k);
        const lit = solvedCells.has(k);
        return (
          <span
            key={k}
            className={cn(
              'h-3 w-3 rounded-[2px] transition-colors duration-300',
              !open ? 'bg-ink' : lit ? 'bg-kelly' : 'bg-paper'
            )}
          />
        );
      })}
    </div>
  );
}
