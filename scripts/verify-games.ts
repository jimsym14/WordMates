/**
 * Pure invariant verification across all 5 updated/new games:
 *   1. Borderline (outline overhaul)
 *   2. Headlines (connections cleanup)
 *   3. Atlas Spin (borderless 2-color globe)
 *   4. Rootline (verified etymology)
 *   5. Foreign Press (real language identification)
 */
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { geoArea, geoContains, geoOrthographic, geoPath } from 'd3-geo';

import {
  COUNTRY_OUTLINES,
  cleanOutlineSetup,
  OUTLINE_EXCLUDED_CODES,
  OUTLINE_REGIONS,
  botOutlineRun,
  buildOutlineDeck,
  outlineDisplayCapital,
  outlineLetterPattern,
  outlineNeighborHint,
  outlineRoundPoints,
  poolForOutlineRegion,
  type OutlineDifficulty,
} from '../src/lib/play/outline';
import { COUNTRY_BY_CODE } from '../src/lib/play/geo';
import {
  CONNECTIONS_PUZZLES,
  connectionsScore,
  evaluateConnectionsGuess,
} from '../src/lib/play/connections';
import {
  ATLAS_COUNTRIES,
  cleanAtlasSetup,
  ATLAS_GLOBE,
  botAtlasRun,
  capitalChoicesFor,
  evaluateAtlasCapital,
  evaluateAtlasSpot,
  pointInCountry,
} from '../src/lib/play/atlas';
import {
  ETYMOLOGY_CATEGORIES,
  ETYMOLOGY_HINT_PENALTY,
  botEtymologyRun,
  buildEtymologyDeck,
  evaluateEtymologyAnswer,
} from '../src/lib/play/etymology';
import { ETYMOLOGY_ENTRIES } from '../src/lib/play/etymology-data';
import {
  LANGUAGE_BY_CODE,
  LANGUAGE_HINT2_PENALTY,
  LANGUAGE_PRINT_HINT1_PENALTY,
  LANGUAGE_PURE_EAR_BONUS,
  LANGUAGE_RADIO_HINT1_PENALTY,
  LANGUAGE_SKIP_TOKEN,
  botLanguageRun,
  buildLanguageDeck,
  isLanguageSkip,
  languageChoicesFor,
  languageRoundPoints,
  matchesLanguageName,
  type LanguageFormat,
  type LanguagePresentation,
  type LanguageTier,
} from '../src/lib/play/language';
import { LANGUAGE_ENTRIES } from '../src/lib/play/language-data';
import { STANDALONE_ENDLESS_DAILY_CAP, computeStandaloneReward } from '../src/lib/rewards/standalone';
import {
  botWordSearchRun,
  dailyWordSearchPuzzle,
  generateWordSearch,
  matchWordSearchSelection,
  snapLineCells,
  WORD_SEARCH_SIZES,
} from '../src/lib/play/word-search';
import { WORD_SEARCH_THEMES } from '../src/lib/play/word-search-data';
import {
  GAME_CATALOG,
  NEW_GAME_WINDOW_DAYS,
  catalogGameBadge,
  isGameNew,
} from '../src/lib/play/catalog';
import {
  PHRASEBOOK_ALL_KINDS,
  PHRASEBOOK_BY_ID,
  PHRASEBOOK_EXERCISES,
  botPhrasebookRun,
  buildPhrasebookDeck,
  dailyPhrasebookDeck,
  encodeSynonymSubmission,
  evaluatePhrasebookAnswer,
  phrasebookChoicesFor,
  phrasebookSynonymColumnsFor,
  phrasebookTileBankFor,
  type PhraseLang,
  type PhraseTier,
} from '../src/lib/play/phrasebook';

function countSvgCommands(d: string): number {
  return (d.match(/[MLZ]/g) ?? []).length;
}

/* ── 1. Borderline ─────────────────────────────────────────────────────── */
{
  const auCmds = countSvgCommands(COUNTRY_OUTLINES['AU'] ?? '');
  assert.ok(auCmds >= 100, `Expected AU >= 100 SVG commands, got ${auCmds}`);

  const excluded = ['SG', 'MC', 'PW', 'BH', 'WS', 'TO', 'SB', 'LU', 'FJ'];
  const fullPool = poolForOutlineRegion('World', 'all');
  for (const code of excluded) {
    assert.ok(OUTLINE_EXCLUDED_CODES.has(code), `Missing excluded code ${code}`);
    assert.ok(!fullPool.some((c) => c.code === code), `Excluded code ${code} leaked into fullPool`);
  }

  for (const c of fullPool) {
    const pattern = outlineLetterPattern(c.name);
    assert.ok(pattern.totalLetters > 0 && pattern.words.length > 0, `Empty letter pattern for ${c.code}`);
    const cap = outlineDisplayCapital(c);
    assert.ok(cap.trim().length > 0, `Empty display capital for ${c.code}`);
    const neighbor = outlineNeighborHint(c);
    assert.ok(neighbor.trim().length > 0, `Empty neighbor hint for ${c.code}`);
  }

  assert.equal(outlineRoundPoints(false, 0, 0), 0, 'Skipped round must score 0 pts');

  const diffs: OutlineDifficulty[] = ['iconic', 'standard', 'all'];
  for (const region of OUTLINE_REGIONS) {
    for (const diff of diffs) {
      const deck = buildOutlineDeck('verify-seed', region, 5, diff);
      assert.ok(deck.length > 0, `Empty outline deck for ${region}/${diff}`);
      for (const c of deck) {
        assert.ok(!OUTLINE_EXCLUDED_CODES.has(c.code), `Excluded ${c.code} in deck ${region}/${diff}`);
      }
      const bot = botOutlineRun('verify-seed', { region, count: 5, difficulty: diff }, 'steady');
      assert.equal(bot.steps.length, deck.length);
      assert.ok(bot.score >= 0);
    }
  }
  console.log(`PASS Borderline: AU=${auCmds} cmds, fullPool=${fullPool.length}, excluded=${excluded.length}`);
}

