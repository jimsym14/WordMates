/**
 * Zero-JSON, lightweight constants & rules strings shared by setup modals,
 * home hub, and `/play/[id]` shell so opening a modal or lobby never pulls
 * large map/country/etymology/trivia/language datasets into the client bundle.
 */

export const ATLAS_REGIONS = [
  'World',
  'Europe',
  'Americas',
  'Asia',
  'Africa',
  'Oceania',
] as const;
export type AtlasRegionFilter = (typeof ATLAS_REGIONS)[number];

export const ATLAS_REGION_COUNTS: Record<AtlasRegionFilter, number> = {
  World: 111,
  Europe: 32,
  Americas: 24,
  Asia: 28,
  Africa: 24,
  Oceania: 3,
};

export const ATLAS_RULES: string[] = [
  'Spot the Country: spin the blank 2-color globe (no borders drawn!), drop a pin, and lock it in.',
  'Landing inside the country scores 1,000 pts. Hit near the capital for a ★ +150 Capital bonus!',
  'Outside the border? You still earn proximity points measured to the nearest border.',
  'Capitals Mode: the globe highlights one country — name its capital by 4 Choices or Type It.',
];

export const OUTLINE_EXCLUDED_CODES = new Set<string>(['SG', 'MC', 'PW', 'BH', 'WS', 'TO', 'SB', 'LU', 'FJ']);

export const OUTLINE_REGIONS = ['World', 'Europe', 'Americas', 'Asia', 'Africa', 'Oceania'] as const;
export type OutlineRegionFilter = (typeof OUTLINE_REGIONS)[number];

export const OUTLINE_REGION_COUNTS: Record<OutlineRegionFilter, number> = {
  World: 111,
  Europe: 32,
  Americas: 24,
  Asia: 28,
  Africa: 24,
  Oceania: 3,
};

export const OUTLINE_DIFFICULTIES = [
  { id: 'iconic', label: 'Iconic', blurb: 'Famous shapes' },
  { id: 'standard', label: 'Standard', blurb: 'Balanced mix' },
  { id: 'all', label: 'Full', blurb: 'Every silhouette' },
] as const;
export type OutlineDifficulty = (typeof OUTLINE_DIFFICULTIES)[number]['id'];

export const OUTLINE_RULES: string[] = [
  'Study the country outline and free letter-count blanks to guess its name in 6 tries.',
  'Each miss gives distance in km, a compass arrow pointing to the target, and proximity %.',
  'Need a nudge? Unlock Region (−60), Capital (−80), then one Neighbor (−100).',
  'Stuck on a tough border? Tap Skip (0 pts) to reveal the country and move right on.',
];

export const FLAG_REGIONS = ['World', 'Europe', 'Americas', 'Asia', 'Africa', 'Oceania', 'Tricky Twins'] as const;
export type FlagRegionFilter = (typeof FLAG_REGIONS)[number];

export const FLAG_RULES: string[] = [
  'Name each country flag fast — speed and streaks stack bonus points.',
  'Choose 4 Choices for arcade pace or Type It for +50 base points per flag.',
  'Stuck? Reveal the region and capital for −40 pts.',
];

export const ETYMOLOGY_CATEGORIES = [
  'All Origins',
  'Greek Roots',
  'Myth & Stories',
  'Word Cousins',
] as const;
export type EtymologyCategory = (typeof ETYMOLOGY_CATEGORIES)[number];

export const ETYMOLOGY_RULES: string[] = [
  'Root Alchemy: combine two stamped ancient roots (like 🐐 GOAT + 🎵 SONG) to find the English word.',
  'Meaning Shift: spot what an everyday word originally meant centuries ago.',
  'Imposter Cousin: tap the one false friend that doesn’t share the other three words’ root family.',
  'Need a nudge? Root Peek (−50 pts) stamps the origin language, era, and clue script.',
];

