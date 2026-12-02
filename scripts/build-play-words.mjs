/**
 * Builds public/words/play.txt: the dictionary for Rack, Trail and Splice (3–8 letters).
 * 4–6 letters come from the game's own lists. 3, 7 and 8 letters come from the system
 * word list (/usr/share/dict/web2), filtered and extended with regular inflections.
 * Run: node scripts/build-play-words.mjs
 */
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const v = {};
for (const n of [4, 5, 6]) v[n] = new Set(require(`../src/data/words/valid-${n}.json`));
const web = fs.readFileSync('/usr/share/dict/web2', 'utf8').split('\n').filter((w) => /^[a-z]+$/.test(w));
const W = new Set(web);

const out = new Set([...v[4], ...v[5], ...v[6]]);
// 3 letters: a system word that also shows up inflected in the main lists.
for (const w of web) {
  if (w.length !== 3) continue;
  if (v[4].has(w + 's') || v[5].has(w + 'ed') || v[5].has(w + 'er') || v[6].has(w + 'ing') || v[5].has(w + 'es') || v[4].has(w + 'y')) out.add(w);
}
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
const words = [...out].filter((w) => w.length >= 3 && w.length <= 8).sort();
fs.writeFileSync(new URL('../public/words/play.txt', import.meta.url), words.join('\n'));
const by = {};
for (const w of words) by[w.length] = (by[w.length] || 0) + 1;
console.log(words.length, by);