/* ── 2. Headlines (Connections) ────────────────────────────────────────── */
{
  assert.equal(CONNECTIONS_PUZZLES.length, 40, `Expected 40 puzzles, got ${CONNECTIONS_PUZZLES.length}`);
  const banned = ['SHIRRED', 'KEYLIME', 'NEON SIGN WORDS', 'BLUE PLATE'];
  for (const p of CONNECTIONS_PUZZLES) {
    const tiers = new Set(p.groups.map((g) => g.tier));
    assert.deepEqual([...tiers].sort(), [0, 1, 2, 3], `Bad tiers in ${p.id}`);
    const allWords = p.groups.flatMap((g) => g.words);
    assert.equal(allWords.length, 16, `Expected 16 words in ${p.id}`);
    const uniq = new Set(allWords);
    assert.equal(uniq.size, 16, `Duplicate words in ${p.id}: ${allWords.join(', ')}`);
    for (const w of allWords) {
      assert.equal(w, w.toUpperCase(), `Non-uppercase word "${w}" in ${p.id}`);
    }
    const blob = JSON.stringify(p).toUpperCase();
    for (const b of banned) {
      assert.ok(!blob.includes(b), `Banned string "${b}" found in ${p.id}`);
    }
  }
  const sample = CONNECTIONS_PUZZLES[0];
  const exact = evaluateConnectionsGuess(sample, [...sample.groups[0].words], [], []);
  assert.equal(exact.ok, true);
  if (exact.ok) assert.equal(exact.matchedTier, 0);

  const oneAwayGuess = [
    sample.groups[0].words[0],
    sample.groups[0].words[1],
    sample.groups[0].words[2],
    sample.groups[1].words[0],
  ];
  const near = evaluateConnectionsGuess(sample, oneAwayGuess, [], []);
  assert.equal(near.ok, false);
  if (!near.ok) assert.equal(near.oneAway, true);

  const missGuess = [
    sample.groups[0].words[0],
    sample.groups[1].words[0],
    sample.groups[2].words[0],
    sample.groups[3].words[0],
  ];
  const miss = evaluateConnectionsGuess(sample, missGuess, [], []);
  assert.equal(miss.ok, false);
  if (!miss.ok) assert.equal(miss.oneAway, false);

  assert.ok(connectionsScore([0, 1, 2, 3], 0, false) > connectionsScore([0, 1, 2, 3], 2, true));
  console.log(`PASS Headlines: ${CONNECTIONS_PUZZLES.length} puzzles verified, 0 banned strings`);
}

