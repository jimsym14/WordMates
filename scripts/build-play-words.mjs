/**
 * Builds public/words/play.txt: the dictionary for Rack, Trail and Splice (3–8 letters).
 * 4–6 letters come from the game's own lists. 3, 7 and 8 letters come from the system
 * word list (/usr/share/dict/web2), filtered and extended with regular inflections.
 * Run: node scripts/build-play-words.mjs
 */
import fs from 'fs';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const v = {};
for (const n of [4, 5, 6]) v[n] = new Set(require(`../src/data/words/valid-${n}.json`));
const web = fs.readFileSync('/usr/share/dict/web2', 'utf8').split('\n').filter((w) => /^[a-z]+$/.test(w));
const W = new Set(web);

const out = new Set([...v[4], ...v[5], ...v[6]]);
// 3 letters: a system word that also shows up inflected in the main lists,
// plus common 3-letter words & colloquialisms that don't take regular inflections.
for (const w of web) {
  if (w.length !== 3) continue;
  if (v[4].has(w + 's') || v[5].has(w + 'ed') || v[5].has(w + 'er') || v[6].has(w + 'ing') || v[5].has(w + 'es') || v[4].has(w + 'y')) out.add(w);
}
const EXTRA_WORDS = [
  // Common 3-letter words without regular +s/+ed/+ing forms in valid-4/5/6
  'aha', 'aka', 'any', 'app', 'bae', 'bah', 'big', 'bio', 'bot', 'box', 'bro',
  'cig', 'cum', 'emo', 'ere', 'fap', 'fax', 'fie', 'foo', 'gif', 'got', 'grr',
  'has', 'hep', 'hic', 'him', 'huh', 'icy', 'iso', 'ivy', 'koi', 'lol',
  'max', 'meh', 'mod', 'mom', 'nah', 'nan', 'naw', 'nee', 'neo', 'nor', 'nth', 'omg',
  'ova', 'pah', 'pic', 'pod', 'pst', 'sis', 'sus', 'thy', 'too', 'tum',
  'ugh', 'vag', 'vid', 'wah', 'who', 'wtf', 'yay', 'yep', 'yet', 'yon',
  'yup', 'zap', 'zen', 'zit',
  // Common modern/slang 4-7 letter words
  'cums', 'jizz', 'faps', 'bruh', 'yeet', 'cummy', 'cummed', 'cumming', 'wanked',
];
for (const w of EXTRA_WORDS) out.add(w);
const plural = (x) => (/(s|x|z|ch|sh)$/.test(x) ? x + 'es' : /[^aeiou]y$/.test(x) ? x.slice(0, -1) + 'ies' : x + 's');
const ing = (x) => (/[^e]e$/.test(x) ? x.slice(0, -1) : x) + 'ing';
const ed = (x) => (x.endsWith('e') ? x + 'd' : /[^aeiou]y$/.test(x) ? x.slice(0, -1) + 'ied' : x + 'ed');
const add = (w) => { if (w.length >= 7 && w.length <= 8) out.add(w); };
for (const w of web) if (w.length === 7 || w.length === 8) add(w);
for (const w of web) {
  if (w.length < 4 || w.length > 7) continue;
  add(plural(w));
  if (w.length <= 6) { add(ing(w)); add(ed(w)); }
}

// Recover missing regular comparatives (-er/-ier), superlatives (-est/-iest),
// and CVC-doubled inflections (-er/-est/-ed/-ing, e.g. sweeter, sweetest, fastest,
// dropped, planned, grabbed, hitting, funnier, prettiest) verified via macOS NSSpellChecker
// so zero non-words slip in.
const CVC_DOUBLE = /^[bcdfghjklmnpqrstvwxz]{1,3}[aeiou][bdgklmnprtz]$/;
const inflectCandidates = new Set();
const candidateBases = new Set([...v[4], ...v[5], ...v[6]]);
for (const w of web) if (w.length >= 3 && w.length <= 6) candidateBases.add(w);

for (const w of candidateBases) {
  if (w.length < 3 || w.length > 6) continue;
  const forms = [];
  if (w.endsWith('e')) {
    forms.push(w + 'r', w + 'st');
  } else if (/[^aeiou]y$/.test(w)) {
    const stem = w.slice(0, -1);
    forms.push(stem + 'ier', stem + 'iest');
  } else {
    forms.push(w + 'er', w + 'est');
    if (w.length <= 5 && CVC_DOUBLE.test(w)) {
      const doubled = w + w[w.length - 1];
      forms.push(doubled + 'er', doubled + 'est', doubled + 'ed', doubled + 'ing');
    }
  }
  for (const f of forms) {
    if (f.length >= 4 && f.length <= 8 && !out.has(f)) inflectCandidates.add(f);
  }
}

if (process.platform === 'darwin' && inflectCandidates.size > 0) {
  const list = [...inflectCandidates];
  const jxa = `
ObjC.import("AppKit");
ObjC.import("Foundation");
const checker = $.NSSpellChecker.sharedSpellChecker;
const lang = $("en_US");
const stdin = $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile;
const raw = ObjC.unwrap($.NSString.alloc.initWithDataEncoding(stdin, $.NSUTF8StringEncoding));
const words = raw.split("\\n").filter(Boolean);
const ok = [];
for (let i = 0; i < words.length; i++) {
  const w = words[i];
  const r = checker.checkSpellingOfStringStartingAtLanguageWrapInSpellDocumentWithTagWordCount($(w), 0, lang, false, 0, null);
  if (r.location > 100000) ok.push(w);
}
ok.join("\\n");
`;
  let addedInflections = 0;
  const CHUNK = 8000;
  for (let i = 0; i < list.length; i += CHUNK) {
    const slice = list.slice(i, i + CHUNK).join('\n');
    const verified = execFileSync('osascript', ['-l', 'JavaScript', '-e', jxa], {
      input: slice,
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    });
    for (const w of verified.split('\n')) {
      const t = w.trim();
      if (t.length >= 4 && t.length <= 8 && /^[a-z]+$/.test(t)) {
        out.add(t);
        addedInflections++;
      }
    }
  }
  console.log(`NSSpellChecker verified ${addedInflections} / ${list.length} candidate inflections`);
}

const words = [...out].filter((w) => w.length >= 3 && w.length <= 8).sort();
fs.writeFileSync(new URL('../public/words/play.txt', import.meta.url), words.join('\n'));
const by = {};
for (const w of words) by[w.length] = (by[w.length] || 0) + 1;
console.log(words.length, by);
