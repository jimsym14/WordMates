import { randomInt } from 'crypto';
import valid3 from '@/data/words/valid-3.json';
import valid4 from '@/data/words/valid-4.json';
import valid5 from '@/data/words/valid-5.json';
import valid6 from '@/data/words/valid-6.json';
import { clampWordLength, getAnswers, normalizeWord } from '@/lib/words/answers';

export { normalizeWord } from '@/lib/words/answers';

const RAW_VALID: Record<number, string[]> = { 3: valid3, 4: valid4, 5: valid5, 6: valid6 };
const validSets = new Map<number, Set<string>>();

function getValidSet(length: number): Set<string> {
  const len = clampWordLength(length);
  let set = validSets.get(len);
  if (!set) {
    set = new Set([...RAW_VALID[len], ...getAnswers(len)]);
    validSets.set(len, set);
  }
  return set;
}

/** O(1) dictionary lookup. */
export function isValidWord(word: string, length: number): boolean {
  if (!word || word.length !== length) return false;
  return getValidSet(length).has(normalizeWord(word));
}

export function getRandomWord(length: number): string {
  const list = getAnswers(length);
  return list[randomInt(list.length)];
}

/** `count` distinct answers for a multi-round match. */
export function getRandomSolutions(length: number, count: number): string[] {
  const list = getAnswers(length);
  const picked = new Set<string>();
  const target = Math.min(count, list.length);
  while (picked.size < target) picked.add(list[randomInt(list.length)]);
  return [...picked];
}

export function getWordCount(length: number): number {
  return getValidSet(length).size;
}