/* ── 3. Atlas Spin ─────────────────────────────────────────────────────── */
{
  assert.ok(ATLAS_GLOBE.land.length >= 100, `Expected >= 100 land rings, got ${ATLAS_GLOBE.land.length}`);
  assert.ok(ATLAS_COUNTRIES.length >= 100, `Expected >= 100 atlas countries, got ${ATLAS_COUNTRIES.length}`);

  assert.equal(pointInCountry(36.7, -119.7, 'US'), true, 'California must be inside US');
  assert.equal(pointInCountry(37.5, 14.1, 'IT'), true, 'Sicily must be inside IT');
  assert.equal(pointInCountry(37.98, 23.73, 'GR'), true, 'Athens must be inside GR');
  assert.equal(pointInCountry(-35.28, 149.13, 'AU'), true, 'Canberra must be inside AU');
  assert.equal(pointInCountry(-25, 134, 'AU'), true, 'Central Australia must be inside AU');
  assert.ok(evaluateAtlasSpot(-33.87, 151.21, COUNTRY_BY_CODE.get('AU')!).borderKm <= 15, 'Sydney Harbour must be within coastal simplification tolerance of AU');

  const gr = COUNTRY_BY_CODE.get('GR')!;
  for (const country of ATLAS_COUNTRIES) {
    const pin = evaluateAtlasSpot(country.capitalLat!, country.capitalLon!, country);
    assert.equal(pin.points, 1150, country.code + ' exact capital should earn full bonus');
    const choices = capitalChoicesFor(country, 'verify', 0);
    assert.equal(choices.filter((choice) => evaluateAtlasCapital(choice, country, 'choices', 1000, 0).correct).length, 1);
  }
  assert.equal(cleanAtlasSetup({ region: 'Oceania', count: 8 }).count, 3);
  assert.equal(cleanOutlineSetup({ region: 'Oceania', count: 8 }).count, 3);
  const spotCap = evaluateAtlasSpot(37.98, 23.73, gr);
  assert.equal(spotCap.inside, true);
  assert.equal(spotCap.capitalHit, true);
  assert.equal(spotCap.points, 1150, `Expected 1150 for GR capital hit, got ${spotCap.points}`);

  const spotIn = evaluateAtlasSpot(40.64, 22.94, gr);
  assert.equal(spotIn.inside, true);
  assert.equal(spotIn.capitalHit, false);
  assert.equal(spotIn.points, 1000, `Expected 1000 for GR non-capital inside, got ${spotIn.points}`);

  const spotOut = evaluateAtlasSpot(51.5, -0.1, gr);
  assert.equal(spotOut.inside, false);
  assert.ok(spotOut.borderKm > 1500, `Expected London->GR borderKm > 1500, got ${spotOut.borderKm}`);
  assert.ok(spotOut.points > 0 && spotOut.points < 300, `Expected London->GR pts in (0,300), got ${spotOut.points}`);

  const capGr = evaluateAtlasCapital('athens', gr, 'type', 3000, 0);
  assert.equal(capGr.correct, true);
  const lk = COUNTRY_BY_CODE.get('LK')!;
  const capLk = evaluateAtlasCapital('colombo', lk, 'type', 3000, 0);
  assert.equal(capLk.correct, true, 'Sri Lanka should accept Colombo alias');

  const choices = capitalChoicesFor(gr, 'verify-seed', 0);
  assert.equal(choices.length, 4);
  assert.equal(new Set(choices).size, 4);
  assert.ok(choices.includes(gr.commonCapital ?? gr.capital));

  const botSpot = botAtlasRun('verify-seed', { mode: 'spot', region: 'World', inputMode: 'choices', count: 5 }, 'steady');
  const botCap = botAtlasRun('verify-seed', { mode: 'capitals', region: 'Europe', inputMode: 'type', count: 5 }, 'sharp');
  assert.equal(botSpot.steps.length, 5);
  assert.equal(botCap.steps.length, 5);

  // d3-geo spherical winding & hemisphere-clipping checks (guards against land/sea inversion & chords)
  for (const [i, ring] of ATLAS_GLOBE.land.entries()) {
    const a = geoArea({ type: 'Polygon', coordinates: [ring] });
    assert.ok(Number.isFinite(a) && a > 0 && a < Math.PI * 2, `Land ring #${i} invalid spherical area: ${a}`);
  }
  for (const [code, rings] of Object.entries(ATLAS_GLOBE.countries)) {
    for (const ring of rings) {
      const a = geoArea({ type: 'Polygon', coordinates: [ring] });
      assert.ok(Number.isFinite(a) && a > 0 && a < Math.PI * 2, `Country ${code} invalid spherical area: ${a}`);
    }
  }
  const landFc: any = {
    type: 'FeatureCollection',
    features: ATLAS_GLOBE.land.map((r) => ({
      type: 'Feature',
      properties: {},
      geometry: { type: 'Polygon', coordinates: [r] },
    })),
  };
  for (const [label, pt] of [
    ['Tokyo', [139.69, 35.69]],
    ['Sydney', [151.2, -33.87]],
    ['London', [-0.12, 51.51]],
    ['Cairo', [31.23, 30.04]],
    ['Chicago', [-87.63, 41.88]],
    ['Buenos Aires', [-58.38, -34.6]],
  ] as const) {
    assert.equal(geoContains(landFc, [pt[0], pt[1]]), true, `Expected ${label} to be land`);
  }
  for (const [label, pt] of [
    ['Pacific', [160, 20]],
    ['Indian', [80, -20]],
    ['Atlantic', [-30, 25]],
  ] as const) {
    assert.equal(geoContains(landFc, [pt[0], pt[1]]), false, `Expected ${label} to be ocean`);
  }
  const rotations: [number, number][] = [
    [115, 18], [0, 20], [180, 0], [-95, 38], [20, 0], [135, -25],
    [-60, -20], [75, 22], [0, 75], [0, -75], [-150, 15], [45, 45],
  ];
  for (const [lon, lat] of rotations) {
    const proj = geoOrthographic().clipAngle(90).translate([200, 200]).scale(180).rotate([-lon, -lat]);
    const pathStr = geoPath(proj)(landFc) ?? '';
    assert.ok(pathStr.length > 50, `Empty projected path at (${lon}, ${lat})`);
    assert.ok(!pathStr.includes('NaN'), `NaN in projected path at (${lon}, ${lat})`);
  }
  console.log(`PASS Atlas Spin: ${ATLAS_GLOBE.land.length} land rings, ${ATLAS_COUNTRIES.length} countries, d3-geo winding + 12 rotations clean`);
}

