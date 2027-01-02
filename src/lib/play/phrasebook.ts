/**
 * Phrasebook — Curated Greek & Spanish Linguistic Learning Engine.
 * Supports 3 CEFR tiers ('starter' A1, 'everyday' A2–B1, 'fluent' B2–C1),
 * 5 exercise types ('cloze', 'word_meaning', 'sentence_meaning', 'synonyms',
 * 'translate_type'), variety-wave dealing, forgiving accent/Greeklish/typo
 * grading, synonym pair verification, scoring, and deterministic bot runs.
 */
import { rng } from './engine';
import {
  PHRASEBOOK_BY_ID,
  PHRASEBOOK_EXERCISES,
  phrasebookAudioUrl,
  type PhraseExercise,
  type PhraseExerciseKind,
  type PhraseFocus,
  type PhraseLang,
  type PhraseLangFilter,
  type PhraseTier,
} from './phrasebook-data';
import type { BotLevel } from './modes';
import {
  PHRASEBOOK_FOCUS_OPTIONS,
  PHRASEBOOK_LANGUAGES,
  PHRASEBOOK_RULES,
  PHRASEBOOK_TIERS,
} from './options';

export {
  PHRASEBOOK_BY_ID,
  PHRASEBOOK_EXERCISES,
  PHRASEBOOK_FOCUS_OPTIONS,
  PHRASEBOOK_LANGUAGES,
  PHRASEBOOK_RULES,
  PHRASEBOOK_TIERS,
  phrasebookAudioUrl,
};
export type {
  PhraseExercise,
  PhraseExerciseKind,
  PhraseFocus,
  PhraseLang,
  PhraseLangFilter,
  PhraseTier,
};

export const PHRASEBOOK_SKIP_TOKEN = '__skip__';
export const PHRASEBOOK_HINT_PENALTY = 45;

export const PHRASEBOOK_ALL_KINDS: readonly PhraseExerciseKind[] = [
  'cloze',
  'word_meaning',
  'sentence_meaning',
  'synonyms',
  'translate_type',
] as const;

export interface PhrasebookSetup {
  lang: PhraseLangFilter;
  tier: PhraseTier;
  focus: PhraseFocus;
  count: 6 | 10;
}

export type PhrasebookGradeQuality =
  | 'exact'
  | 'accent'
  | 'romanized'
  | 'typo'
  | 'wrong'
  | 'skipped';

export interface PhrasebookAnswerLog {
  exerciseId: string;
  lang: PhraseLang;
  kind: PhraseExerciseKind;
  tier: PhraseTier;
  guess: string;
  correct: boolean;
  quality: PhrasebookGradeQuality;
  tip?: string;
  hintUsed: boolean;
  mistakes?: number;
  elapsedMs: number;
  points: number;
  skipped?: boolean;
}

const VALID_FOCUS = new Set<PhraseFocus>([
  'all',
  'cloze',
  'word_meaning',
  'sentence_meaning',
  'synonyms',
  'translate_type',
]);

export function cleanPhrasebookSetup(raw: unknown): PhrasebookSetup {
  const o = raw && typeof raw === 'object' ? (raw as Partial<PhrasebookSetup>) : {};
  const lang: PhraseLangFilter = o.lang === 'el' || o.lang === 'es' ? o.lang : 'both';
  const tier: PhraseTier =
    o.tier === 'everyday' || o.tier === 'fluent' ? o.tier : 'starter';
  const focus: PhraseFocus =
    typeof o.focus === 'string' && VALID_FOCUS.has(o.focus as PhraseFocus)
      ? (o.focus as PhraseFocus)
      : 'all';
  const count: 6 | 10 = Number(o.count) === 10 ? 10 : 6;
  return { lang, tier, focus, count };
}

