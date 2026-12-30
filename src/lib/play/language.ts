/**
 * Foreign Press — Language Identification pure engine.
 * Supports two presentations:
 *   - 'radio' (Audio-First flagship): listen to native neural spoken dispatches,
 *     type with autocomplete (+100 Pure Ear bonus!), Hint 1 transcribes text (−70),
 *     Hint 2 narrows to 4 sound-alike choices (−90).
 *   - 'print' (Casual / Muted): read the printed Riso artifact immediately,
 *     type with autocomplete, Hint 1 adds 2nd snippet + family/region (−40),
 *     Hint 2 narrows to 4 cousin choices (−90).
 */
import { rng } from './engine';
import {
  LANGUAGE_ENTRIES,
  type ArtifactKind,
  type DeepBucket,
  type LanguageEntry,
  type LanguageTier,
} from './language-data';
import type { BotLevel } from './modes';

export type { ArtifactKind, DeepBucket, LanguageEntry, LanguageTier };

import { LANGUAGE_RULES, LANGUAGE_TIERS } from './options';
export { LANGUAGE_RULES, LANGUAGE_TIERS };

export type LanguageFormat = 'sentences' | 'words';
export type LanguagePresentation = 'radio' | 'print';
/** Legacy input mode kept for backwards compatibility with older saved PlayDocs. */
export type LanguageInputMode = 'choices' | 'type';

export const LANGUAGE_PURE_EAR_BONUS = 100;
export const LANGUAGE_RADIO_HINT1_PENALTY = 70;
export const LANGUAGE_PRINT_HINT1_PENALTY = 40;
export const LANGUAGE_HINT1_PENALTY = LANGUAGE_PRINT_HINT1_PENALTY;
export const LANGUAGE_HINT2_PENALTY = 90;
export const LANGUAGE_SKIP_TOKEN = '__skip__';

export interface LanguageSetup {
  tier: LanguageTier;
  format: LanguageFormat;
  presentation: LanguagePresentation;
  /** Retained for backwards compatibility; default flow is type + Hint 2 unlocks 4 choices. */
  inputMode: LanguageInputMode;
  count: number;
}

export interface LanguageCard {
  code: string;
  prompt: string;
  en: string;
  kind: ArtifactKind;
  extraPrompt: string;
  extraEn: string;
  audioUrl: string;
  extraAudioUrl: string;
}

export interface LanguageAnswerLog {
  code: string;
  guess: string;
  correct: boolean;
  hintsUsed: number;
  elapsedMs: number;
  points: number;
  skipped?: boolean;
  pureEar?: boolean;
}

export const LANGUAGE_BY_CODE = new Map<string, LanguageEntry>(LANGUAGE_ENTRIES.map((l) => [l.code, l]));

/** Curated recognizability buckets for smooth escalating runs in Global Mix. */
const FAMILIAR_CODES = new Set(['es', 'fr', 'it', 'de', 'ja', 'ru', 'ar', 'zh', 'el', 'pt', 'ko', 'hi']);
const MID_CODES = new Set(['tr', 'nl', 'sv', 'pl', 'he', 'th', 'vi', 'ro', 'id', 'sw', 'uk', 'fa']);

/** More recognizable Deep Cuts appear earlier in short Hard runs; ultra-rare gems peak late! */
const DEEP_WARM_CODES = new Set(['yue', 'ga', 'is', 'fil', 'ta', 'bn', 'zu', 'af']);

const DEEP_BUCKETS: readonly DeepBucket[] = ['south-asia', 'asia', 'europe', 'africa-arctic'];

function difficultyRank(code: string): number {
  if (FAMILIAR_CODES.has(code)) return 0;
  if (MID_CODES.has(code)) return 1;
  return 2;
}

export function cleanLanguageSetup(raw: unknown): LanguageSetup {
  const o = raw && typeof raw === 'object' ? (raw as Partial<LanguageSetup>) : {};
  const tier: LanguageTier =
    o.tier === 'scripts' || o.tier === 'cousins' || o.tier === 'deep' ? o.tier : 'global';
  const format: LanguageFormat = o.format === 'words' ? 'words' : 'sentences';
  const presentation: LanguagePresentation = o.presentation === 'print' ? 'print' : 'radio';
  const inputMode: LanguageInputMode = o.inputMode === 'choices' ? 'choices' : 'type';
  const cnt = Math.round(Number(o.count ?? 5));
  const count = cnt === 10 ? 10 : 5;
  return { tier, format, presentation, inputMode, count };
}