/* ── 4. Rootline (Etymology) ───────────────────────────────────────────── */
{
  assert.ok(ETYMOLOGY_ENTRIES.length >= 140, `Expected >= 140 entries, got ${ETYMOLOGY_ENTRIES.length}`);
  const greekCount = ETYMOLOGY_ENTRIES.filter((e) => e.category === 'Greek Roots' || /greek/i.test(e.originLang)).length;
  assert.ok(greekCount >= 70, `Expected >= 70 Greek entries, got ${greekCount}`);

  for (const cat of ETYMOLOGY_CATEGORIES) {
    const deck = buildEtymologyDeck('verify-seed', cat, 5);
    assert.equal(deck.length, 5, `Expected 5 questions for ${cat}`);
    for (const q of deck) {
      assert.equal(q.options.length, 4, `Expected 4 options for ${q.entryId}`);
      assert.equal(new Set(q.options).size, 4, `Duplicate options for ${q.entryId}`);
      assert.ok(q.options.includes(q.answer), `Missing answer in options for ${q.entryId}`);
    }
  }

  const sampleDeck = buildEtymologyDeck('verify-seed', 'Greek Roots', 5);
  const q0 = sampleDeck[0];
  const noHint = evaluateEtymologyAnswer(q0, q0.answer, 4000, 0, false, 'choices');
  const withHint = evaluateEtymologyAnswer(q0, q0.answer, 4000, 0, true, 'choices');
  const typedOk = evaluateEtymologyAnswer(q0, q0.answer.toLowerCase(), 4000, 0, false, 'type');
  assert.equal(noHint.correct, true);
  assert.equal(withHint.correct, true);
  assert.equal(typedOk.correct, true);
  assert.equal(noHint.points - withHint.points, ETYMOLOGY_HINT_PENALTY, `Expected hint penalty ${ETYMOLOGY_HINT_PENALTY}`);

  for (const lvl of ['easy', 'steady', 'sharp'] as const) {
    const bot = botEtymologyRun('verify-seed', { category: 'All Origins', count: 5, inputMode: 'choices' }, lvl);
    assert.equal(bot.steps.length, 5);
  }
  console.log(`PASS Rootline: ${ETYMOLOGY_ENTRIES.length} entries (${greekCount} Greek), hint penalty=-${ETYMOLOGY_HINT_PENALTY}`);
}

/* ── 5. Foreign Press (Language ID — Radio + Print + 54 Neural Languages) ─ */
{
  assert.equal(LANGUAGE_ENTRIES.length, 54, `Expected 54 languages, got ${LANGUAGE_ENTRIES.length}`);
  const deepEntries = LANGUAGE_ENTRIES.filter((l) => l.tier === 'deep');
  assert.equal(deepEntries.length, 18, `Expected 18 Deep Cuts languages, got ${deepEntries.length}`);
  const audioRoot = join(process.cwd(), 'public', 'audio', 'foreign');
  let verifiedClips = 0;

  for (const lang of LANGUAGE_ENTRIES) {
    const needle = lang.name.toLowerCase();
    assert.ok(lang.audioTell && lang.audioTell.length > 15, `Missing audioTell for ${lang.code}`);
    assert.ok(lang.soundAlikeCodes.length >= 3, `Need >= 3 soundAlikeCodes for ${lang.code}`);
    if (lang.tier === 'deep') {
      assert.ok(lang.deepBucket, `Missing deepBucket for Deep Cut ${lang.code}`);
    }
    for (const sc of lang.soundAlikeCodes) {
      assert.notEqual(sc, lang.code, `Self sound-alike for ${lang.code}`);
      assert.ok(LANGUAGE_BY_CODE.has(sc), `Unknown soundAlikeCode ${sc} in ${lang.code}`);
    }
    for (let sIdx = 0; sIdx < lang.sentences.length; sIdx++) {
      const s = lang.sentences[sIdx];
      assert.ok(!s.text.toLowerCase().includes(needle), `Sentence leak for ${lang.code}: ${s.text}`);
      const mp3 = join(audioRoot, `${lang.code}-s${sIdx}.mp3`);
      assert.ok(existsSync(mp3), `Missing sentence audio: ${mp3}`);
      assert.ok(statSync(mp3).size > 1500, `Suspiciously small sentence audio: ${mp3}`);
      verifiedClips++;
    }
    for (let wIdx = 0; wIdx < lang.wordTrios.length; wIdx++) {
      const mp3 = join(audioRoot, `${lang.code}-w${wIdx}.mp3`);
      assert.ok(existsSync(mp3), `Missing trio audio: ${mp3}`);
      assert.ok(statSync(mp3).size > 1500, `Suspiciously small trio audio: ${mp3}`);
      verifiedClips++;
    }
  }

  // Global Mix must NEVER leak Deep Cuts so Normal & Daily difficulty stays smooth & welcoming
  for (let s = 0; s < 10; s++) {
    const gDeck = buildLanguageDeck(`global-check-${s}`, 'global', 'sentences', 10);
    assert.ok(
      gDeck.every((c) => LANGUAGE_BY_CODE.get(c.code)?.tier !== 'deep'),
      'Global Mix leaked a Deep Cuts language!'
    );
  }

  // Deep Cuts stratified dealing: every 5-card run must hit all 4 regional buckets with zero back-to-back repeats
  for (let s = 0; s < 20; s++) {
    const dDeck = buildLanguageDeck(`deep-check-${s}`, 'deep', 'sentences', 5);
    assert.equal(dDeck.length, 5);
    const buckets = dDeck.map((c) => LANGUAGE_BY_CODE.get(c.code)?.deepBucket);
    assert.equal(new Set(buckets).size, 4, `Deep Cuts seed ${s} missed a regional bucket: ${buckets.join(',')}`);
    for (let i = 1; i < buckets.length; i++) {
      assert.notEqual(buckets[i], buckets[i - 1], `Back-to-back same-region Deep Cuts in seed ${s}: ${buckets.join(',')}`);
    }
  }

  // Cantonese must match Cantonese, NOT Chinese!
  assert.equal(matchesLanguageName('Cantonese', LANGUAGE_BY_CODE.get('yue')!), true);
  assert.equal(matchesLanguageName('Cantonese', LANGUAGE_BY_CODE.get('zh')!), false);

  const tiers: LanguageTier[] = ['scripts', 'global', 'cousins', 'deep'];
  const formats: LanguageFormat[] = ['sentences', 'words'];
  const presentations: LanguagePresentation[] = ['radio', 'print'];
  for (const tier of tiers) {
    for (const format of formats) {
      const deck = buildLanguageDeck('verify-seed', tier, format, 5);
      assert.equal(deck.length, 5, `Expected 5 cards for ${tier}/${format}`);
      for (let i = 0; i < deck.length; i++) {
        assert.ok(deck[i].audioUrl.startsWith('/audio/foreign/') && deck[i].audioUrl.endsWith('.mp3'), `Bad audioUrl: ${deck[i].audioUrl}`);
        for (const pres of presentations) {
          const choices = languageChoicesFor(deck[i].code, tier, 'verify-seed', i, pres);
          assert.equal(choices.length, 4, `Expected 4 choices for ${deck[i].code}/${pres}`);
          assert.equal(new Set(choices.map((c) => c.code)).size, 4, `Duplicate choices for ${deck[i].code}/${pres}`);
          assert.ok(choices.some((c) => c.code === deck[i].code), `Missing target in choices for ${deck[i].code}/${pres}`);
        }
      }
    }
  }

  // Radio scoring: Pure Ear (+100) vs Hint 1 Transcribe (−70, no Pure Ear) vs Hint 2 Narrow-to-4 (−90)
  const r0 = languageRoundPoints(true, 4000, 0, 0, 'radio');
  const r1 = languageRoundPoints(true, 4000, 0, 1, 'radio');
  const r2 = languageRoundPoints(true, 4000, 0, 2, 'radio');
  assert.equal(r0 - r1, LANGUAGE_PURE_EAR_BONUS + LANGUAGE_RADIO_HINT1_PENALTY, 'Radio H0->H1 delta');
  assert.equal(r1 - r2, LANGUAGE_HINT2_PENALTY, 'Radio H1->H2 delta');

  // Print scoring: Hint 1 (−40) vs Hint 2 (−90)
  const p0 = languageRoundPoints(true, 4000, 0, 0, 'print');
  const p1 = languageRoundPoints(true, 4000, 0, 1, 'print');
  const p2 = languageRoundPoints(true, 4000, 0, 2, 'print');
  assert.equal(p0 - p1, LANGUAGE_PRINT_HINT1_PENALTY, 'Print H0->H1 delta');
  assert.equal(p1 - p2, LANGUAGE_HINT2_PENALTY, 'Print H1->H2 delta');

  assert.equal(languageRoundPoints(false, 4000, 0, 0, 'radio'), 0);
  assert.ok(isLanguageSkip(LANGUAGE_SKIP_TOKEN));
  assert.equal(matchesLanguageName(LANGUAGE_SKIP_TOKEN, LANGUAGE_BY_CODE.get('el')!), false);

  const botLang = botLanguageRun(
    'verify-seed',
    { tier: 'deep', format: 'sentences', presentation: 'radio', inputMode: 'type', count: 5 },
    'steady'
  );
  assert.equal(botLang.steps.length, 5);
  console.log(
    `PASS Foreign Press: ${LANGUAGE_ENTRIES.length} languages (18 Deep Cuts stratified), ${verifiedClips} neural MP3 clips verified, Pure Ear=+${LANGUAGE_PURE_EAR_BONUS}`
  );
}

