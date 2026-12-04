'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Check, ChevronLeft, ChevronRight, Eye, KeyRound, Lightbulb, Sparkles } from 'lucide-react';

import { Keyboard } from '@/components/keyboard';
import { useSound } from '@/components/sound-provider';
import { entryCells, type CrosswordBoard as CrosswordBoardT, type CrosswordDir, type CrosswordEntry } from '@/lib/play/crossword';
import type { CrosswordVariant } from '@/lib/play/modes';
import type { GuessScore } from '@/lib/wordle';
import { cn } from '@/lib/utils';

interface ClueInfo {
  word: string;
  pos: string;
  defs: string[];
}

export interface CrosswordBoardProps {
  board: CrosswordBoardT;
  variant: CrosswordVariant;
  /** Entry IDs already solved by me. */
  solved: string[];
  /** Entry IDs solved by a co-op partner. */
  teamSolved: string[];
  /** Number of reveals already used this round. */
  reveals: number;
  disabled: boolean;
  onSolveWord: (entryId: string, word: string) => Promise<void>;
  onReveal: () => Promise<void>;
}

const cellKey = (r: number, c: number) => `${r},${c}`;

export function CrosswordBoard({
  board,
  variant,
  solved,
  teamSolved,
  reveals,
  disabled,
  onSolveWord,
  onReveal,
}: CrosswordBoardProps) {
  const { playCue, playSound, triggerHaptic } = useSound();
  const isCipher = variant === 'cipher';

  const allSolvedSet = useMemo(() => new Set([...solved, ...teamSolved]), [solved, teamSolved]);
  const teamOnlySet = useMemo(() => new Set(teamSolved.filter((id) => !solved.includes(id))), [solved, teamSolved]);

  // Cells belonging to each entry, and entries covering each cell.
  const { cellToEntries, entryById } = useMemo(() => {
    const map = new Map<string, CrosswordEntry[]>();
    const byId = new Map<string, CrosswordEntry>();
    for (const e of board.entries) {
      byId.set(e.id, e);
      for (const [r, c] of entryCells(e)) {
        const k = cellKey(r, c);
        const list = map.get(k) ?? [];
        list.push(e);
        map.set(k, list);
      }
    }
    return { cellToEntries: map, entryById: byId };
  }, [board.entries]);

  // Reverse cipher lookup: cipher number -> solution letter & cells
  const { cipherNumToLetter, cipherNumCells } = useMemo(() => {
    const numToLetter: Record<number, string> = {};
    const numCells: Record<number, [number, number][]> = {};
    for (const [ch, num] of Object.entries(board.cipherMap)) {
      numToLetter[num] = ch;
      numCells[num] = [];
    }
    for (let r = 0; r < board.rows; r++) {
      for (let c = 0; c < board.cols; c++) {
        const ch = board.cells[r][c];
        if (!ch) continue;
        const n = board.cipherMap[ch];
        if (n) numCells[n].push([r, c]);
      }
    }
    return { cipherNumToLetter: numToLetter, cipherNumCells: numCells };
  }, [board]);

  // Dictionary clues (only fetched in 'clues' variant).
  const [clues, setClues] = useState<Record<string, ClueInfo>>({});
  const [cluesLoading, setCluesLoading] = useState(!isCipher);
  // Which definition index (0, 1, 2) the player is viewing per entry.
  const [defIndex, setDefIndex] = useState<Record<string, number>>({});

  useEffect(() => {
    if (isCipher) return;
    let alive = true;
    setCluesLoading(true);
    const words = board.entries.map((e) => e.word);
    fetch('/api/play/definitions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ words }),
    })
      .then((r) => (r.ok ? r.json() : { clues: {} }))
      .then((data: { clues?: Record<string, ClueInfo> }) => {
        if (alive && data?.clues) setClues(data.clues);
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) setCluesLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [board.entries, isCipher]);

  // User-entered letters (clues mode: cellKey -> char; cipher mode: cipherNum -> char).
  const [gridInput, setGridInput] = useState<Record<string, string>>({});
  const [revealedCells, setRevealedCells] = useState<Set<string>>(() => new Set());
  const [cipherInput, setCipherInput] = useState<Record<number, string>>(() => {
    const init: Record<number, string> = {};
    for (const ch of board.starterLetters) {
      const n = board.cipherMap[ch];
      if (n) init[n] = ch;
    }
    return init;
  });
  const [revealedNums, setRevealedNums] = useState<Set<number>>(() => {
    const s = new Set<number>();
    for (const ch of board.starterLetters) {
      const n = board.cipherMap[ch];
      if (n) s.add(n);
    }
    return s;
  });

  // Track cells locked by solved words (my solved + co-op partner solved).
  const lockedCells = useMemo(() => {
    const set = new Set<string>(revealedCells);
    for (const id of allSolvedSet) {
      const e = entryById.get(id);
      if (!e) continue;
      for (const [r, c] of entryCells(e)) set.add(cellKey(r, c));
    }
    if (isCipher) {
      for (const n of revealedNums) {
        for (const [r, c] of cipherNumCells[n] ?? []) set.add(cellKey(r, c));
      }
    }
    return set;
  }, [allSolvedSet, entryById, revealedCells, isCipher, revealedNums, cipherNumCells]);

  // Cipher numbers that are permanently locked (starter, revealed, or part of a solved word).
  const lockedCipherNums = useMemo(() => {
    const s = new Set<number>(revealedNums);
    if (!isCipher) return s;
    for (const id of allSolvedSet) {
      const e = entryById.get(id);
      if (!e) continue;
      for (const ch of e.word) {
        const n = board.cipherMap[ch];
        if (n) s.add(n);
      }
    }
    return s;
  }, [isCipher, revealedNums, allSolvedSet, entryById, board.cipherMap]);

  // Effective displayed character at cell (r, c).
  const charAt = useCallback(
    (r: number, c: number): string => {
      const sol = board.cells[r][c];
      if (!sol) return '';
      const k = cellKey(r, c);
      if (lockedCells.has(k)) return sol;
      if (isCipher) {
        const n = board.cipherMap[sol];
        if (lockedCipherNums.has(n)) return sol;
        return cipherInput[n] ?? '';
      }
      return gridInput[k] ?? '';
    },
    [board.cells, board.cipherMap, lockedCells, isCipher, lockedCipherNums, cipherInput, gridInput]
  );

  // Active selection: cell + direction.
  const firstEntry = board.entries[0];
  const [cursor, setCursor] = useState<[number, number]>(() => [firstEntry?.row ?? 0, firstEntry?.col ?? 0]);
  const [dir, setDir] = useState<CrosswordDir>(() => firstEntry?.dir ?? 'across');

  // Animation states.
  const [justSolvedCells, setJustSolvedCells] = useState<Record<string, number>>({});
  const [wrongCells, setWrongCells] = useState<Set<string>>(() => new Set());
  const [shakeTick, setShakeTick] = useState(0);
  const [stamp, setStamp] = useState<{ id: number; text: string; tone: 'kelly' | 'sun' | 'tomato' } | null>(null);
  const [pulseNum, setPulseNum] = useState<{ num: number; tick: number } | null>(null);
  const submittingRef = useRef<Set<string>>(new Set());

  const triggerPulse = useCallback((num: number) => {
    const tick = Date.now();
    setPulseNum({ num, tick });
    window.setTimeout(() => {
      setPulseNum((cur) => (cur?.tick === tick ? null : cur));
    }, 280);
  }, []);

  const showStamp = useCallback((text: string, tone: 'kelly' | 'sun' | 'tomato' = 'kelly') => {
    const id = Date.now() + Math.random();
    setStamp({ id, text, tone });
    window.setTimeout(() => {
      setStamp((cur) => (cur?.id === id ? null : cur));
    }, 1500);
  }, []);

  // Determine the currently active entry from cursor + dir.
  const activeEntry = useMemo(() => {
    const list = cellToEntries.get(cellKey(cursor[0], cursor[1])) ?? [];
    return list.find((e) => e.dir === dir) ?? list[0] ?? board.entries[0];
  }, [cellToEntries, cursor, dir, board.entries]);

  const activeCellsSet = useMemo(() => {
    const s = new Set<string>();
    if (!activeEntry) return s;
    for (const [r, c] of entryCells(activeEntry)) s.add(cellKey(r, c));
    return s;
  }, [activeEntry]);

  // Active cipher number (in cipher mode).
  const activeCipherNum = useMemo(() => {
    if (!isCipher) return null;
    const sol = board.cells[cursor[0]]?.[cursor[1]];
    return sol ? board.cipherMap[sol] ?? null : null;
  }, [isCipher, board.cells, board.cipherMap, cursor]);

  // Jump to an entry (focusing its first empty/unlocked square).
  const focusEntry = useCallback(
    (entry: CrosswordEntry) => {
      setDir(entry.dir);
      const cells = entryCells(entry);
      const firstOpen = cells.find(([r, c]) => !lockedCells.has(cellKey(r, c)) && !charAt(r, c)) ?? cells.find(([r, c]) => !lockedCells.has(cellKey(r, c))) ?? cells[0];
      setCursor(firstOpen);
    },
    [lockedCells, charAt]
  );

  // Move to next/prev unsolved entry.
  const stepEntry = useCallback(
    (delta: 1 | -1) => {
      const list = board.entries;
      if (!list.length) return;
      const curIdx = Math.max(0, list.findIndex((e) => e.id === activeEntry?.id));
      for (let step = 1; step <= list.length; step++) {
        const cand = list[(curIdx + delta * step + list.length) % list.length];
        if (!allSolvedSet.has(cand.id)) {
          playSound('click_pallo');
          focusEntry(cand);
          return;
        }
      }
    },
    [board.entries, activeEntry, allSolvedSet, focusEntry, playSound]
  );

  // Check if any unsolved entries just became completely correct!
  const checkSolvedEntries = useCallback(
    (nextGrid: Record<string, string>, nextCipher: Record<number, string>, nextRevCells: Set<string>, nextRevNums: Set<number>) => {
      const newlySolved: CrosswordEntry[] = [];
      const evalChar = (r: number, c: number) => {
        const sol = board.cells[r][c];
        if (!sol) return '';
        const k = cellKey(r, c);
        if (lockedCells.has(k) || nextRevCells.has(k)) return sol;
        if (isCipher) {
          const n = board.cipherMap[sol];
          if (lockedCipherNums.has(n) || nextRevNums.has(n)) return sol;
          return nextCipher[n] ?? '';
        }
        return nextGrid[k] ?? '';
      };

      for (const e of board.entries) {
        if (allSolvedSet.has(e.id) || submittingRef.current.has(e.id)) continue;
        const cells = entryCells(e);
        const spelled = cells.map(([r, c]) => evalChar(r, c)).join('');
        if (spelled === e.word) {
          newlySolved.push(e);
          submittingRef.current.add(e.id);
        }
      }

      if (newlySolved.length > 0) {
        // Trigger staggered tile-flip wave across newly solved cells.
        const anim: Record<string, number> = {};
        let delay = 0;
        for (const e of newlySolved) {
          for (const [r, c] of entryCells(e)) {
            const k = cellKey(r, c);
            if (anim[k] === undefined) {
              anim[k] = delay;
              delay += 55;
            }
          }
        }
        setJustSolvedCells(anim);
        window.setTimeout(() => setJustSolvedCells({}), 900);

        const totalPts = newlySolved.reduce((sum, e) => sum + e.word.length * 200, 0);
        playCue({
          kind: 'reveal',
          marks: Array.from({ length: Math.min(5, newlySolved[0].word.length) }, () => 'correct' as const),
          staggerMs: 40,
          flipMs: 180,
        });
        triggerHaptic('success');
        showStamp(
          newlySolved.length > 1 ? `${newlySolved.length} words! +${totalPts}` : `${newlySolved[0].word.toUpperCase()} +${totalPts}`,
          'kelly'
        );

        for (const e of newlySolved) {
          void onSolveWord(e.id, e.word).finally(() => {
            submittingRef.current.delete(e.id);
          });
        }

        // Slide smoothly to the next unsolved clue if our active entry just completed.
        if (activeEntry && newlySolved.some((e) => e.id === activeEntry.id)) {
          const solvedNow = new Set([...allSolvedSet, ...newlySolved.map((e) => e.id)]);
          const next = board.entries.find((e) => !solvedNow.has(e.id));
          if (next) {
            window.setTimeout(() => focusEntry(next), 340);
          }
        }
      }
    },
    [board.cells, board.cipherMap, board.entries, lockedCells, lockedCipherNums, isCipher, allSolvedSet, playCue, triggerHaptic, showStamp, onSolveWord, activeEntry, focusEntry]
  );

  // Handle typing a letter A-Z.
  const handleLetter = useCallback(
    (rawLetter: string) => {
      if (disabled) return;
      const ch = rawLetter.toLowerCase();
      if (!/^[a-z]$/.test(ch)) return;
      setWrongCells(new Set());

      if (isCipher) {
        const sol = board.cells[cursor[0]]?.[cursor[1]];
        if (!sol) return;
        const num = board.cipherMap[sol];
        if (!num || lockedCipherNums.has(num)) {
          // Current square is locked; jump to next unlocked square in the entry if possible.
          if (activeEntry) {
            const cells = entryCells(activeEntry);
            const idx = cells.findIndex(([r, c]) => r === cursor[0] && c === cursor[1]);
            const next = cells.slice(idx + 1).find(([r, c]) => !lockedCells.has(cellKey(r, c)));
            if (next) setCursor(next);
          }
          return;
        }
        playCue({ kind: 'type', index: num % 6 });
        triggerHaptic('light');

        const nextCipher = { ...cipherInput };
        // Keep cipher 1-to-1: if another unlocked number holds `ch`, clear it.
        for (const [kStr, val] of Object.entries(nextCipher)) {
          const kNum = Number(kStr);
          if (val === ch && kNum !== num && !lockedCipherNums.has(kNum)) {
            delete nextCipher[kNum];
          }
        }
        nextCipher[num] = ch;
        setCipherInput(nextCipher);
        triggerPulse(num);

        // Advance cursor to next unlocked square in active entry.
        if (activeEntry) {
          const cells = entryCells(activeEntry);
          const idx = cells.findIndex(([r, c]) => r === cursor[0] && c === cursor[1]);
          const next = cells.slice(idx + 1).find(([r, c]) => {
            const s = board.cells[r][c];
            if (!s) return false;
            const n = board.cipherMap[s];
            return !lockedCipherNums.has(n) && !nextCipher[n];
          }) ?? cells.slice(idx + 1).find(([r, c]) => {
            const s = board.cells[r][c];
            return s ? !lockedCipherNums.has(board.cipherMap[s]) : false;
          });
          if (next) setCursor(next);
        }

        checkSolvedEntries(gridInput, nextCipher, revealedCells, revealedNums);
        return;
      }

      // Dictionary (Clues) mode:
      const k = cellKey(cursor[0], cursor[1]);
      let target = cursor;
      if (lockedCells.has(k) && activeEntry) {
        const cells = entryCells(activeEntry);
        const idx = cells.findIndex(([r, c]) => r === cursor[0] && c === cursor[1]);
        const nextOpen = cells.slice(idx + 1).find(([r, c]) => !lockedCells.has(cellKey(r, c)));
        if (!nextOpen) return;
        target = nextOpen;
      }
      const tk = cellKey(target[0], target[1]);
      if (lockedCells.has(tk)) return;

      playCue({ kind: 'type', index: (target[0] + target[1]) % 6 });
      triggerHaptic('light');
      const nextGrid = { ...gridInput, [tk]: ch };
      setGridInput(nextGrid);

      // Advance along active entry.
      if (activeEntry) {
        const cells = entryCells(activeEntry);
        const idx = cells.findIndex(([r, c]) => r === target[0] && c === target[1]);
        const nextOpen =
          cells.slice(idx + 1).find(([r, c]) => !lockedCells.has(cellKey(r, c)) && !nextGrid[cellKey(r, c)]) ??
          cells.slice(idx + 1).find(([r, c]) => !lockedCells.has(cellKey(r, c)));
        if (nextOpen) setCursor(nextOpen);
      }

      checkSolvedEntries(nextGrid, cipherInput, revealedCells, revealedNums);
    },
    [disabled, isCipher, board.cells, board.cipherMap, cursor, lockedCipherNums, activeEntry, playCue, triggerHaptic, cipherInput, gridInput, revealedCells, revealedNums, lockedCells, checkSolvedEntries]
  );

  // Handle Backspace.
  const handleBackspace = useCallback(() => {
    if (disabled) return;
    setWrongCells(new Set());

    if (isCipher) {
      const sol = board.cells[cursor[0]]?.[cursor[1]];
      const num = sol ? board.cipherMap[sol] : null;
      if (num && !lockedCipherNums.has(num) && cipherInput[num]) {
        playCue({ kind: 'erase' });
        const nextCipher = { ...cipherInput };
        delete nextCipher[num];
        setCipherInput(nextCipher);
        return;
      }
      if (activeEntry) {
        const cells = entryCells(activeEntry);
        const idx = cells.findIndex(([r, c]) => r === cursor[0] && c === cursor[1]);
        const prev = [...cells.slice(0, idx)].reverse().find(([r, c]) => {
          const s = board.cells[r][c];
          return s ? !lockedCipherNums.has(board.cipherMap[s]) : false;
        });
        if (prev) {
          playCue({ kind: 'erase' });
          setCursor(prev);
        }
      }
      return;
    }

    const k = cellKey(cursor[0], cursor[1]);
    if (!lockedCells.has(k) && gridInput[k]) {
      playCue({ kind: 'erase' });
      const nextGrid = { ...gridInput };
      delete nextGrid[k];
      setGridInput(nextGrid);
      return;
    }
    if (activeEntry) {
      const cells = entryCells(activeEntry);
      const idx = cells.findIndex(([r, c]) => r === cursor[0] && c === cursor[1]);
      const prev = [...cells.slice(0, idx)].reverse().find(([r, c]) => !lockedCells.has(cellKey(r, c)));
      if (prev) {
        playCue({ kind: 'erase' });
        const pk = cellKey(prev[0], prev[1]);
        setCursor(prev);
        if (gridInput[pk]) {
          const nextGrid = { ...gridInput };
          delete nextGrid[pk];
          setGridInput(nextGrid);
        }
      }
    }
  }, [disabled, isCipher, board.cells, board.cipherMap, cursor, lockedCipherNums, cipherInput, activeEntry, lockedCells, gridInput, playCue]);

  // Handle Enter: check the active word (or jump to next unsolved word if already solved).
  const handleEnter = useCallback(() => {
    if (disabled || !activeEntry) return;
    if (allSolvedSet.has(activeEntry.id)) {
      stepEntry(1);
      return;
    }
    const cells = entryCells(activeEntry);
    const wrong = new Set<string>();
    let filled = 0;
    for (let i = 0; i < cells.length; i++) {
      const [r, c] = cells[i];
      const ch = charAt(r, c);
      if (ch) filled++;
      if (ch && ch !== activeEntry.word[i]) wrong.add(cellKey(r, c));
    }
    if (filled < cells.length) {
      stepEntry(1);
      return;
    }
    if (wrong.size > 0) {
      playCue({ kind: 'invalid' });
      triggerHaptic('warning');
      setWrongCells(wrong);
      setShakeTick((s) => s + 1);
      showStamp(wrong.size === 1 ? 'One letter off' : `${wrong.size} letters off`, 'tomato');
    } else {
      checkSolvedEntries(gridInput, cipherInput, revealedCells, revealedNums);
    }
  }, [disabled, activeEntry, allSolvedSet, stepEntry, charAt, playCue, triggerHaptic, showStamp, checkSolvedEntries, gridInput, cipherInput, revealedCells, revealedNums]);

  // Handle revealing the current cell (clues mode) or current cipher number (cipher mode).
  const handleReveal = useCallback(async () => {
    if (disabled) return;
    if (isCipher) {
      // Pick active unlocked number, or first unlocked number on the board.
      let num = activeCipherNum && !lockedCipherNums.has(activeCipherNum) ? activeCipherNum : null;
      if (!num) {
        for (const n of Object.values(board.cipherMap)) {
          if (!lockedCipherNums.has(n)) {
            num = n;
            break;
          }
        }
      }
      if (!num) return;
      const letter = cipherNumToLetter[num];
      if (!letter) return;
      const nextRevNums = new Set(revealedNums);
      nextRevNums.add(num);
      const nextCipher = { ...cipherInput, [num]: letter };
      // Clear duplicate if user had assigned `letter` to another unlocked number.
      for (const [kStr, val] of Object.entries(nextCipher)) {
        const kNum = Number(kStr);
        if (val === letter && kNum !== num && !lockedCipherNums.has(kNum)) {
          delete nextCipher[kNum];
        }
      }
      setRevealedNums(nextRevNums);
      setCipherInput(nextCipher);
      triggerPulse(num);
      playSound('success_orange');
      showStamp(`#${num} = ${letter.toUpperCase()} (-150)`, 'sun');
      await onReveal();
      checkSolvedEntries(gridInput, nextCipher, revealedCells, nextRevNums);
      return;
    }

    // Clues mode: reveal cursor cell if unlocked, else first unlocked cell in active entry.
    let target: [number, number] | null = !lockedCells.has(cellKey(cursor[0], cursor[1])) ? cursor : null;
    if (!target && activeEntry) {
      target = entryCells(activeEntry).find(([r, c]) => !lockedCells.has(cellKey(r, c))) ?? null;
    }
    if (!target) {
      for (const e of board.entries) {
        const open = entryCells(e).find(([r, c]) => !lockedCells.has(cellKey(r, c)));
        if (open) {
          target = open;
          break;
        }
      }
    }
    if (!target) return;
    const tk = cellKey(target[0], target[1]);
    const sol = board.cells[target[0]][target[1]];
    if (!sol) return;
    const nextRevCells = new Set(revealedCells);
    nextRevCells.add(tk);
    const nextGrid = { ...gridInput, [tk]: sol };
    setRevealedCells(nextRevCells);
    setGridInput(nextGrid);
    setWrongCells((prev) => {
      const copy = new Set(prev);
      copy.delete(tk);
      return copy;
    });
    playSound('success_orange');
    showStamp(`Revealed ${sol.toUpperCase()} (-150)`, 'sun');
    await onReveal();
    checkSolvedEntries(nextGrid, cipherInput, nextRevCells, revealedNums);
  }, [disabled, isCipher, activeCipherNum, lockedCipherNums, board.cipherMap, board.cells, board.entries, cipherNumToLetter, revealedNums, cipherInput, playSound, showStamp, onReveal, checkSolvedEntries, gridInput, revealedCells, lockedCells, cursor, activeEntry]);

  // Tap a square on the grid.
  const onCellTap = useCallback(
    (r: number, c: number) => {
      if (disabled || !board.cells[r][c]) return;
      const entriesHere = cellToEntries.get(cellKey(r, c)) ?? [];
      if (r === cursor[0] && c === cursor[1] && entriesHere.length > 1) {
        playSound('click_pallo');
        setDir((d) => (d === 'across' ? 'down' : 'across'));
        return;
      }
      playSound('tap');
      setCursor([r, c]);
      if (!entriesHere.some((e) => e.dir === dir) && entriesHere[0]) {
        setDir(entriesHere[0].dir);
      }
    },
    [disabled, board.cells, cellToEntries, cursor, dir, playSound]
  );

  // Physical keyboard support.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabled || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (/^[a-z]$/i.test(e.key)) {
        e.preventDefault();
        handleLetter(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleEnter();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        stepEntry(e.shiftKey ? -1 : 1);
      } else if (e.key === ' ') {
        e.preventDefault();
        const entriesHere = cellToEntries.get(cellKey(cursor[0], cursor[1])) ?? [];
        if (entriesHere.length > 1) setDir((d) => (d === 'across' ? 'down' : 'across'));
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const dr = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        const dc = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        let nr = cursor[0] + dr;
        let nc = cursor[1] + dc;
        while (nr >= 0 && nr < board.rows && nc >= 0 && nc < board.cols) {
          if (board.cells[nr][nc]) {
            setCursor([nr, nc]);
            if (dr !== 0 && (cellToEntries.get(cellKey(nr, nc)) ?? []).some((x) => x.dir === 'down')) setDir('down');
            if (dc !== 0 && (cellToEntries.get(cellKey(nr, nc)) ?? []).some((x) => x.dir === 'across')) setDir('across');
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disabled, handleLetter, handleBackspace, handleEnter, stepEntry, cellToEntries, cursor, board.rows, board.cols, board.cells]);

  // Keyboard visual hints: in Cipher mode, show decoded letters green and currently assigned letters yellow!
  const keyboardHints = useMemo<Record<string, GuessScore>>(() => {
    const out: Record<string, GuessScore> = {};
    if (isCipher) {
      for (const n of lockedCipherNums) {
        const ch = cipherNumToLetter[n];
        if (ch) out[ch] = 'correct';
      }
      for (const [kStr, ch] of Object.entries(cipherInput)) {
        if (!lockedCipherNums.has(Number(kStr)) && ch && !out[ch]) {
          out[ch] = 'present';
        }
      }
    }
    return out;
  }, [isCipher, lockedCipherNums, cipherNumToLetter, cipherInput]);

  // Active clue definition & progressive 2nd/3rd definition state.
  const activeClue = activeEntry ? clues[activeEntry.word] : undefined;
  const activeDefs = activeClue?.defs ?? [];
  const curDefIdx = activeEntry ? Math.min(defIndex[activeEntry.id] ?? 0, Math.max(0, activeDefs.length - 1)) : 0;
  // How many crossing letters of the active entry are already locked/solved (auto-highlights extra hints!).
  const crossingSolvedCount = useMemo(() => {
    if (!activeEntry || allSolvedSet.has(activeEntry.id)) return 0;
    return entryCells(activeEntry).filter(([r, c]) => lockedCells.has(cellKey(r, c))).length;
  }, [activeEntry, allSolvedSet, lockedCells]);

  const cycleDef = () => {
    if (!activeEntry || activeDefs.length <= 1) return;
    playSound('pop_tap');
    setDefIndex((prev) => ({ ...prev, [activeEntry.id]: ((prev[activeEntry.id] ?? 0) + 1) % activeDefs.length }));
  };

  const solvedCount = allSolvedSet.size;
  const totalWords = board.entries.length;
  const acrossEntries = useMemo(() => board.entries.filter((e) => e.dir === 'across'), [board.entries]);
  const downEntries = useMemo(() => board.entries.filter((e) => e.dir === 'down'), [board.entries]);

  return (
    <div className="flex flex-col items-center gap-3 pb-4">
      {/* Progress & floating stamp row */}
      <div className="relative flex w-full max-w-md items-center justify-between gap-2 text-xs font-bold">
        <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-card px-2.5 py-1">
          <span className="numeral text-sm font-black">{solvedCount}/{totalWords}</span>
          <span className="text-ink-soft">words</span>
        </span>
        {stamp && (
          <span
            key={stamp.id}
            className={cn(
              'animate-stamp-in rounded-md border-2 border-ink px-2.5 py-0.5 font-display text-sm font-black shadow-print-sm',
              stamp.tone === 'kelly' && 'bg-kelly text-on-kelly',
              stamp.tone === 'sun' && 'bg-sun text-on-sun',
              stamp.tone === 'tomato' && 'bg-tomato text-on-tomato'
            )}
          >
            {stamp.text}
          </span>
        )}
        <button
          type="button"
          onClick={() => void handleReveal()}
          disabled={disabled || solvedCount >= totalWords}
          className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-card px-2.5 py-1 text-xs font-bold transition-colors hover:bg-sun hover:text-on-sun disabled:opacity-40"
          title={isCipher ? 'Decode this number (-150 pts)' : 'Reveal this letter (-150 pts)'}
        >
          <Eye className="h-3.5 w-3.5" />
          {isCipher && activeCipherNum ? `Decode #${activeCipherNum}` : 'Reveal'}
          <span className="text-ink-soft">· {reveals}</span>
        </button>
      </div>

      {/* Clue Ribbon (Dictionary) OR Cipher Bar (Codeword) */}
      {isCipher ? (
        <div className="sheet-flat flex w-full max-w-md items-center gap-3 bg-card px-3.5 py-2.5 shadow-print-sm">
          <span
            className={cn(
              'grid h-10 w-10 shrink-0 place-items-center rounded-md border-2 border-ink font-display text-lg font-black',
              activeCipherNum && lockedCipherNums.has(activeCipherNum) ? 'bg-kelly text-on-kelly' : 'bg-sun text-on-sun'
            )}
          >
            {activeCipherNum ? `#${activeCipherNum}` : '#'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-sm font-extrabold leading-tight">
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-cobalt" />
              {activeCipherNum && lockedCipherNums.has(activeCipherNum)
                ? `Number ${activeCipherNum} is locked as ${cipherNumToLetter[activeCipherNum]?.toUpperCase()}`
                : activeCipherNum
                  ? `Type a letter for all ${(cipherNumCells[activeCipherNum] ?? []).length} squares marked #${activeCipherNum}`
                  : 'Pick any numbered square'}
            </p>
            <p className="mt-0.5 text-xs text-ink-soft">
              {Object.keys(board.cipherMap).length - lockedCipherNums.size} numbers left to crack · no clues needed
            </p>
          </div>
          <div className="flex shrink-0 gap-1">
            <button
              type="button"
              onClick={() => stepEntry(-1)}
              className="grid h-8 w-8 place-items-center rounded-md border-[1.5px] border-ink bg-paper hover:bg-ink/[0.06]"
              aria-label="Previous word"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => stepEntry(1)}
              className="grid h-8 w-8 place-items-center rounded-md border-[1.5px] border-ink bg-paper hover:bg-ink/[0.06]"
              aria-label="Next word"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="sheet-flat w-full max-w-md overflow-hidden border-2 border-ink bg-card shadow-print-sm">
          <div className="flex items-center justify-between gap-2 border-b-[1.5px] border-ink/20 bg-cobalt px-3 py-1.5 text-on-cobalt">
            <button
              type="button"
              onClick={() => stepEntry(-1)}
              className="grid h-7 w-7 place-items-center rounded hover:bg-paper/20"
              aria-label="Previous clue"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-center">
              <span className="font-display text-sm font-black">
                {activeEntry ? `${activeEntry.num} ${activeEntry.dir === 'across' ? 'Across' : 'Down'}` : ''}
              </span>
              {activeClue?.pos && (
                <span className="rounded bg-paper/20 px-1.5 py-0.5 text-[0.65rem] font-bold italic">{activeClue.pos}</span>
              )}
              {activeEntry && (
                <span className="text-xs font-bold opacity-85">({activeEntry.word.length})</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => stepEntry(1)}
              className="grid h-7 w-7 place-items-center rounded hover:bg-paper/20"
              aria-label="Next clue"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="px-3.5 py-2.5">
            {cluesLoading && !activeDefs.length ? (
              <div className="h-5 w-4/5 animate-pulse rounded bg-ink/10" />
            ) : (
              <p key={`${activeEntry?.id}-${curDefIdx}`} className="animate-press-in text-[0.92rem] font-semibold leading-snug text-ink">
                {activeDefs[curDefIdx] ?? 'Loading clue…'}
              </p>
            )}
            <div className="mt-2 flex items-center justify-between gap-2">
              {activeDefs.length > 1 ? (
                <button
                  type="button"
                  onClick={cycleDef}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink px-2.5 py-0.5 text-xs font-bold transition-colors',
                    crossingSolvedCount > 0 && curDefIdx === 0
                      ? 'bg-sun text-on-sun'
                      : 'bg-paper text-ink hover:bg-sun/40'
                  )}
                >
                  {crossingSolvedCount > 0 && curDefIdx === 0 ? (
                    <Sparkles className="h-3 w-3" />
                  ) : (
                    <Lightbulb className="h-3 w-3" />
                  )}
                  {curDefIdx + 1 < activeDefs.length
                    ? `Try def ${curDefIdx + 2} of ${activeDefs.length}`
                    : `Back to def 1`}
                </button>
              ) : (
                <span className="text-[0.72rem] text-ink-soft">Tap the active square to flip Across / Down</span>
              )}
              {activeDefs.length > 1 && (
                <span className="flex items-center gap-1" aria-label={`Definition ${curDefIdx + 1} of ${activeDefs.length}`}>
                  {activeDefs.map((_, i) => (
                    <span
                      key={i}
                      className={cn('h-1.5 w-1.5 rounded-full transition-colors', i === curDefIdx ? 'bg-cobalt' : 'bg-ink/25')}
                    />
                  ))}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* The Crossword Grid */}
      <div
        key={shakeTick}
        className={cn(
          'board-paper relative w-full max-w-[min(100%,23.5rem)] rounded-xl border-2 border-ink bg-ink p-1.5 shadow-print',
          shakeTick > 0 && 'animate-[row-shake_380ms_ease-in-out]'
        )}
        role="grid"
        aria-label="Crossword grid"
      >
        <div
          className="grid gap-[3px]"
          style={{ gridTemplateColumns: `repeat(${board.cols}, minmax(0, 1fr))` }}
        >
          {board.cells.map((row, r) =>
            row.map((sol, c) => {
              const k = cellKey(r, c);
              if (!sol) {
                return <div key={k} className="aspect-square rounded-[4px] bg-ink" aria-hidden />;
              }
              const ch = charAt(r, c);
              const isCursor = cursor[0] === r && cursor[1] === c;
              const isInWord = activeCellsSet.has(k);
              const num = isCipher ? board.cipherMap[sol] : board.cellNumbers[k];
              const sameCipher = isCipher && activeCipherNum !== null && num === activeCipherNum;
              const isLocked = lockedCells.has(k);
              const isRevealed = revealedCells.has(k) || (isCipher && Boolean(num && revealedNums.has(num)));
              const isTeamCell =
                !isRevealed &&
                (cellToEntries.get(k) ?? []).some((e) => teamOnlySet.has(e.id)) &&
                !(cellToEntries.get(k) ?? []).some((e) => solved.includes(e.id));
              const isWrong = wrongCells.has(k);
              const flipDelay = justSolvedCells[k];
              const boing = isCipher && pulseNum && pulseNum.num === num;

              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => onCellTap(r, c)}
                  aria-label={`Row ${r + 1} column ${c + 1}${num ? `, number ${num}` : ''}${ch ? `, letter ${ch.toUpperCase()}` : ', empty'}`}
                  className={cn(
                    'relative flex aspect-square select-none items-center justify-center rounded-[5px] border-2 font-display text-[clamp(1.05rem,4.8vw,1.5rem)] font-black uppercase leading-none transition-[background-color,border-color,transform] duration-100 touch-manipulation',
                    isLocked && !isRevealed && !isTeamCell && 'border-ink/40 bg-kelly text-on-kelly',
                    isLocked && isTeamCell && 'border-ink/40 bg-cobalt text-on-cobalt',
                    isLocked && isRevealed && 'border-ink/40 bg-sun/85 text-on-sun',
                    !isLocked && !isCursor && !sameCipher && !isInWord && 'border-ink/25 bg-card text-ink',
                    !isLocked && isInWord && !isCursor && !sameCipher && 'border-cobalt/60 bg-cobalt/15 text-ink',
                    !isLocked && sameCipher && !isCursor && 'border-ink bg-sun/55 text-ink',
                    isCursor && 'z-10 scale-[1.04] border-ink ring-2 ring-pink ring-offset-1 ring-offset-ink',
                    isCursor && !isLocked && 'bg-sun text-on-sun',
                    isWrong && 'border-tomato bg-tomato/20 text-tomato',
                    flipDelay !== undefined && 'animate-[tile-flip_420ms_ease-out_both]',
                    boing && !isLocked && 'animate-[tile-boing_260ms_ease-out]'
                  )}
                  style={flipDelay !== undefined ? ({ animationDelay: `${flipDelay}ms` } as CSSProperties) : undefined}
                >
                  {num !== undefined && (
                    <span
                      className={cn(
                        'pointer-events-none absolute left-[3px] top-[2px] font-sans text-[0.55rem] font-extrabold leading-none tabular-nums sm:text-[0.62rem]',
                        isLocked ? 'opacity-75' : 'text-ink/60'
                      )}
                    >
                      {num}
                    </span>
                  )}
                  <span className="translate-y-[2px]">{ch}</span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* On-screen Keyboard */}
      <div className="mt-1 w-full max-w-md">
        <Keyboard
          hints={keyboardHints}
          onLetter={handleLetter}
          onBackspace={handleBackspace}
          onEnter={handleEnter}
          disabled={disabled}
          enterReady={Boolean(activeEntry && !allSolvedSet.has(activeEntry.id))}
        />
      </div>

      {/* Compact Clues Index (Dictionary mode) */}
      {!isCipher && (
        <div className="mt-1 grid w-full max-w-md gap-3 sm:grid-cols-2">
          {[
            { label: 'Across', list: acrossEntries },
            { label: 'Down', list: downEntries },
          ].map(({ label, list }) => (
            <div key={label} className="sheet-flat p-2.5">
              <p className="border-b-[1.5px] border-ink/20 pb-1 font-display text-sm font-black">{label}</p>
              <ul className="mt-1.5 space-y-1">
                {list.map((e) => {
                  const done = allSolvedSet.has(e.id);
                  const active = activeEntry?.id === e.id;
                  const info = clues[e.word];
                  const idx = Math.min(defIndex[e.id] ?? 0, Math.max(0, (info?.defs.length ?? 1) - 1));
                  return (
                    <li key={e.id}>
                      <button
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          focusEntry(e);
                        }}
                        className={cn(
                          'flex w-full items-start gap-1.5 rounded px-1.5 py-1 text-left text-xs leading-snug transition-colors',
                          active ? 'bg-cobalt text-on-cobalt font-bold' : 'hover:bg-ink/[0.06]',
                          done && !active && 'text-ink-soft line-through decoration-ink/35'
                        )}
                      >
                        <span className="numeral shrink-0 font-black">{e.num}.</span>
                        <span className="min-w-0 flex-1">{info?.defs[idx] ?? '…'}</span>
                        {done && <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-kelly" strokeWidth={3} />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