function seededShuffle<T>(items: T[], r: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function poolForTier(tier: LanguageTier): LanguageEntry[] {
  if (tier === 'scripts') return LANGUAGE_ENTRIES.filter((l) => l.tier === 'scripts');
  if (tier === 'cousins') return LANGUAGE_ENTRIES.filter((l) => l.tier === 'cousins');
  if (tier === 'deep') return LANGUAGE_ENTRIES.filter((l) => l.tier === 'deep');
  // Global Mix stays cleanly in the 36 core world languages so Normal & Daily never spike unfairly
  return LANGUAGE_ENTRIES.filter((l) => l.tier !== 'deep');
}

/**
 * Stratified Deep Cuts dealer: draws in balanced regional waves (South Asia, Asia,
 * Europe/Celtic/Nordic, Africa/Arctic) so every Hard match has consistent diversity
 * and never dumps 4 languages from one region in a single run.
 */
function buildStratifiedDeepPool(count: number, r: () => number): LanguageEntry[] {
  const deepAll = LANGUAGE_ENTRIES.filter((l) => l.tier === 'deep');
  const queues = new Map<DeepBucket, LanguageEntry[]>();

  for (const b of DEEP_BUCKETS) {
    const members = deepAll.filter((l) => l.deepBucket === b);
    // Warm-up Deep Cuts front-loaded inside each bucket for short runs so round 1 feels inviting
    const warm = seededShuffle(members.filter((l) => DEEP_WARM_CODES.has(l.code)), r);
    const rare = seededShuffle(members.filter((l) => !DEEP_WARM_CODES.has(l.code)), r);
    queues.set(b, count <= 10 ? [...warm, ...rare] : seededShuffle(members, r));
  }

  const out: LanguageEntry[] = [];
  const target = Math.min(count, deepAll.length);
  let lastBucket: DeepBucket | null = null;

  while (out.length < target) {
    let wave = seededShuffle([...DEEP_BUCKETS], r).filter((b) => (queues.get(b)?.length ?? 0) > 0);
    if (wave.length === 0) break;
    // Avoid back-to-back cards from the exact same region across wave boundaries
    if (wave.length > 1 && wave[0] === lastBucket) {
      [wave[0], wave[1]] = [wave[1], wave[0]];
    }
    for (const b of wave) {
      if (out.length >= target) break;
      const next = queues.get(b)?.shift();
      if (next) {
        out.push(next);
        lastBucket = b;
      }
    }
  }
  return out;
}

export function buildLanguageDeck(
  seed: string,
  tier: LanguageTier,
  format: LanguageFormat,
  count: number
): LanguageCard[] {
  const r = rng(`foreign-press:${seed}:${tier}:${format}`);
  const pool = poolForTier(tier);
  let selected =
    tier === 'deep'
      ? buildStratifiedDeepPool(count, r)
      : seededShuffle(pool, r).slice(0, Math.min(count, pool.length));

  // Escalating curve for short runs in Global Mix: warm up with familiar tongues, peak with tricky cousins!
  if (tier === 'global' && selected.length <= 10) {
    selected = [...selected].sort((a, b) => difficultyRank(a.code) - difficultyRank(b.code));
  }

  const out: LanguageCard[] = [];
  for (const lang of selected) {
    if (format === 'words') {
      const tIdx = Math.floor(r() * lang.wordTrios.length);
      const extraTIdx = (tIdx + 1) % lang.wordTrios.length;
      const trio = lang.wordTrios[tIdx];
      const extraTrio = lang.wordTrios[extraTIdx];
      out.push({
        code: lang.code,
        prompt: trio.words.join('  ·  '),
        en: trio.en,
        kind: 'clipping',
        extraPrompt: extraTrio.words.join('  ·  '),
        extraEn: extraTrio.en,
        audioUrl: `/audio/foreign/${lang.code}-w${tIdx}.mp3`,
        extraAudioUrl: `/audio/foreign/${lang.code}-w${extraTIdx}.mp3`,
      });
    } else {
      const sIdx = Math.floor(r() * lang.sentences.length);
      const extraSIdx = (sIdx + 1) % lang.sentences.length;
      const s = lang.sentences[sIdx];
      const extra = lang.sentences[extraSIdx];
      out.push({
        code: lang.code,
        prompt: s.text,
        en: s.en,
        kind: s.kind,
        extraPrompt: extra.text,
        extraEn: extra.en,
        audioUrl: `/audio/foreign/${lang.code}-s${sIdx}.mp3`,
        extraAudioUrl: `/audio/foreign/${lang.code}-s${extraSIdx}.mp3`,
      });
    }
  }
  return out;
}

export function dailyLanguageDeck(dateStr: string): LanguageCard[] {
  return buildLanguageDeck(`foreign-daily:${dateStr}`, 'global', 'sentences', 5);
}

export function languageChoicesFor(
  targetCode: string,
  tier: LanguageTier,
  seed: string,
  index: number,
  presentation: LanguagePresentation = 'radio'
): LanguageEntry[] {
  const target = LANGUAGE_BY_CODE.get(targetCode);
  if (!target) return [];
  const r = rng(`lang-choices:${seed}:${index}:${targetCode}:${tier}:${presentation}`);
  const picked: LanguageEntry[] = [target];
  const seen = new Set<string>([target.code]);

  // Radio mode pulls acoustic sound-alikes first; Print mode pulls script/orthography cousins first!
  const primaryPool = presentation === 'radio' ? target.soundAlikeCodes : target.cousinCodes;
  const secondaryPool = presentation === 'radio' ? target.cousinCodes : target.soundAlikeCodes;

  const primary = seededShuffle(
    primaryPool.map((c) => LANGUAGE_BY_CODE.get(c)).filter((l): l is LanguageEntry => Boolean(l && !seen.has(l.code))),
    r
  );
  const primaryLimit = tier === 'cousins' || tier === 'deep' || presentation === 'radio' ? 3 : 2;
  for (const c of primary) {
    if (picked.length >= 1 + primaryLimit) break;
    picked.push(c);
    seen.add(c.code);
  }

  const secondary = seededShuffle(
    secondaryPool.map((c) => LANGUAGE_BY_CODE.get(c)).filter((l): l is LanguageEntry => Boolean(l && !seen.has(l.code))),
    r
  );
  for (const c of secondary) {
    if (picked.length >= 4) break;
    picked.push(c);
    seen.add(c.code);
  }

  const sameTier = seededShuffle(
    LANGUAGE_ENTRIES.filter((l) => l.tier === target.tier && !seen.has(l.code)),
    r
  );
  for (const l of sameTier) {
    if (picked.length >= 4) break;
    picked.push(l);
    seen.add(l.code);
  }

  const fallback = seededShuffle(LANGUAGE_ENTRIES.filter((l) => !seen.has(l.code)), r);
  for (const l of fallback) {
    if (picked.length >= 4) break;
    picked.push(l);
    seen.add(l.code);
  }

  return seededShuffle(picked, r);
}

function normLang(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, ' ')
    .trim();
}