/* ── 6. Standalone Rewards Parity ──────────────────────────────────────── */
{
  const aDaily = computeStandaloneReward({
    game: 'atlas',
    mode: 'daily',
    runId: '2026-12-30',
    score: 4800,
    rounds: 5,
    solved: 5,
  });
  assert.equal(aDaily.xp, 80, `Expected atlas daily XP 80 (20 + min(60, 4800/80)), got ${aDaily.xp}`);
  assert.equal(aDaily.coins, 27, `Expected atlas daily coins 27 (7 + 20), got ${aDaily.coins}`);
  assert.equal(aDaily.throttled, false);

  const eDaily = computeStandaloneReward({
    game: 'etymology',
    mode: 'daily',
    runId: '2026-12-30',
    score: 1000,
    rounds: 5,
    solved: 4,
  });
  assert.equal(eDaily.xp, 60);
  assert.equal(eDaily.coins, 20);

  const lDaily = computeStandaloneReward({
    game: 'language',
    mode: 'daily',
    runId: '2026-12-30',
    score: 999999,
    rounds: 5,
    solved: 99,
  });
  assert.equal(lDaily.clampedSolved, 5);
  assert.equal(lDaily.clampedScore, 1500, 'Fake language score must clamp to rounds * 300');
  assert.equal(lDaily.xp, 80);
  assert.equal(lDaily.coins, 27);

  const zero = computeStandaloneReward({
    game: 'language',
    mode: 'endless',
    runId: 'fp-endless-123456',
    score: 0,
    rounds: 3,
    solved: 0,
  });
  assert.equal(zero.xp, 0);
  assert.equal(zero.coins, 0);

  const shortEndless = computeStandaloneReward({
    game: 'etymology',
    mode: 'endless',
    runId: 'rt-endless-1',
    score: 250,
    rounds: 1,
    solved: 1,
  });
  const fullEndless = computeStandaloneReward({
    game: 'etymology',
    mode: 'endless',
    runId: 'rt-endless-5',
    score: 250,
    rounds: 5,
    solved: 1,
  });
  assert.ok(shortEndless.xp < fullEndless.xp, `Short endless (${shortEndless.xp}) should prorate below 5-round base (${fullEndless.xp})`);

  const throttled = computeStandaloneReward(
    {
      game: 'atlas',
      mode: 'endless',
      runId: 'atlas-endless-cap',
      score: 4800,
      rounds: 5,
      solved: 4,
    },
    STANDALONE_ENDLESS_DAILY_CAP
  );
  assert.equal(throttled.throttled, true);
  assert.equal(throttled.xp, Math.round(74 * 0.1));
  assert.equal(throttled.coins, Math.round(25 * 0.1));

  const wsDaily = computeStandaloneReward({
    game: 'wordsearch',
    mode: 'daily',
    runId: '2026-12-30',
    score: 1600,
    rounds: 1,
    solved: 1,
  });
  assert.ok(wsDaily.xp >= 35 && wsDaily.coins >= 12, `Unexpected wsDaily reward: ${JSON.stringify(wsDaily)}`);

  console.log(`PASS Standalone Rewards: daily(a=${aDaily.xp}/${aDaily.coins}, e=${eDaily.xp}/${eDaily.coins}, l=${lDaily.xp}/${lDaily.coins}, ws=${wsDaily.xp}/${wsDaily.coins}), throttled=${throttled.xp}/${throttled.coins}`);
}

