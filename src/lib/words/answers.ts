import answers3 from '@/data/words/answers-3.json';
import answers4 from '@/data/words/answers-4.json';
import answers5 from '@/data/words/answers-5.json';
import answers6 from '@/data/words/answers-6.json';

/**
 * Curated answer pools: common, recognisable words only (no proper nouns,
 * abbreviations, slurs or obscure Scrabble-only entries). Small enough to be
 * client-safe (~13KB per length). Guess validation uses the much larger
 * dictionaries in `valid-*.json` / `public/words/valid-*.txt`.
 */
const ANSWERS: Record<number, readonly string[]> = {
  3: answers3 as string[],
  4: answers4 as string[],
  5: answers5 as string[],
  6: answers6 as string[],
};

export const SUPPORTED_LENGTHS = [3, 4, 5, 6] as const;

export function clampWordLength(length: unknown): number {
  const n = typeof length === 'number' && Number.isFinite(length) ? Math.round(length) : 5;
  return Math.max(3, Math.min(6, n));
}

export function getAnswers(length: number): readonly string[] {
  return ANSWERS[clampWordLength(length)] ?? ANSWERS[5];
}

export function getAnswerByIndex(index: number, length: number): string {
  const list = getAnswers(length);
  const safe = ((index % list.length) + list.length) % list.length;
  return list[safe];
}

export function normalizeWord(word: string): string {
  return word.trim().toLowerCase();
}
