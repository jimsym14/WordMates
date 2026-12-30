/**
 * Foreign Press — Language Identification pure engine.
 * Works purely with authentic everyday sentences & word trios rendered as Riso found-print artifacts.
 */
import { rng } from './engine';
import {
  LANGUAGE_ENTRIES,
  type ArtifactKind,
  type LanguageEntry,
  type LanguageTier,
} from './language-data';
import type { BotLevel } from './modes';

export type { ArtifactKind, LanguageEntry, LanguageTier };

import { LANGUAGE_RULES, LANGUAGE_TIERS } from './options';
export { LANGUAGE_RULES, LANGUAGE_TIERS };

export type LanguageFormat = 'sentences' | 'words';
export type LanguageInputMode = 'choices' | 'type';

export const LANGUAGE_HINT1_PENALTY = 40;
export const LANGUAGE_HINT2_PENALTY = 60;

export interface LanguageSetup {
  tier: LanguageTier;
  format: LanguageFormat;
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
}

export interface LanguageAnswerLog {
  code: string;
  guess: string;
  correct: boolean;
  hintsUsed: number;
  elapsedMs: number;
  points: number;
}

export const LANGUAGE_BY_CODE = new Map<string, LanguageEntry>(LANGUAGE_ENTRIES.map((l) => [l.code, l]));

export function cleanLanguageSetup(raw: unknown): LanguageSetup {
  const o = raw && typeof raw === 'object' ? (raw as Partial<LanguageSetup>) : {};
  const tier: LanguageTier = o.tier === 'global' || o.tier === 'cousins' ? o.tier : 'scripts';
  const format: LanguageFormat = o.format === 'words' ? 'words' : 'sentences';
  const inputMode: LanguageInputMode = o.inputMode === 'type' ? 'type' : 'choices';
  const cnt = Math.round(Number(o.count ?? 5));
  const count = cnt === 10 ? 10 : 5;
  return { tier, format, inputMode, count };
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
  return LANGUAGE_ENTRIES.filter((l) => l.tier === 'global' || l.tier === 'scripts');
}

export function buildLanguageDeck(
  seed: string,
  tier: LanguageTier,
  format: LanguageFormat,
  count: number
): LanguageCard[] {
  const r = rng(`foreign-press:${seed}:${tier}:${format}`);
  const pool = seededShuffle(poolForTier(tier), r);
  const out: LanguageCard[] = [];

  for (let i = 0; i < Math.min(count, pool.length); i++) {
    const lang = pool[i];
    if (format === 'words') {
      const tIdx = Math.floor(r() * lang.wordTrios.length);
      const trio = lang.wordTrios[tIdx];
      const extraTrio = lang.wordTrios[(tIdx + 1) % lang.wordTrios.length];
      out.push({
        code: lang.code,
        prompt: trio.words.join('  ·  '),
        en: trio.en,
        kind: 'clipping',
        extraPrompt: extraTrio.words.join('  ·  '),
        extraEn: extraTrio.en,
      });
    } else {
      const sIdx = Math.floor(r() * lang.sentences.length);
      const s = lang.sentences[sIdx];
      const extra = lang.sentences[(sIdx + 1) % lang.sentences.length];
      out.push({
        code: lang.code,
        prompt: s.text,
        en: s.en,
        kind: s.kind,
        extraPrompt: extra.text,
        extraEn: extra.en,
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
  index: number
): LanguageEntry[] {
  const target = LANGUAGE_BY_CODE.get(targetCode);
  if (!target) return [];
  const r = rng(`lang-choices:${seed}:${index}:${targetCode}:${tier}`);
  const picked: LanguageEntry[] = [target];
  const seen = new Set<string>([target.code]);

  // Always prefer sibling cousins first on Hard ('cousins') or when available!
  const cousins = seededShuffle(
    target.cousinCodes.map((c) => LANGUAGE_BY_CODE.get(c)).filter((l): l is LanguageEntry => Boolean(l && !seen.has(l.code))),
    r
  );
  const cousinLimit = tier === 'cousins' ? 3 : 2;
  for (const c of cousins) {
    if (picked.length >= 1 + cousinLimit) break;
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

export function matchesLanguageName(input: string, lang: LanguageEntry): boolean {
  const q = normLang(input);
  if (!q) return false;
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

export function languageRoundPoints(
  correct: boolean,
  elapsedMs: number,
  streakBefore: number,
  hintsUsed: number,
  inputMode: LanguageInputMode
): number {
  if (!correct) return 0;
  const base = inputMode === 'type' ? 150 : 100;
  const clamped = Math.max(0, Math.min(10_000, elapsedMs));
  const speedBonus = Math.round(((10_000 - clamped) / 10_000) * 100);
  const streakBonus = Math.min(streakBefore, 5) * 20;
  const penalty = hintsUsed >= 2 ? LANGUAGE_HINT1_PENALTY + LANGUAGE_HINT2_PENALTY : hintsUsed === 1 ? LANGUAGE_HINT1_PENALTY : 0;
  return Math.max(40, base + speedBonus + streakBonus - penalty);
}

export function botLanguageRun(
  seed: string,
  setup: LanguageSetup,
  level: BotLevel
): { score: number; steps: { at: number; code: string; correct: boolean; points: number }[] } {
  const deck = buildLanguageDeck(seed, setup.tier, setup.format, setup.count);
  const r = rng(`lang-bot:${seed}:${level}`);
  const acc = level === 'easy' ? 0.5 : level === 'steady' ? 0.72 : 0.9;
  let score = 0;
  let streak = 0;
  let at = 0;
  const steps: { at: number; code: string; correct: boolean; points: number }[] = [];

  for (const card of deck) {
    const dt = Math.round((level === 'easy' ? 6800 : level === 'steady' ? 4600 : 2800) * (0.75 + r() * 0.6));
    at += dt;
    const correct = r() < acc;
    const pts = languageRoundPoints(correct, dt, streak, 0, setup.inputMode);
    streak = correct ? streak + 1 : 0;
    score += pts;
    steps.push({ at, code: card.code, correct, points: pts });
  }
  return { score, steps };
}