export function isLanguageSkip(guess: string): boolean {
  return guess.trim() === LANGUAGE_SKIP_TOKEN;
}

export function matchesLanguageName(input: string, lang: LanguageEntry): boolean {
  const q = normLang(input);
  if (!q || isLanguageSkip(input)) return false;
  const names = [lang.name, ...(lang.aliases ?? [])].map(normLang);
  return names.includes(q);
}

export function searchLanguages(query: string, limit = 6): LanguageEntry[] {
  const q = normLang(query);
  if (!q) return [];
  const prefix: LanguageEntry[] = [];
  const sub: LanguageEntry[] = [];
  for (const l of LANGUAGE_ENTRIES) {
    const names = [l.name, ...(l.aliases ?? [])].map(normLang);
    if (names.some((n) => n.startsWith(q))) prefix.push(l);
    else if (names.some((n) => n.includes(q))) sub.push(l);
  }
  return [...prefix, ...sub].slice(0, limit);
}

export function languageHint1Penalty(presentation: LanguagePresentation): number {
  return presentation === 'radio' ? LANGUAGE_RADIO_HINT1_PENALTY : LANGUAGE_PRINT_HINT1_PENALTY;
}

export function languageRoundPoints(
  correct: boolean,
  elapsedMs: number,
  streakBefore: number,
  hintsUsed: number,
  presentation: LanguagePresentation | LanguageInputMode = 'radio'
): number {
  if (!correct) return 0;
  // Support legacy callers passing 'choices' | 'type' cleanly
  const mode: LanguagePresentation =
    presentation === 'radio' || presentation === 'print' ? presentation : 'print';

  const base = 150;
  // Radio clips take ~2.5-3.5s to listen to, so give Radio a generous 15s speed window (10s for Print)
  const windowMs = mode === 'radio' ? 15_000 : 10_000;
  const clamped = Math.max(0, Math.min(windowMs, elapsedMs));
  const speedBonus = Math.round(((windowMs - clamped) / windowMs) * 100);
  const streakBonus = Math.min(streakBefore, 5) * 20;
  const pureEarBonus = mode === 'radio' && hintsUsed === 0 ? LANGUAGE_PURE_EAR_BONUS : 0;

  const h1 = languageHint1Penalty(mode);
  const penalty = hintsUsed >= 2 ? h1 + LANGUAGE_HINT2_PENALTY : hintsUsed === 1 ? h1 : 0;
  return Math.max(40, base + speedBonus + streakBonus + pureEarBonus - penalty);
}

export function botLanguageRun(
  seed: string,
  setup: LanguageSetup,
  level: BotLevel
): { score: number; steps: { at: number; code: string; correct: boolean; points: number }[] } {
  const deck = buildLanguageDeck(seed, setup.tier, setup.format, setup.count);
  const r = rng(`lang-bot:${seed}:${level}:${setup.presentation}`);
  const acc = level === 'easy' ? 0.52 : level === 'steady' ? 0.74 : 0.9;
  let score = 0;
  let streak = 0;
  let at = 0;
  const steps: { at: number; code: string; correct: boolean; points: number }[] = [];

  for (const card of deck) {
    const baseDt = setup.presentation === 'radio' ? 2200 : 0;
    const dt = Math.round(
      baseDt + (level === 'easy' ? 6800 : level === 'steady' ? 4600 : 2800) * (0.75 + r() * 0.6)
    );
    at += dt;
    const correct = r() < acc;
    const botHints = correct ? (level === 'easy' ? (r() < 0.65 ? 1 : 0) : level === 'steady' ? (r() < 0.35 ? 1 : 0) : 0) : 0;
    const pts = languageRoundPoints(correct, dt, streak, botHints, setup.presentation);
    streak = correct ? streak + 1 : 0;
    score += pts;
    steps.push({ at, code: card.code, correct, points: pts });
  }
  return { score, steps };
}