/* ── 7. Word Search (Sopa de Letras) ──────────────────────────────────── */
{
  assert.equal(WORD_SEARCH_THEMES.length, 40, `Expected 40 themes, got ${WORD_SEARCH_THEMES.length}`);
  const seenIds = new Set<string>();
  for (const t of WORD_SEARCH_THEMES) {
    assert.ok(!seenIds.has(t.id), `Duplicate theme id ${t.id}`);
    seenIds.add(t.id);
    assert.ok(t.words.length >= 10, `Theme ${t.id} has too few words: ${t.words.length}`);
    assert.equal(new Set(t.words).size, t.words.length, `Duplicate words in theme ${t.id}`);
    for (const w of t.words) {
      assert.match(w, /^[A-Z]{4,9}$/, `Invalid word "${w}" in theme ${t.id}`);
    }
  }

  for (const meta of WORD_SEARCH_SIZES) {
    const p1 = generateWordSearch('ws-verify', meta.id);
    const p2 = generateWordSearch('ws-verify', meta.id);
    assert.deepEqual(p1.grid, p2.grid, `Non-deterministic Word Search grid for ${meta.id}`);
    assert.equal(p1.rows, meta.dim);
    assert.equal(p1.cols, meta.dim);
    assert.equal(p1.grid.length, meta.dim * meta.dim);
    assert.equal(p1.placements.length, p1.words.length);
    for (const pl of p1.placements) {
      const spelled = pl.cells.map((idx) => p1.grid[idx]).join('');
      assert.equal(spelled, pl.word, `Placement mismatch for ${pl.word}: got ${spelled}`);
      assert.ok(matchWordSearchSelection(p1, pl.cells)?.word === pl.word, `Forward match failed for ${pl.word}`);
      assert.ok(matchWordSearchSelection(p1, [...pl.cells].reverse())?.word === pl.word, `Reverse match failed for ${pl.word}`);
    }
    const bot = botWordSearchRun('ws-verify', p1, 'steady');
    assert.equal(bot.steps.length, p1.words.length);
    assert.ok(bot.finalScore > 0);
  }

  const daily = dailyWordSearchPuzzle('2026-12-30');
  assert.equal(daily.size, 'classic');
  assert.equal(daily.words.length, 8);

  // 8-way straight snapping check
  assert.deepEqual(snapLineCells(10, 10, 0, 4), [0, 1, 2, 3, 4], 'Horizontal snap');
  assert.deepEqual(snapLineCells(10, 10, 0, 30), [0, 10, 20, 30], 'Vertical snap');
  assert.deepEqual(snapLineCells(10, 10, 0, 33), [0, 11, 22, 33], 'Diagonal snap');

  console.log(`PASS Word Search: ${WORD_SEARCH_THEMES.length} themes, deterministic quick/classic/mega + daily + 8-way snap`);
}

// ── 8. PLAY DICTIONARY (3–8 letter Trail/Rack/Splice/Hot Type) ─────────────
{
  const fs = require('fs') as typeof import('fs');
  const path = require('path') as typeof import('path');
  const dictPath = path.join(process.cwd(), 'public', 'words', 'play.txt');
  const words = new Set(fs.readFileSync(dictPath, 'utf8').split('\n').filter(Boolean));
  const mustHave = [
    'sweeter', 'sweetest', 'fastest', 'tallest', 'smallest', 'brighter', 'smarter', 'stronger',
    'dropped', 'planned', 'skipped', 'grabbed', 'hitting', 'planning', 'funnier', 'heavier', 'prettier',
  ];
  for (const w of mustHave) {
    assert.ok(words.has(w), `Expected everyday inflection "${w}" in public/words/play.txt`);
  }
  for (const bad of ['chairest', 'bookest', 'thusest', 'tableest']) {
    assert.ok(!words.has(bad), `Unexpected bogus inflection "${bad}" in public/words/play.txt`);
  }
  console.log(`PASS Play Dictionary: ${words.size} words, comparatives/superlatives & CVC inflections verified`);
}

