import { getAnswerByIndex } from '@/lib/words/answers';

const EPOCH_MS = Date.UTC(2024, 0, 1);
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getDailyDateIso(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Edition number shown on the masthead: days since launch. */
export function getDailyEditionNumber(date: Date = new Date()): number {
  return Math.floor((date.getTime() - EPOCH_MS) / MS_PER_DAY) + 1;
}

export function getDailyWord(date: Date = new Date()): string {
  const day = Math.floor((date.getTime() - EPOCH_MS) / MS_PER_DAY);
  let t = day + 0x6d2b79f5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const randomInt = (t ^ (t >>> 14)) >>> 0;
  return getAnswerByIndex(randomInt, 5);
}