function seededShuffle<T>(items: readonly T[], r: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function adjacentTiers(tier: PhraseTier): PhraseTier[] {
  if (tier === 'starter') return ['starter', 'everyday', 'fluent'];
  if (tier === 'everyday') return ['everyday', 'starter', 'fluent'];
  return ['fluent', 'everyday', 'starter'];
}

/**
 * Deals a balanced Phrasebook lesson deck:
 *  - `focus === 'all'`: cycles in variety waves across all 5 exercise kinds so every
 *    6-card lesson hits all 5 kinds at least once with zero back-to-back repeats,
 *    and alternates Greek/Spanish smoothly when `lang === 'both'`.
 *  - Focused mode: pulls from selected tier first and extends seamlessly to adjacent
 *    tiers if `count` exceeds a single tier's 5-per-language pool.
 */
export function buildPhrasebookDeck(
  seed: string,
  lang: PhraseLangFilter,
  tier: PhraseTier,
  focus: PhraseFocus,
  count: number
): PhraseExercise[] {
  const r = rng(`phrasebook:${seed}:${lang}:${tier}:${focus}:${count}`);
  const target = Math.max(1, Math.min(30, Math.round(count)));
  const matchesLang = (ex: PhraseExercise) => lang === 'both' || ex.lang === lang;

  if (focus !== 'all') {
    const picked: PhraseExercise[] = [];
    const used = new Set<string>();
    for (const t of adjacentTiers(tier)) {
      const pool = seededShuffle(
        PHRASEBOOK_EXERCISES.filter((ex) => matchesLang(ex) && ex.tier === t && ex.kind === focus),
        r
      );
      if (lang === 'both') {
        const el = pool.filter((e) => e.lang === 'el');
        const es = pool.filter((e) => e.lang === 'es');
        const startEl = r() < 0.5;
        let i = 0;
        let j = 0;
        while ((i < el.length || j < es.length) && picked.length < target) {
          const takeEl = (picked.length % 2 === 0 ? startEl : !startEl)
            ? i < el.length
            : j >= es.length;
          const next = takeEl ? el[i++] : es[j++];
          if (next && !used.has(next.id)) {
            used.add(next.id);
            picked.push(next);
          }
        }
      } else {
        for (const ex of pool) {
          if (picked.length >= target) break;
          if (!used.has(ex.id)) {
            used.add(ex.id);
            picked.push(ex);
          }
        }
      }
      if (picked.length >= target) break;
    }
    return picked;
  }

  // Variety-wave dealing across all 5 exercise kinds
  const queues = new Map<PhraseExerciseKind, PhraseExercise[]>();
  const tierOrder = adjacentTiers(tier);

  for (const kind of PHRASEBOOK_ALL_KINDS) {
    const items: PhraseExercise[] = [];
    for (const t of tierOrder) {
      const el = seededShuffle(
        PHRASEBOOK_EXERCISES.filter((e) => e.tier === t && e.kind === kind && e.lang === 'el'),
        r
      );
      const es = seededShuffle(
        PHRASEBOOK_EXERCISES.filter((e) => e.tier === t && e.kind === kind && e.lang === 'es'),
        r
      );
      if (lang === 'el') items.push(...el);
      else if (lang === 'es') items.push(...es);
      else {
        const startEl = r() < 0.5;
        const max = Math.max(el.length, es.length);
        for (let k = 0; k < max; k++) {
          if (startEl) {
            if (el[k]) items.push(el[k]);
            if (es[k]) items.push(es[k]);
          } else {
            if (es[k]) items.push(es[k]);
            if (el[k]) items.push(el[k]);
          }
        }
      }
    }
    queues.set(kind, items);
  }

  const deck: PhraseExercise[] = [];
  const used = new Set<string>();
  let lastKind: PhraseExerciseKind | null = null;
  let lastLang: PhraseLang | null = null;

  while (deck.length < target) {
    let wave = seededShuffle([...PHRASEBOOK_ALL_KINDS], r).filter(
      (k) => (queues.get(k)?.length ?? 0) > 0
    );
    if (wave.length === 0) break;
    if (wave.length > 1 && wave[0] === lastKind) {
      [wave[0], wave[1]] = [wave[1], wave[0]];
    }
    // Keep a pleasant rhythm: prefer starting with cloze/word_meaning over translate_type on card 0
    if (deck.length === 0 && wave[0] === 'translate_type' && wave.length > 1) {
      wave = [...wave.slice(1), wave[0]];
    }

    for (const kind of wave) {
      if (deck.length >= target) break;
      const q = queues.get(kind)!;
      // In bilingual mode, try to pick the opposite language from the previous card
      let pickIdx = 0;
      if (lang === 'both' && lastLang) {
        const alt = q.findIndex((ex) => ex.lang !== lastLang && !used.has(ex.id));
        if (alt >= 0) pickIdx = alt;
      }
      const [candidate] = q.splice(pickIdx, 1);
      if (candidate && !used.has(candidate.id)) {
        used.add(candidate.id);
        deck.push(candidate);
        lastKind = kind;
        lastLang = candidate.lang;
      }
    }
  }

  return deck;
}

/**
 * Deterministic 6-card Daily Lesson escalating smoothly:
 *   2 starter → 2 everyday → 2 fluent, covering all 5 exercise kinds.
 */
export function dailyPhrasebookDeck(
  dateIso: string,
  lang: PhraseLangFilter = 'both'
): PhraseExercise[] {
  const seed = `phrasebook-daily:${dateIso}:${lang}`;
  const r = rng(seed);
  const deck: PhraseExercise[] = [];
  const used = new Set<string>();
  const kindOrder = seededShuffle([...PHRASEBOOK_ALL_KINDS], r);
  // 6 cards = all 5 kinds + 1 bonus from the front of the shuffled list
  const slots: { tier: PhraseTier; kind: PhraseExerciseKind }[] = [
    { tier: 'starter', kind: kindOrder[0] },
    { tier: 'starter', kind: kindOrder[1] },
    { tier: 'everyday', kind: kindOrder[2] },
    { tier: 'everyday', kind: kindOrder[3] },
    { tier: 'fluent', kind: kindOrder[4] },
    { tier: 'fluent', kind: kindOrder[0] === 'translate_type' ? kindOrder[1] : kindOrder[0] },
  ];

  // Ensure translate_type doesn't open card 0
  if (slots[0].kind === 'translate_type') {
    const swap = slots[1];
    slots[1] = slots[0];
    slots[0] = swap;
  }

  let lastLang: PhraseLang | null = null;
  for (const slot of slots) {
    let pool = PHRASEBOOK_EXERCISES.filter(
      (ex) =>
        !used.has(ex.id) &&
        ex.tier === slot.tier &&
        ex.kind === slot.kind &&
        (lang === 'both' || ex.lang === lang)
    );
    if (lang === 'both' && lastLang) {
      const alt = pool.filter((ex) => ex.lang !== lastLang);
      if (alt.length > 0) pool = alt;
    }
    const chosen = pool[Math.floor(r() * pool.length)];
    if (chosen) {
      used.add(chosen.id);
      deck.push(chosen);
      lastLang = chosen.lang;
    }
  }
  return deck;
}

/* ── Deterministic choice / tile / synonym column helpers ──────────────── */

export function phrasebookChoicesFor(
  ex: PhraseExercise,
  seed: string,
  index: number
): string[] {
  const r = rng(`pb-choices:${seed}:${index}:${ex.id}`);
  if (ex.kind === 'cloze' || ex.kind === 'word_meaning') {
    return seededShuffle([ex.answer, ...ex.distractors], r);
  }
  if (ex.kind === 'sentence_meaning' && ex.style === 'nuance' && ex.distractors) {
    return seededShuffle([ex.answer, ...ex.distractors], r);
  }
  return [];
}

export interface TileBankItem {
  uid: string;
  text: string;
}

export function phrasebookTileBankFor(
  ex: PhraseExercise,
  seed: string,
  index: number
): TileBankItem[] {
  if (ex.kind !== 'sentence_meaning' || ex.style !== 'tiles' || !ex.answerTokens) {
    return [];
  }
  const r = rng(`pb-tiles:${seed}:${index}:${ex.id}`);
  const allTokens = [...ex.answerTokens, ...(ex.distractorTokens ?? [])];
  const items: TileBankItem[] = allTokens.map((text, i) => ({
    uid: `${ex.id}-t-${i}`,
    text,
  }));
  return seededShuffle(items, r);
}

export interface SynonymChip {
  idx: number;
  text: string;
  phonetic?: string;
}

export function phrasebookSynonymColumnsFor(
  ex: PhraseExercise,
  seed: string,
  index: number
): { left: SynonymChip[]; right: SynonymChip[] } {
  if (ex.kind !== 'synonyms') return { left: [], right: [] };
  const r = rng(`pb-syn:${seed}:${index}:${ex.id}`);
  const left = seededShuffle(
    ex.pairs.map((p, idx) => ({ idx, text: p.left, phonetic: p.leftPhonetic })),
    r
  );
  let right = seededShuffle(
    ex.pairs.map((p, idx) => ({ idx, text: p.right, phonetic: p.rightPhonetic })),
    r
  );
  // Avoid accidentally putting all 4 pairs straight across from each other
  if (right.every((item, pos) => item.idx === left[pos]?.idx) && right.length > 1) {
    right = [...right.slice(1), right[0]];
  }
  return { left, right };
}

export function encodeSynonymSubmission(
  pairs: [number, number][],
  mistakes: number
): string {
  const sorted = [...pairs].sort((a, b) => a[0] - b[0]);
  const body = sorted.map(([l, r]) => `${l}=${r}`).join('|');
  return `syn:${body};m=${Math.max(0, Math.round(mistakes))}`;
}

export function decodeSynonymSubmission(raw: string): {
  pairs: [number, number][];
  mistakes: number;
} | null {
  const m = raw.trim().match(/^syn:([0-3]=[0-3](?:\|[0-3]=[0-3])*);m=(\d+)$/);
  if (!m) return null;
  const pairs: [number, number][] = [];
  for (const part of m[1].split('|')) {
    const [ls, rs] = part.split('=');
    const l = Number(ls);
    const r = Number(rs);
    if (!Number.isInteger(l) || !Number.isInteger(r)) return null;
    pairs.push([l, r]);
  }
  return { pairs, mistakes: Math.max(0, Math.min(20, Number(m[2]) || 0)) };
}

/* ── Normalization, Greeklish & Levenshtein Grading ────────────────────── */

export function isPhrasebookSkip(raw: string): boolean {
  return raw.trim() === PHRASEBOOK_SKIP_TOKEN;
}

function normalizeBasic(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[.,!?;:·¡¿"'()—–-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripDiacritics(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC');
}

/**
 * Modern Greek → common Greeklish transliteration for forgiving typing checks.
 */
export function romanizeGreek(input: string): string {
  const s = stripDiacritics(normalizeBasic(input))
    .replace(/ου/g, 'ou')
    .replace(/αι/g, 'e')
    .replace(/ει/g, 'i')
    .replace(/οι/g, 'i')
    .replace(/υι/g, 'i')
    .replace(/μπ/g, 'b')
    .replace(/ντ/g, 'd')
    .replace(/γκ/g, 'g')
    .replace(/γγ/g, 'g')
    .replace(/τσ/g, 'ts')
    .replace(/τζ/g, 'tz')
    .replace(/αυ/g, 'av')
    .replace(/ευ/g, 'ev')
    .replace(/θ/g, 'th')
    .replace(/χ/g, 'ch')
    .replace(/ψ/g, 'ps')
    .replace(/ξ/g, 'x');

  const map: Record<string, string> = {
    α: 'a',
    β: 'v',
    γ: 'g',
    δ: 'd',
    ε: 'e',
    ζ: 'z',
    η: 'i',
    ι: 'i',
    κ: 'k',
    λ: 'l',
    μ: 'm',
    ν: 'n',
    ο: 'o',
    π: 'p',
    ρ: 'r',
    σ: 's',
    ς: 's',
    τ: 't',
    υ: 'i',
    φ: 'f',
    ω: 'o',
  };
  return s
    .split('')
    .map((ch) => map[ch] ?? ch)
    .join('');
}

function normalizeGreeklish(s: string): string {
  return stripDiacritics(normalizeBasic(s))
    .replace(/ph/g, 'f')
    .replace(/kh/g, 'ch')
    .replace(/ks/g, 'x')
    .replace(/ai/g, 'e')
    .replace(/ei/g, 'i')
    .replace(/oi/g, 'i')
    .replace(/y/g, 'i')
    .replace(/h/g, 'ch')
    .replace(/tch/g, 'ts')
    .replace(/mp/g, 'b')
    .replace(/nt/g, 'd')
    .replace(/gk/g, 'g')
    .replace(/gg/g, 'g')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 3) return 99;
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

const NEGATION_TOKENS = new Set([
  'no',
  'not',
  "don't",
  'dont',
  'never',
  'cannot',
  "can't",
  'cant',
  "won't",
  'wont',
  'δεν',
  'δε',
  'μην',
  'μη',
  'οχι',
  'όχι',
  'nunca',
]);

function negationSignature(s: string): string {
  return stripDiacritics(normalizeBasic(s))
    .split(' ')
    .filter((w) => NEGATION_TOKENS.has(w))
    .map((w) => (w === 'δε' ? 'δεν' : w === 'μη' ? 'μην' : w))
    .join('|');
}

/* ── Scoring ────────────────────────────────────────────────────────────── */

const KIND_BASE: Record<PhraseExerciseKind, number> = {
  cloze: 150,
  word_meaning: 150,
  sentence_meaning: 180,
  synonyms: 200,
  translate_type: 220,
};

const TIER_MULT: Record<PhraseTier, number> = {
  starter: 1.0,
  everyday: 1.15,
  fluent: 1.3,
};

export function phrasebookRoundPoints(
  kind: PhraseExerciseKind,
  tier: PhraseTier,
  correct: boolean,
  elapsedMs: number,
  streakBefore: number,
  hintUsed: boolean,
  mistakes = 0
): number {
  if (!correct) return 0;
  const base = Math.round(KIND_BASE[kind] * TIER_MULT[tier]);
  const speedBonus = Math.round(Math.max(0, 50 - elapsedMs / 400));
  const streakBonus = Math.min(100, Math.max(0, streakBefore) * 20);
  const hintPenalty = hintUsed ? PHRASEBOOK_HINT_PENALTY : 0;
  const mistakePenalty = kind === 'synonyms' ? Math.max(0, mistakes) * 35 : 0;
  const floor = kind === 'synonyms' ? 95 : 60;
  return Math.max(floor, base + speedBonus + streakBonus - hintPenalty - mistakePenalty);
}

/* ── Full Answer Evaluation (shared by client & server) ────────────────── */

export function evaluatePhrasebookAnswer(
  ex: PhraseExercise,
  rawGuess: string,
  elapsedMs: number,
  streakBefore: number,
  hintUsed: boolean
): PhrasebookAnswerLog {
  const safeElapsed = Math.max(200, Math.min(180_000, Math.round(Number(elapsedMs) || 200)));
  const guess = String(rawGuess ?? '').trim().slice(0, 220);

  if (isPhrasebookSkip(guess)) {
    return {
      exerciseId: ex.id,
      lang: ex.lang,
      kind: ex.kind,
      tier: ex.tier,
      guess,
      correct: false,
      quality: 'skipped',
      hintUsed,
      elapsedMs: safeElapsed,
      points: 0,
      skipped: true,
    };
  }

  if (ex.kind === 'synonyms') {
    const decoded = decodeSynonymSubmission(guess);
    if (!decoded || decoded.pairs.length !== 4) {
      return {
        exerciseId: ex.id,
        lang: ex.lang,
        kind: ex.kind,
        tier: ex.tier,
        guess,
        correct: false,
        quality: 'wrong',
        hintUsed,
        elapsedMs: safeElapsed,
        points: 0,
      };
    }
    const seenL = new Set<number>();
    const allCorrect = decoded.pairs.every(([l, r]) => {
      if (seenL.has(l) || l < 0 || l > 3) return false;
      seenL.add(l);
      return l === r;
    });
    const points = phrasebookRoundPoints(
      ex.kind,
      ex.tier,
      allCorrect,
      safeElapsed,
      streakBefore,
      hintUsed,
      decoded.mistakes
    );
    return {
      exerciseId: ex.id,
      lang: ex.lang,
      kind: ex.kind,
      tier: ex.tier,
      guess,
      correct: allCorrect,
      quality: allCorrect ? 'exact' : 'wrong',
      tip:
        allCorrect && decoded.mistakes > 0
          ? `Solved with ${decoded.mistakes} slip${decoded.mistakes === 1 ? '' : 's'} — nice recovery!`
          : undefined,
      hintUsed,
      mistakes: decoded.mistakes,
      elapsedMs: safeElapsed,
      points,
    };
  }

  if (ex.kind === 'cloze' || ex.kind === 'word_meaning' || ex.kind === 'sentence_meaning') {
    const ok = normalizeBasic(guess) === normalizeBasic(ex.answer);
    const points = phrasebookRoundPoints(
      ex.kind,
      ex.tier,
      ok,
      safeElapsed,
      streakBefore,
      hintUsed
    );
    return {
      exerciseId: ex.id,
      lang: ex.lang,
      kind: ex.kind,
      tier: ex.tier,
      guess,
      correct: ok,
      quality: ok ? 'exact' : 'wrong',
      hintUsed,
      elapsedMs: safeElapsed,
      points,
    };
  }

  // translate_type: smart forgiving grader
  const normGuess = normalizeBasic(guess);
  const stripGuess = stripDiacritics(normGuess);
  const targets = Array.from(new Set([ex.canonical, ...ex.accepted]));
  const normTargets = targets.map(normalizeBasic);
  const stripTargets = normTargets.map(stripDiacritics);

  if (normTargets.includes(normGuess)) {
    return {
      exerciseId: ex.id,
      lang: ex.lang,
      kind: ex.kind,
      tier: ex.tier,
      guess,
      correct: true,
      quality: 'exact',
      hintUsed,
      elapsedMs: safeElapsed,
      points: phrasebookRoundPoints(ex.kind, ex.tier, true, safeElapsed, streakBefore, hintUsed),
    };
  }

  if (stripTargets.includes(stripGuess)) {
    return {
      exerciseId: ex.id,
      lang: ex.lang,
      kind: ex.kind,
      tier: ex.tier,
      guess,
      correct: true,
      quality: 'accent',
      tip: `Watch the accents: ${ex.canonical}`,
      hintUsed,
      elapsedMs: safeElapsed,
      points: phrasebookRoundPoints(ex.kind, ex.tier, true, safeElapsed, streakBefore, hintUsed),
    };
  }

  // Greeklish check for Greek target-language prompts
  if (ex.lang === 'el' && ex.direction === 'to_target') {
    const gGuess = normalizeGreeklish(guess);
    const romCandidates = [
      ...(ex.acceptedRomanized ?? []),
      ...targets.map(romanizeGreek),
    ].map(normalizeGreeklish);
    if (gGuess && romCandidates.includes(gGuess)) {
      return {
        exerciseId: ex.id,
        lang: ex.lang,
        kind: ex.kind,
        tier: ex.tier,
        guess,
        correct: true,
        quality: 'romanized',
        tip: `Greek script: ${ex.canonical}`,
        hintUsed,
        elapsedMs: safeElapsed,
        points: phrasebookRoundPoints(ex.kind, ex.tier, true, safeElapsed, streakBefore, hintUsed),
      };
    }
    // Forgiving 1-char Greeklish typo on longer answers
    if (
      gGuess.length >= 6 &&
      romCandidates.some((cand) => {
        if (negationSignature(gGuess) !== negationSignature(cand)) return false;
        const maxDist = cand.length >= 16 ? 2 : 1;
        return levenshtein(gGuess, cand) <= maxDist;
      })
    ) {
      return {
        exerciseId: ex.id,
        lang: ex.lang,
        kind: ex.kind,
        tier: ex.tier,
        guess,
        correct: true,
        quality: 'typo',
        tip: `Greek script: ${ex.canonical}`,
        hintUsed,
        elapsedMs: safeElapsed,
        points: phrasebookRoundPoints(ex.kind, ex.tier, true, safeElapsed, streakBefore, hintUsed),
      };
    }
  }

  // Minor typo check with negation guard so "no" / "not" / "δεν" never flip meaning
  const guessNeg = negationSignature(guess);
  const typoMatch = stripTargets.some((t, i) => {
    if (t.length < 5) return false;
    if (guessNeg !== negationSignature(normTargets[i])) return false;
    const maxDist = t.length >= 16 ? 2 : 1;
    return levenshtein(stripGuess, t) <= maxDist;
  });

  if (typoMatch) {
    return {
      exerciseId: ex.id,
      lang: ex.lang,
      kind: ex.kind,
      tier: ex.tier,
      guess,
      correct: true,
      quality: 'typo',
      tip: `Almost spotless — exact form: ${ex.canonical}`,
      hintUsed,
      elapsedMs: safeElapsed,
      points: phrasebookRoundPoints(ex.kind, ex.tier, true, safeElapsed, streakBefore, hintUsed),
    };
  }

  return {
    exerciseId: ex.id,
    lang: ex.lang,
    kind: ex.kind,
    tier: ex.tier,
    guess,
    correct: false,
    quality: 'wrong',
    hintUsed,
    elapsedMs: safeElapsed,
    points: 0,
  };
}

/* ── Deterministic Bot Run ──────────────────────────────────────────────── */

export interface PhrasebookBotStep {
  at: number;
  correct: boolean;
  points: number;
}

export function botPhrasebookRun(
  seed: string,
  setup: PhrasebookSetup,
  level: BotLevel
): { steps: PhrasebookBotStep[]; score: number } {
  const deck = buildPhrasebookDeck(seed, setup.lang, setup.tier, setup.focus, setup.count);
  const r = rng(`pb-bot:${seed}:${level}`);
  const accuracy = level === 'easy' ? 0.58 : level === 'steady' ? 0.78 : 0.92;
  const minMs = level === 'easy' ? 7000 : level === 'steady' ? 4500 : 2800;
  const spanMs = level === 'easy' ? 5000 : level === 'steady' ? 3800 : 2400;

  let at = 0;
  let streak = 0;
  let score = 0;
  const steps: PhrasebookBotStep[] = [];

  for (const ex of deck) {
    const dt = Math.round(minMs + r() * spanMs);
    at += dt;
    const correct = r() < accuracy;
    const hintUsed = correct && r() < (level === 'easy' ? 0.35 : 0.12);
    const mistakes = ex.kind === 'synonyms' && correct ? (r() < 0.25 ? 1 : 0) : 0;
    const points = phrasebookRoundPoints(ex.kind, ex.tier, correct, dt, streak, hintUsed, mistakes);
    streak = correct ? streak + 1 : 0;
    score += points;
    steps.push({ at, correct, points });
  }

  return { steps, score };
}