/* ── 9. Phrasebook (Greek & Spanish Word Studio) ───────────────────────── */
{
  assert.equal(PHRASEBOOK_EXERCISES.length, 150, `Expected 150 exercises, got ${PHRASEBOOK_EXERCISES.length}`);
  const ids = new Set(PHRASEBOOK_EXERCISES.map((e) => e.id));
  assert.equal(ids.size, 150, 'Duplicate exercise IDs in Phrasebook');

  const langs: PhraseLang[] = ['el', 'es'];
  const tiers: PhraseTier[] = ['starter', 'everyday', 'fluent'];
  for (const lang of langs) {
    for (const tier of tiers) {
      for (const kind of PHRASEBOOK_ALL_KINDS) {
        const subset = PHRASEBOOK_EXERCISES.filter((e) => e.lang === lang && e.tier === tier && e.kind === kind);
        assert.equal(subset.length, 5, `Expected 5 ${lang}/${tier}/${kind}, got ${subset.length}`);
      }
    }
  }

  let mp3Count = 0;
  for (const ex of PHRASEBOOK_EXERCISES) {
    assert.ok(ex.audioText.trim().length > 0, `Empty audioText in ${ex.id}`);
    assert.ok(ex.note.trim().length >= 10, `Short/missing linguistic note in ${ex.id}`);
    assert.ok(ex.vocabWord.trim().length > 0 && ex.vocabMeaning.trim().length > 0, `Missing vocab card in ${ex.id}`);
    if (ex.lang === 'el') {
      assert.ok(Boolean(ex.phonetic?.trim()), `Greek entry ${ex.id} missing phonetic guide`);
    }

    if (ex.kind === 'cloze') {
      const blanks = ex.sentence.split('___').length - 1;
      assert.equal(blanks, 1, `Cloze ${ex.id} must have exactly one ___, found ${blanks}`);
      assert.equal(new Set([ex.answer, ...ex.distractors]).size, 4, `Duplicate choices in ${ex.id}`);
      assert.equal(phrasebookChoicesFor(ex, 'seed', 0).length, 4);
    } else if (ex.kind === 'word_meaning') {
      assert.equal(new Set([ex.answer, ...ex.distractors]).size, 4, `Duplicate choices in ${ex.id}`);
    } else if (ex.kind === 'sentence_meaning') {
      if (ex.style === 'tiles') {
        assert.ok(ex.answerTokens && ex.answerTokens.length >= 2, `Missing tokens in ${ex.id}`);
        assert.equal(ex.answerTokens.join(' '), ex.answer, `Tokens do not join cleanly to answer in ${ex.id}`);
        const bank = phrasebookTileBankFor(ex, 'seed', 0);
        assert.equal(new Set(bank.map((t) => t.uid)).size, bank.length, `Duplicate tile uids in ${ex.id}`);
      } else {
        assert.ok(ex.distractors && ex.distractors.length === 3, `Missing distractors in ${ex.id}`);
        assert.equal(new Set([ex.answer, ...ex.distractors]).size, 4, `Duplicate choices in ${ex.id}`);
      }
    } else if (ex.kind === 'synonyms') {
      const all = ex.pairs.flatMap((p) => [p.left, p.right]);
      assert.equal(new Set(all).size, 8, `Duplicate words in synonym board ${ex.id}`);
      const cols = phrasebookSynonymColumnsFor(ex, 'seed', 0);
      assert.equal(cols.left.length, 4);
      assert.equal(cols.right.length, 4);
    } else if (ex.kind === 'translate_type') {
      const exact = evaluatePhrasebookAnswer(ex, ex.canonical, 2500, 0, false);
      assert.equal(exact.correct, true, `Canonical rejected for ${ex.id}`);
      assert.equal(exact.quality, 'exact', `Expected exact for ${ex.id}`);
    }

    const mp3Path = join(process.cwd(), 'public', 'audio', 'phrasebook', `${ex.id}.mp3`);
    assert.ok(existsSync(mp3Path), `Missing Phrasebook MP3: ${mp3Path}`);
    assert.ok(statSync(mp3Path).size > 1500, `Phrasebook MP3 too small: ${mp3Path}`);
    mp3Count++;
  }

  // Forgiving grader checks
  const elNight = PHRASEBOOK_BY_ID.get('el-a1-type-01')!;
  const romRes = evaluatePhrasebookAnswer(elNight, 'kalinixta', 2000, 0, false);
  assert.equal(romRes.correct, true);
  assert.equal(romRes.quality, 'romanized');

  const esThink = PHRASEBOOK_BY_ID.get('es-b1-type-01')!;
  const typoRes = evaluatePhrasebookAnswer(esThink, 'estoy pensandp en ti', 2000, 0, false);
  assert.equal(typoRes.correct, true);
  assert.equal(typoRes.quality, 'typo');

  // Accent-missing check on Spanish
  const elNoWorry = PHRASEBOOK_BY_ID.get('el-b1-type-03')!;
  const accentEl = evaluatePhrasebookAnswer(elNoWorry, 'μην ανησυχεις', 2000, 0, false);
  assert.equal(accentEl.correct, true);
  assert.equal(accentEl.quality, 'accent');

  // Negation guard: never forgive flipping "don't worry" into affirmative
  const negFail = evaluatePhrasebookAnswer(elNoWorry, 'ανησυχείς', 2000, 0, false);
  assert.equal(negFail.correct, false);

  // Synonym pair verification
  const synEx = PHRASEBOOK_BY_ID.get('el-a1-syn-01')!;
  const synOk = evaluatePhrasebookAnswer(synEx, encodeSynonymSubmission([[0, 0], [1, 1], [2, 2], [3, 3]], 1), 4000, 0, false);
  assert.equal(synOk.correct, true);
  assert.ok(synOk.points >= 95);
  const synBad = evaluatePhrasebookAnswer(synEx, encodeSynonymSubmission([[0, 1], [1, 0], [2, 2], [3, 3]], 0), 4000, 0, false);
  assert.equal(synBad.correct, false);

  // Variety wave deck invariants across 20 seeds
  for (let s = 0; s < 20; s++) {
    const deck6 = buildPhrasebookDeck(`v-${s}`, 'both', 'starter', 'all', 6);
    assert.equal(deck6.length, 6);
    assert.equal(new Set(deck6.map((e) => e.kind)).size, 5, `6-card deck seed v-${s} missed an exercise kind`);
    assert.ok(deck6.some((e) => e.lang === 'el') && deck6.some((e) => e.lang === 'es'), `Bilingual deck missing a language`);
    const focused10 = buildPhrasebookDeck(`f-${s}`, 'el', 'everyday', 'cloze', 10);
    assert.equal(focused10.length, 10);
    assert.equal(new Set(focused10.map((e) => e.id)).size, 10, `Duplicate IDs in focused 10-card deck`);
  }

  // Daily escalating deck check
  const dailyPb = dailyPhrasebookDeck('2027-01-02', 'both');
  assert.equal(dailyPb.length, 6);
  assert.equal(dailyPb[0].tier, 'starter');
  assert.equal(dailyPb[5].tier, 'fluent');
  assert.equal(new Set(dailyPb.map((e) => e.kind)).size, 5);

  // Bot run & standalone rewards checks
  for (const level of ['easy', 'steady', 'sharp'] as const) {
    const bot = botPhrasebookRun('pb-seed', { lang: 'both', tier: 'everyday', focus: 'all', count: 6 }, level);
    assert.equal(bot.steps.length, 6);
    assert.ok(bot.score >= 0);
  }
  const pbReward = computeStandaloneReward({
    game: 'phrasebook',
    mode: 'daily',
    runId: '2027-01-02',
    score: 1200,
    rounds: 6,
    solved: 6,
  });
  assert.ok(pbReward.xp >= 20 && pbReward.xp <= 90 && pbReward.coins >= 7 && pbReward.coins <= 28);

  console.log(`PASS Phrasebook: 150 exercises (75 EL + 75 ES), ${mp3Count} MP3s verified, grader + waves + rewards OK`);
}

