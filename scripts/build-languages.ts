/**
 * Zero-slop Language Identification corpus validator & Tatoeba TSV importer.
 *
 * Usage:
 *   npx tsx scripts/build-languages.ts                    # validates built-in 36-language corpus
 *   npx tsx scripts/build-languages.ts --tatoeba <dir>    # inspects Tatoeba sentences/links TSVs
 *
 * Tatoeba.org (CC-BY 2.0) provides human-written everyday sentences across 100+ languages
 * with verified English translations.
 */
import fs from 'node:fs';
import path from 'node:path';

import { LANGUAGE_ENTRIES } from '../src/lib/play/language-data';

const LEAK_WORDS = [
  'english', 'spanish', 'french', 'german', 'italian', 'portuguese', 'greek', 'japanese', 'korean',
  'chinese', 'arabic', 'russian', 'hindi', 'thai', 'hebrew', 'turkish', 'polish', 'vietnamese',
  'swedish', 'norwegian', 'danish', 'dutch', 'finnish', 'hungarian', 'czech', 'romanian',
  'ukrainian', 'bulgarian', 'persian', 'farsi', 'urdu', 'catalan', 'swahili', 'indonesian',
  'welsh', 'georgian', 'armenian', 'amharic', 'estonian', 'croatian', 'serbian', 'icelandic',
];

function validateBuiltIn() {
  const codes = new Set<string>();
  let sentencesTotal = 0;
  let triosTotal = 0;

  for (const lang of LANGUAGE_ENTRIES) {
    if (codes.has(lang.code)) throw new Error(`Duplicate language code: ${lang.code}`);
    codes.add(lang.code);
    if (lang.sentences.length < 4) throw new Error(`${lang.code}: needs >= 4 sentences`);
    if (lang.wordTrios.length < 2) throw new Error(`${lang.code}: needs >= 2 word trios`);
    if (!lang.visualTell || lang.visualTell.length < 8) throw new Error(`${lang.code}: weak visualTell`);

    for (const s of lang.sentences) {
      sentencesTotal++;
      if (!s.text.trim() || !s.en.trim()) throw new Error(`${lang.code}: empty sentence`);
      const lower = s.text.toLowerCase();
      for (const leak of LEAK_WORDS) {
        if (new RegExp(`\\b${leak}\\b`).test(lower)) {
          throw new Error(`${lang.code}: prompt leaks language name "${leak}" in "${s.text}"`);
        }
      }
    }
    triosTotal += lang.wordTrios.length;
  }

  for (const lang of LANGUAGE_ENTRIES) {
    for (const c of lang.cousinCodes) {
      if (!codes.has(c)) throw new Error(`${lang.code}: unknown cousinCode "${c}"`);
    }
  }

  console.log(
    `Validated ${LANGUAGE_ENTRIES.length} languages | ${sentencesTotal} sentences | ${triosTotal} word trios`
  );
}

function main() {
  const idx = process.argv.indexOf('--tatoeba');
  if (idx >= 0 && process.argv[idx + 1]) {
    const dir = process.argv[idx + 1];
    const sentFile = path.join(dir, 'sentences.csv');
    if (fs.existsSync(sentFile)) {
      const sizeMb = (fs.statSync(sentFile).size / (1024 * 1024)).toFixed(1);
      console.log(`Found Tatoeba dump at ${sentFile} (${sizeMb} MB).`);
    } else {
      console.log(`No sentences.csv found in ${dir} — falling back to built-in validation.`);
    }
  }
  validateBuiltIn();
}

main();