export const LANGUAGE_TIERS = [
  { id: 'scripts', label: 'World Scripts', blurb: '12 distinct alphabets', badge: 'Easy' },
  { id: 'global', label: 'Global Mix', blurb: '36 iconic world tongues', badge: 'Classic' },
  { id: 'cousins', label: 'Tricky Cousins', blurb: '10 close sibling rivals', badge: 'Pro' },
  { id: 'deep', label: 'Deep Cuts', blurb: '18 Indian & rare gems', badge: 'Hard' },
] as const;
export type LanguageTierId = (typeof LANGUAGE_TIERS)[number]['id'];

export const LANGUAGE_RULES: string[] = [
  'Radio mode (default): hear a native spoken dispatch first — no text shown! Type the language with autocomplete for a +100 Pure Ear bonus.',
  'Print mode (muted / casual): read the printed clipping right away and type the language.',
  'Stumped? Hint 1 transcribes the script (−70 in Radio) or adds a 2nd snippet + family (−40 in Print). Hint 2 narrows to 4 sound-alike choices (−90).',
  'Skip anytime if stuck, and every reveal shows the text, translation, audio/visual tell, and replay.',
];

export const QUIZ_MIN_PARTY = 2;
export const QUIZ_MAX_PLAYERS = 8;

export const QUIZ_CATEGORIES = [
  'All mixed',
  'Streaming & Cinema',
  'Music & Charts',
  'Gaming & Esports',
  'Internet & Tech',
  'Science & Space',
  'World & Culture',
  'Animals',
  'Greek Mythology',
  'History',
] as const;
export type QuizCategory = (typeof QUIZ_CATEGORIES)[number];

export type QuizCount = 7 | 10 | 15;
export type QuizTimerSeconds = 12 | 15 | 20;
export const QUIZ_COUNTS: readonly QuizCount[] = [7, 10, 15];
export const QUIZ_TIMERS: readonly QuizTimerSeconds[] = [12, 15, 20];

export const QUIZ_RULES: string[] = [
  'Answer each multiple-choice edition before the press clock runs out — faster locks earn up to +150 speed bonus.',
  'Consecutive right answers build a hot streak bonus (+25 per streak step, capped at +100).',
  'Use your single 50/50 Ink Blot once per match to redact two wrong answers.',
  'On the Final Edition, toggle 2× Double Down to double your points — or take a −150 penalty if you miss.',
  'In Party Rooms (2–8 players), everyone locks in live together and reveals simultaneously with vote bars.',
];

export const IMPOSTER_RULES: string[] = [
  'Everyone gets the same secret word — except the Imposter.',
  'Go around the table dropping short clues. Too vague looks shady; too obvious hands it away.',
  'Vote out the bluffer. If caught, they get one last shot to guess the word and steal it.',
];

export const TABOO_RULES: string[] = [
  'Get your team to guess the secret word — without saying it or any of the 5 redacted words.',
  'Pass & Play turns one phone into a loud living-room buzzer; Online enforces clues automatically and lets rivals hit Buzz.',
  'Score +1 for every hit, −1 on a buzz. Ties trigger Sudden Death overtime.',
];

export const BOMB_RULES: string[] = [
  'When the hot syllable slug lands on you, type any valid English word containing it before the fuse burns out.',
  'No repeating words already played this match. Invalid words shake — they never cost a heart until time hits zero.',
  'Every full pass around the table speeds up the fuse (down to a 5s floor) and escalates syllable tiers.',
  'Clear all 20 letters on your Alphabet Rack to score +300 and earn +1 Heart (up to your starting cap).',
  'Last press operator standing wins the edition.',
];

export const CONNECTIONS_RULES: string[] = [
  'Sort 16 tiles into 4 hidden groups of 4. Every puzzle has exactly one clean solution.',
  'Watch out for red herrings — some words seem to fit more than one headline!',
  'Guessing 3 out of 4 right flashes “One away…” without giving the fourth away.',
  'You get 4 mistakes total. Need a nudge? Hint highlights 2 tiles from the easiest unsolved group (−150 pts).',
  'Groups rank from Tier 0 (Sun) → Tier 1 (Kelly) → Tier 2 (Cobalt) → Tier 3 (Pink / Spicy Wordplay).',
];