/* ── 10. Auto-expiring 30-day "New" Badges & Separate Greek/Spanish ────── */
{
  assert.equal(NEW_GAME_WINDOW_DAYS, 30);
  // Zero hardcoded 'New' badge strings anywhere in catalog
  for (const entry of GAME_CATALOG) {
    assert.notEqual(entry.badge?.trim().toLowerCase(), 'new', `Found hardcoded New badge on ${entry.id}`);
  }
  const greekEntry = GAME_CATALOG.find((e) => e.id === 'greek');
  const spanishEntry = GAME_CATALOG.find((e) => e.id === 'spanish');
  assert.ok(greekEntry && spanishEntry, 'Expected separate greek and spanish catalog entries');
  assert.equal(greekEntry.addedAt, '2027-01-02');
  assert.equal(spanishEntry.addedAt, '2027-01-02');
  assert.equal(catalogGameBadge(greekEntry, Date.parse('2027-01-02T12:00:00Z')), 'New');
  assert.equal(catalogGameBadge(greekEntry, Date.parse('2027-01-31T12:00:00Z')), 'New'); // 29 days old
  assert.equal(isGameNew(greekEntry, Date.parse('2027-02-01T00:00:00Z')), false); // 30 days old
  assert.equal(catalogGameBadge(greekEntry, Date.parse('2027-02-01T12:00:00Z')), undefined);
  assert.equal(catalogGameBadge(spanishEntry, Date.parse('2027-02-16T12:00:00Z')), undefined);

  // Permanent badges remain intact regardless of age
  const speedEntry = GAME_CATALOG.find((e) => e.id === 'speed')!;
  const imposterEntry = GAME_CATALOG.find((e) => e.id === 'imposter')!;
  const asksEntry = GAME_CATALOG.find((e) => e.id === 'asks')!;
  assert.equal(catalogGameBadge(speedEntry, Date.parse('2027-05-01T00:00:00Z')), 'Timed');
  assert.equal(catalogGameBadge(imposterEntry, Date.parse('2027-05-01T00:00:00Z')), 'Party');
  assert.equal(catalogGameBadge(asksEntry, Date.parse('2027-05-01T00:00:00Z')), 'Duel');

  // Games added 2026-12-27 are New on 2027-01-02 (6 days old) and auto-expire on 2027-01-26 (30 days old)
  const tabooEntry = GAME_CATALOG.find((e) => e.id === 'taboo')!;
  assert.equal(catalogGameBadge(tabooEntry, Date.parse('2027-01-02T12:00:00Z')), 'New');
  assert.equal(catalogGameBadge(tabooEntry, Date.parse('2027-01-26T12:00:00Z')), undefined);
  console.log(`PASS Catalog Badges: ${GAME_CATALOG.length} games, 30-day auto-expiry + separate Greek/Spanish verified`);
}

console.log('\nALL 10 VERIFICATION SUITES PASSED!');
