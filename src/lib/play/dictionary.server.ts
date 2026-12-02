import fs from 'fs/promises';
import path from 'path';

/** Server copy of the word-game dictionary (same file the client fetches). */
let cache: Promise<Set<string>> | null = null;

export function playDictionary() {
  cache ??= fs
    .readFile(path.join(process.cwd(), 'public', 'words', 'play.txt'), 'utf8')
    .then((t) => new Set(t.split('\n')));
  return cache;
}

let five: Promise<Set<string>> | null = null;
/** Five-letter guesses accepted in Twenty-One (and as words picked for a friend). */
export function fiveLetterWords() {
  five ??= fs
    .readFile(path.join(process.cwd(), 'public', 'words', 'valid-5.txt'), 'utf8')
    .then((t) => new Set(t.split('\n').map((w) => w.trim()).filter(Boolean)));
  return five;
}