export const WAVELENGTH_RULES: string[] = [
  'One player is the Psychic each round and sees a hidden target wedge on the 0–100 dial.',
  'The Psychic drops one short clue fitting that exact spot between the two opposite extremes.',
  'Everyone else drags the dial needle and locks in where they think the wedge sits.',
  'Reveal opens the shutter: bullseye ±4 = +4 pts, close ±10 = +3 pts, near ±16 = +2 pts.',
  'The Psychic earns a sync bonus matching how closely the table read their mind!',
];

export const SPYMASTER_RULES: string[] = [
  'Two desks (Cobalt vs Pink) race to uncover all of their leads on a 5×5 grid — or play Co-op to clear 9 leads in 7 turns.',
  'Each Desk Chief sees the color keycard and gives a single-word clue plus a number (e.g. OCEAN · 3).',
  'Reporters tap up to clue + 1 leads. Hit a rival lead or neutral card and your turn ends immediately.',
  'Never tap the Retraction card — hitting it ends the game on the spot!',
];

export const WORD_SEARCH_SIZES = [
  { id: 'quick', label: 'Quick 8×8', dim: 8, wordCount: 6, blurb: 'Forward only' },
  { id: 'classic', label: 'Classic 10×10', dim: 10, wordCount: 8, blurb: 'Mixed angles' },
  { id: 'mega', label: 'Mega 12×12', dim: 12, wordCount: 10, blurb: 'All 8 directions' },
] as const;
export type WordSearchSizeId = (typeof WORD_SEARCH_SIZES)[number]['id'];

export const WORD_SEARCH_RULES: string[] = [
  'Find every hidden word from the magazine list inside the letter grid.',
  'Drag straight across horizontal, vertical, or diagonal words — or tap the first & last letter.',
  'Words cross naturally just like classic newsstand puzzle books.',
  'Need a nudge? Hint (−40 pts) pings the starting letter of an unfound word.',
];

export const PHRASEBOOK_LANGUAGES = [
  { id: 'el', label: 'Greek', native: 'Ελληνικά', badge: 'ΕΛ', blurb: '75 curated lessons' },
  { id: 'es', label: 'Spanish', native: 'Español', badge: 'ES', blurb: '75 curated lessons' },
  { id: 'both', label: 'EL + ES Mix', native: 'Both', badge: '2×', blurb: 'Alternating rounds' },
] as const;
export type PhrasebookLangOption = (typeof PHRASEBOOK_LANGUAGES)[number]['id'];

export const PHRASEBOOK_TIERS = [
  { id: 'starter', label: 'First Steps', cefr: 'A1', stars: 1, accent: 'kelly' as const, blurb: 'Warm essentials & greetings' },
  { id: 'everyday', label: 'Everyday', cefr: 'A2–B1', stars: 2, accent: 'cobalt' as const, blurb: 'Natural talk & false friends' },
  { id: 'fluent', label: 'Wordsmith', cefr: 'B2–C1', stars: 3, accent: 'pink' as const, blurb: 'Idioms, nuance & culture' },
] as const;
export type PhrasebookTierOption = (typeof PHRASEBOOK_TIERS)[number]['id'];

export const PHRASEBOOK_FOCUS_OPTIONS = [
  { id: 'all', label: 'All 5' },
  { id: 'cloze', label: 'Fill-in' },
  { id: 'word_meaning', label: 'Words' },
  { id: 'sentence_meaning', label: 'Sentences' },
  { id: 'synonyms', label: 'Synonyms' },
  { id: 'translate_type', label: 'Type' },
] as const;
export type PhrasebookFocusOption = (typeof PHRASEBOOK_FOCUS_OPTIONS)[number]['id'];

export const PHRASEBOOK_RULES: string[] = [
  'Practice Greek & Spanish across 5 curated drills: Fill-in, Word Meaning, Sentence Builder, Synonym Pairs, and Translate by Typing.',
  'Pick your difficulty crest: First Steps (A1), Everyday (A2–B1), or Wordsmith (B2–C1) — every card includes native neural audio & a 0.8× slow toggle.',
  'Forgiving grader: missing Spanish accents, tiny typos, and Greeklish still count with gentle coaching so you stay in flow.',
  'Every completed lesson stamps new vocabulary into your personal Wordbook with 3-star mastery tracking.',
];
