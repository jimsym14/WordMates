/**
 * Zero-slop Etymology corpus validator & Kaikki/Wiktionary dump importer.
 *
 * Usage:
 *   npx tsx scripts/build-etymology.ts                 # validates built-in corpus
 *   npx tsx scripts/build-etymology.ts --kaikki <path> # extracts verified surprise etymologies from a Kaikki JSONL dump
 *
 * Kaikki.org provides machine-parsed English Wiktionary dumps (CC-BY-SA) with
 * structured etymology templates (`grc`, `la`, `ar`, `nah`, `non`, `ja`, etc.).
 */
import fs from 'node:fs';
import readline from 'node:readline';

import { ETYMOLOGY_ENTRIES } from '../src/lib/play/etymology-data';

const TARGET_LANGS = new Set(['Ancient Greek', 'Greek', 'Latin', 'Arabic', 'Nahuatl', 'Old Norse', 'Japanese', 'Sanskrit', 'Persian', 'French', 'Old French', 'Turkish', 'Celtic']);

function validateBuiltIn() {
  const ids = new Set<string>();
  const words = new Set<string>();
  let greekCount = 0;
  let alchemyCount = 0;
  let shiftCount = 0;
  let imposterCount = 0;

  for (const e of ETYMOLOGY_ENTRIES) {
    if (ids.has(e.id)) throw new Error(`Duplicate etymology id: ${e.id}`);
    ids.add(e.id);
    if (words.has(e.word.toUpperCase())) throw new Error(`Duplicate etymology word: ${e.word}`);
    words.add(e.word.toUpperCase());
    if (e.category === 'Greek Roots' || /greek/i.test(e.originLang)) greekCount++;
    if (e.alchemy) {
      alchemyCount++;
      if (e.alchemy.distractors.length !== 3) throw new Error(`${e.id}: alchemy needs 3 distractors`);
      if (e.alchemy.distractors.some((d) => d.toUpperCase() === e.word.toUpperCase())) {
        throw new Error(`${e.id}: alchemy distractor matches answer`);
      }
    }
    if (e.shift) {
      shiftCount++;
      if (e.shift.distractors.length !== 3) throw new Error(`${e.id}: shift needs 3 distractors`);
      if (e.shift.distractors.some((d) => d.toLowerCase() === e.shift!.original.toLowerCase())) {
        throw new Error(`${e.id}: shift distractor matches answer`);
      }
    }
    if (e.imposter) {
      imposterCount++;
      const all = [...e.imposter.cousins, e.imposter.imposterWord].map((w) => w.toUpperCase());
      if (new Set(all).size !== 4) throw new Error(`${e.id}: imposter set has duplicate words`);
    }
    if (!e.alchemy && !e.shift && !e.imposter) {
      throw new Error(`${e.id}: entry must define at least one game format`);
    }
  }

  console.log(
    `Validated ${ETYMOLOGY_ENTRIES.length} etymology entries | Greek: ${greekCount} | Alchemy: ${alchemyCount} | Shift: ${shiftCount} | Imposter: ${imposterCount}`
  );
}

async function importKaikki(filePath: string) {
  const rl = readline.createInterface({ input: fs.createReadStream(filePath, 'utf8'), crlfDelay: Infinity });
  const hits: { word: string; lang: string; text: string; def: string }[] = [];

  for await (const line of rl) {
    if (!line.trim()) continue;
    try {
      const entry = JSON.parse(line) as {
        word?: string;
        lang?: string;
        etymology_text?: string;
        etymology_templates?: { name: string; args?: Record<string, string> }[];
        senses?: { glosses?: string[] }[];
      };
      if (entry.lang !== 'English' || !entry.word || !/^[a-z]{4,14}$/i.test(entry.word)) continue;
      if (!entry.etymology_text || entry.etymology_text.length < 30 || entry.etymology_text.length > 260) continue;
      const fromMatch = entry.etymology_templates?.some(
        (t) => (t.name === 'der' || t.name === 'bor' || t.name === 'inh') && TARGET_LANGS.has(t.args?.['2'] ?? '')
      );
      if (!fromMatch) continue;
      const def = entry.senses?.[0]?.glosses?.[0] ?? '';
      if (!def) continue;
      const lang = entry.etymology_text.match(/Ancient Greek|Latin|Arabic|Nahuatl|Old Norse|Japanese|Sanskrit|Persian/)?.[0] ?? 'Other';
      hits.push({ word: entry.word.toUpperCase(), lang, text: entry.etymology_text, def });
      if (hits.length >= 2500) break;
    } catch {
      /* skip bad line */
    }
  }

  console.log(`Extracted ${hits.length} candidate Wiktionary etymologies from ${filePath}`);
  fs.writeFileSync('/tmp/wm-kaikki-candidates.json', JSON.stringify(hits.slice(0, 500), null, 2), 'utf8');
}

async function main() {
  const idx = process.argv.indexOf('--kaikki');
  if (idx >= 0 && process.argv[idx + 1]) {
    await importKaikki(process.argv[idx + 1]);
  }
  validateBuiltIn();
}

void main();
