// Pop Press — Modern Pop Quiz Showdown (pure TS, safe on server & client).
// 180 unique, modern questions across 6 categories (30 each: 10 easy, 10 medium, 10 spicy).

import type { BotLevel } from './modes';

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
export type QuizContentCategory = Exclude<QuizCategory, 'All mixed'>;
export type QuizDifficulty = 'easy' | 'medium' | 'spicy';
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

export interface QuizQuestion {
  id: string;
  category: QuizContentCategory;
  prompt: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  difficulty: QuizDifficulty;
  quip: string;
}

export interface QuizSetup {
  category: QuizCategory;
  count: QuizCount;
  secondsPerQ: QuizTimerSeconds;
  maxPlayers: number;
  isPublic?: boolean;
  /** Party room passcode (only present on create requests; never stored in plaintext). */
  passcode?: string;
}

export interface QuizAnswerLog {
  questionId: string;
  choiceIndex: number; // -1 for timeout
  correct: boolean;
  elapsedMs: number;
  doubled: boolean;
  usedFiftyFifty: boolean;
  points: number;
  streakAfter: number;
}

export interface QuizRunRecord {
  answers: QuizAnswerLog[];
  score: number;
  correctCount: number;
  elapsedMs: number;
  fiftyFiftyUsed: boolean;
  finishedAt?: number | null;
}

export interface QuizMatchState {
  setup: QuizSetup;
  deck: string[];
  runs: Record<string, QuizRunRecord>;
  startedAt: Record<string, number>;
  botRun?: QuizRunRecord | null;
}

export interface QuizClientState {
  setup: QuizSetup;
  deck: string[];
  myRun: QuizRunRecord | null;
  myStartedAt: number | null;
  rivalId: string | null;
  rivalProgress: {
    answered: number;
    score: number;
    done: boolean;
  } | null;
  /** Full rival run only exposed once the match finishes. */
  rivalRun: QuizRunRecord | null;
  botRun: QuizRunRecord | null;
}

export type QuizPartyPhase = 'lobby' | 'question' | 'reveal' | 'podium';

export interface QuizPartyAnswer {
  choiceIndex: number; // -1 for timeout
  elapsedMs: number;
  doubled: boolean;
  usedFiftyFifty: boolean;
  points: number;
  correct: boolean;
  at: number;
}

export interface QuizPartyPlayerState {
  score: number;
  streak: number;
  bestStreak: number;
  correctCount: number;
  fiftyFiftyUsed: boolean;
  totalElapsedMs: number;
}

export interface QuizPartyState {
  phase: QuizPartyPhase;
  round: number;
  setup: QuizSetup;
  deck: string[];
  questionIndex: number;
  questionEndsAt: number;
  revealEndsAt: number;
  answers: Record<string, QuizPartyAnswer>;
  /** Server-picked 50/50 Ink Blot indices per player for the active question. */
  fiftyBlots?: Record<string, [number, number]>;
  players: Record<string, QuizPartyPlayerState>;
  isPublic: boolean;
  passcodeHash: string | null;
  startedAt: number | null;
  finishedAt: number | null;
}

export interface QuizPartyClientState {
  phase: QuizPartyPhase;
  round: number;
  setup: QuizSetup;
  questionIndex: number;
  totalQuestions: number;
  questionEndsAt: number;
  revealEndsAt: number;
  isPublic: boolean;
  requiresPasscode: boolean;
  players: Record<string, QuizPartyPlayerState>;
  answeredUids: string[];
  myAnswer: QuizPartyAnswer | null;
  /** Strict projection: answerIndex & quip stripped during 'question'. */
  currentQuestion: {
    id: string;
    category: QuizContentCategory;
    prompt: string;
    options: [string, string, string, string];
    difficulty: QuizDifficulty;
    answerIndex?: 0 | 1 | 2 | 3;
    quip?: string;
  } | null;
  /** Option vote distribution [n0, n1, n2, n3], populated during 'reveal'. */
  optionCounts: [number, number, number, number] | null;
  /** Full per-player answers during 'reveal' only. */
  revealAnswers: Record<string, QuizPartyAnswer> | null;
  /** 50/50 seed so client elimination stays deterministic per player & question. */
  fiftyFiftySeed: number;
  /** Server-selected redacted option indices for this player during the active question. */
  myRedacted: [number, number] | null;
}

// ---------------------------------------------------------------------------
// 180-question modern deck (30 per category: 10 easy, 10 medium, 10 spicy)
// ---------------------------------------------------------------------------

export const QUIZ_DECK: QuizQuestion[] = [
  // ================= Streaming & Cinema (30) =================
  {
    id: 'sc01',
    category: 'Streaming & Cinema',
    difficulty: 'easy',
    prompt: 'Which animated film features the emotions Joy, Sadness, Anger, Fear, and Disgust?',
    options: ['Inside Out', 'Soul', 'Up', 'Coco'],
    answerIndex: 0,
    quip: 'Pixar literally turned your group chat into colorful little operators.',
  },
  {
    id: 'sc02',
    category: 'Streaming & Cinema',
    difficulty: 'easy',
    prompt: 'In Stranger Things, what is the dark alternate dimension called?',
    options: ['The Void', 'The Upside Down', 'The Nether', 'The Hollow'],
    answerIndex: 1,
    quip: 'Always pack Eggos and a Kate Bush cassette before crossing over.',
  },
  {
    id: 'sc03',
    category: 'Streaming & Cinema',
    difficulty: 'easy',
    prompt: 'Which South Korean survival drama became Netflix’s biggest launch in 2021?',
    options: ['Kingdom', 'All of Us Are Dead', 'Squid Game', 'Sweet Home'],
    answerIndex: 2,
    quip: 'Green light, red light — and instant global obsession.',
  },
  {
    id: 'sc04',
    category: 'Streaming & Cinema',
    difficulty: 'easy',
    prompt: 'Who directed the 2023 blockbuster movie Barbie?',
    options: ['Sofia Coppola', 'Greta Gerwig', 'Emerald Fennell', 'Chloé Zhao'],
    answerIndex: 1,
    quip: 'Sublime! Pink paint shortages were never more iconic.',
  },
  {
    id: 'sc05',
    category: 'Streaming & Cinema',
    difficulty: 'easy',
    prompt: 'What is the name of the fictional town where The Simpsons live?',
    options: ['Quahog', 'South Park', 'Bedrock', 'Springfield'],
    answerIndex: 3,
    quip: 'Don’t ask which state it’s in — the writers still won’t say.',
  },
  {
    id: 'sc06',
    category: 'Streaming & Cinema',
    difficulty: 'easy',
    prompt: 'Which actor plays Tony Stark / Iron Man in the Marvel Cinematic Universe?',
    options: ['Chris Evans', 'Robert Downey Jr.', 'Mark Ruffalo', 'Paul Rudd'],
    answerIndex: 1,
    quip: 'Proof that casting intuition can launch a billion-dollar franchise.',
  },
  {
    id: 'sc07',
    category: 'Streaming & Cinema',
    difficulty: 'easy',
    prompt: 'In The Bear, what kind of business does Carmy return to Chicago to run?',
    options: ['A jazz lounge', 'A food truck', 'A sandwich shop', 'A coffee roastery'],
    answerIndex: 2,
    quip: 'Yes, chef! Corners! Behind! Sharp!',
  },
  {
    id: 'sc08',
    category: 'Streaming & Cinema',
    difficulty: 'easy',
    prompt: 'Which 2019 Bong Joon-ho film became the first non-English movie to win Best Picture?',
    options: ['Oldboy', 'Minari', 'Memories of Murder', 'Parasite'],
    answerIndex: 3,
    quip: 'One-inch subtitle barrier? Completely shattered.',
  },
  {
    id: 'sc09',
    category: 'Streaming & Cinema',
    difficulty: 'easy',
    prompt: 'Which Studio Ghibli movie features a giant forest spirit riding a Catbus?',
    options: ['My Neighbor Totoro', 'Spirited Away', 'Kiki’s Delivery Service', 'Ponyo'],
    answerIndex: 0,
    quip: 'Honestly, the Catbus beats every commuter rail line ever built.',
  },
  {
    id: 'sc10',
    category: 'Streaming & Cinema',
    difficulty: 'easy',
    prompt: 'In Succession, what is the name of the Roy family’s media conglomerate?',
    options: ['Pierce Global', 'Waystar Royco', 'GoJo Media', 'Logan Corp'],
    answerIndex: 1,
    quip: 'Boar on the floor was not in the employee handbook.',
  },
  {
    id: 'sc11',
    category: 'Streaming & Cinema',
    difficulty: 'medium',
    prompt: 'Who plays the lead character Evelyn Wang in Everything Everywhere All at Once?',
    options: ['Lucy Liu', 'Awkwafina', 'Michelle Yeoh', 'Sandra Oh'],
    answerIndex: 2,
    quip: 'Googly eyes, hot dog fingers, and a well-earned Oscar.',
  },
  {
    id: 'sc12',
    category: 'Streaming & Cinema',
    difficulty: 'medium',
    prompt: 'Which HBO sci-fi drama is adapted from a video game about a fungal pandemic?',
    options: ['Fallout', 'The Last of Us', 'Station Eleven', 'Silo'],
    answerIndex: 1,
    quip: 'Episode 3 alone used up half the world’s tissue supply.',
  },
  {
    id: 'sc13',
    category: 'Streaming & Cinema',
    difficulty: 'medium',
    prompt: 'In Severance, what is the name of the mysterious corporation splitting employees’ memories?',
    options: ['Initech', 'Aperture', 'Lumon Industries', 'Massive Dynamic'],
    answerIndex: 2,
    quip: 'Please try to enjoy each trivia question equally.',
  },
  {
    id: 'sc14',
    category: 'Streaming & Cinema',
    difficulty: 'medium',
    prompt: 'Which actor voices Miles Morales in Spider-Man: Into the Spider-Verse?',
    options: ['Shameik Moore', 'Donald Glover', 'Caleb McLaughlin', 'Lakeith Stanfield'],
    answerIndex: 0,
    quip: 'Anyone can wear the mask — and rock a leap of faith.',
  },
  {
    id: 'sc15',
    category: 'Streaming & Cinema',
    difficulty: 'medium',
    prompt: 'Which director crafted Dune (2021) and Dune: Part Two (2024)?',
    options: ['Christopher Nolan', 'Denis Villeneuve', 'Ridley Scott', 'Alex Garland'],
    answerIndex: 1,
    quip: 'Bass drops loud enough to summon a sandworm from the lobby.',
  },
  {
    id: 'sc16',
    category: 'Streaming & Cinema',
    difficulty: 'medium',
    prompt: 'Who created, wrote, and directed the HBO anthology drama The White Lotus?',
    options: ['Mike White', 'Jesse Armstrong', 'Sam Levinson', 'Damon Lindelof'],
    answerIndex: 0,
    quip: 'Theme song slaps; vacation survival odds are questionable.',
  },
  {
    id: 'sc17',
    category: 'Streaming & Cinema',
    difficulty: 'medium',
    prompt: 'Which British actress won an Oscar for playing Queen Anne in The Favourite?',
    options: ['Carey Mulligan', 'Claire Foy', 'Olivia Colman', 'Emily Blunt'],
    answerIndex: 2,
    quip: 'She also reigned on The Crown right after.',
  },
  {
    id: 'sc18',
    category: 'Streaming & Cinema',
    difficulty: 'medium',
    prompt: 'In Jordan Peele’s Get Out, what tea-cup trigger sends Chris to the Sunken Place?',
    options: ['A ringing bell', 'A snapping finger', 'A stirring spoon', 'A ticking watch'],
    answerIndex: 2,
    quip: 'You’ll never look at porcelain the same way again.',
  },
  {
    id: 'sc19',
    category: 'Streaming & Cinema',
    difficulty: 'medium',
    prompt: 'Which Apple TV+ comedy follows an optimistic American football coach hired in England?',
    options: ['Shrinking', 'Ted Lasso', 'Mythic Quest', 'Welcome to Wrexham'],
    answerIndex: 1,
    quip: 'Be curious, not judgmental — and pass the biscuits.',
  },
  {
    id: 'sc20',
    category: 'Streaming & Cinema',
    difficulty: 'medium',
    prompt: 'Which anime film held the record as Japan’s highest-grossing movie before Demon Slayer: Mugen Train?',
    options: ['Your Name', 'Princess Mononoke', 'Spirited Away', 'Akira'],
    answerIndex: 2,
    quip: 'Nineteen years at the top is a legendary run.',
  },
  {
    id: 'sc21',
    category: 'Streaming & Cinema',
    difficulty: 'spicy',
    prompt: 'In Christopher Nolan’s Interstellar, how many years pass on Earth for every hour on Miller’s planet?',
    options: ['3 years', '5 years', '7 years', '12 years'],
    answerIndex: 2,
    quip: 'Hans Zimmer’s organ was ticking every 1.25 seconds — one Earth day per tick.',
  },
  {
    id: 'sc22',
    category: 'Streaming & Cinema',
    difficulty: 'spicy',
    prompt: 'Who won the Palme d’Or at Cannes in 2023 for Anatomy of a Fall?',
    options: ['Céline Sciamma', 'Justine Triet', 'Julia Ducournau', 'Mia Hansen-Løve'],
    answerIndex: 1,
    quip: 'Justice for Snoop the dog, who deserved an honorary trophy.',
  },
  {
    id: 'sc23',
    category: 'Streaming & Cinema',
    difficulty: 'spicy',
    prompt: 'Which cinematographer shot Blade Runner 2049 and won his first Oscar for it?',
    options: ['Hoyte van Hoytema', 'Greig Fraser', 'Emmanuel Lubezki', 'Roger Deakins'],
    answerIndex: 3,
    quip: 'Fourteen nominations later, the orange Las Vegas haze finally sealed it.',
  },
  {
    id: 'sc24',
    category: 'Streaming & Cinema',
    difficulty: 'spicy',
    prompt: 'Where does the road-rage incident that kicks off the Netflix series Beef take place?',
    options: ['A coffee shop drive-thru', 'A hardware store parking lot', 'A bowling alley', 'A grocery checkout'],
    answerIndex: 1,
    quip: 'One aggressive honk outside a store, ten episodes of chaos.',
  },
  {
    id: 'sc25',
    category: 'Streaming & Cinema',
    difficulty: 'spicy',
    prompt: 'Which actor portrayed J. Robert Oppenheimer’s rival Lewis Strauss in Oppenheimer (2023)?',
    options: ['Matt Damon', 'Gary Oldman', 'Robert Downey Jr.', 'Kenneth Branagh'],
    answerIndex: 2,
    quip: 'Black-and-white courtroom scenes finally brought home his Oscar.',
  },
  {
    id: 'sc26',
    category: 'Streaming & Cinema',
    difficulty: 'spicy',
    prompt: 'In Arrival (2016), what are the heptapod aliens’ circular written symbols called?',
    options: ['Glyphs', 'Logograms', 'Sigils', 'Runes'],
    answerIndex: 1,
    quip: 'No beginning, no end — kind of like a party game rematch loop.',
  },
  {
    id: 'sc27',
    category: 'Streaming & Cinema',
    difficulty: 'spicy',
    prompt: 'Which studio produced Moonlight, Lady Bird, and Past Lives?',
    options: ['Neon', 'A24', 'Searchlight', 'Focus Features'],
    answerIndex: 1,
    quip: 'If the trailer has a slow cover song and a tiny logo, you already know.',
  },
  {
    id: 'sc28',
    category: 'Streaming & Cinema',
    difficulty: 'spicy',
    prompt: 'Who directed the acclaimed 2022 coming-of-age drama Aftersun?',
    options: ['Charlotte Wells', 'Kelly Reichardt', 'Joanna Hogg', 'Sarah Polley'],
    answerIndex: 0,
    quip: 'That Under Pressure needle drop still hits out of nowhere.',
  },
  {
    id: 'sc29',
    category: 'Streaming & Cinema',
    difficulty: 'spicy',
    prompt: 'What is the name of the luxury yacht in Triangle of Sadness?',
    options: ['Lady M', 'Christina O', 'S.S. Horizon', 'The Nautilus'],
    answerIndex: 0,
    quip: 'Captain’s dinner went wildly off the rails.',
  },
  {
    id: 'sc30',
    category: 'Streaming & Cinema',
    difficulty: 'spicy',
    prompt: 'Which Japanese director made the 2021 Oscar-winning road drama Drive My Car?',
    options: ['Hirokazu Kore-eda', 'Ryusuke Hamaguchi', 'Makoto Shinkai', 'Sion Sono'],
    answerIndex: 1,
    quip: 'Opening credits roll 40 minutes in, and you’re completely hooked.',
  },

  // ================= Music & Charts (30) =================
  {
    id: 'mc01',
    category: 'Music & Charts',
    difficulty: 'easy',
    prompt: 'Which artist released the global smash hit "Blinding Lights"?',
    options: ['Drake', 'The Weeknd', 'Bruno Mars', 'Post Malone'],
    answerIndex: 1,
    quip: 'Synths from 1985 parked at the top of the Hot 100 all-time chart.',
  },
  {
    id: 'mc02',
    category: 'Music & Charts',
    difficulty: 'easy',
    prompt: 'Which South Korean group released "Dynamite" and "Butter"?',
    options: ['SEVENTEEN', 'Stray Kids', 'BTS', 'TXT'],
    answerIndex: 2,
    quip: 'Smooth like butter, dominating global radio like clockwork.',
  },
  {
    id: 'mc03',
    category: 'Music & Charts',
    difficulty: 'easy',
    prompt: 'What is the name of Taylor Swift’s record-breaking 2023–2024 stadium tour?',
    options: ['Reputation Tour', 'The Eras Tour', 'Midnights Live', 'Red Revival'],
    answerIndex: 1,
    quip: 'Friendship bracelets officially became a stadium currency.',
  },
  {
    id: 'mc04',
    category: 'Music & Charts',
    difficulty: 'easy',
    prompt: 'Which singer broke out in 2021 with the ballad "drivers license"?',
    options: ['Billie Eilish', 'Sabrina Carpenter', 'Olivia Rodrigo', 'Gracie Abrams'],
    answerIndex: 2,
    quip: 'Passed the test, broke the streaming charts the very next morning.',
  },
  {
    id: 'mc05',
    category: 'Music & Charts',
    difficulty: 'easy',
    prompt: 'Which Beyoncé album won Album of the Year at the 2025 Grammy Awards?',
    options: ['Renaissance', 'Lemonade', 'Cowboy Carter', 'Dangerously in Love'],
    answerIndex: 2,
    quip: 'This ain’t Texas — it’s finally the big gramophone.',
  },
  {
    id: 'mc06',
    category: 'Music & Charts',
    difficulty: 'easy',
    prompt: 'Which duo formed Silk Sonic with Anderson .Paak in 2021?',
    options: ['The Weeknd', 'Bruno Mars', 'Pharrell Williams', 'John Legend'],
    answerIndex: 1,
    quip: 'Pure 1970s velvet, no notes.',
  },
  {
    id: 'mc07',
    category: 'Music & Charts',
    difficulty: 'easy',
    prompt: 'Which artist released the 2024 summer album "Brat"?',
    options: ['Dua Lipa', 'Troye Sivan', 'Charli XCX', 'Lorde'],
    answerIndex: 2,
    quip: 'Acid-green Helvetica briefly swallowed the entire internet.',
  },
  {
    id: 'mc08',
    category: 'Music & Charts',
    difficulty: 'easy',
    prompt: 'Which instrument does a DJ scratch to create rhythmic hip-hop breaks?',
    options: ['Turntable', 'Theremin', 'Mellotron', 'Keytar'],
    answerIndex: 0,
    quip: 'Two decks and a crossfader built a whole cultural revolution.',
  },
  {
    id: 'mc09',
    category: 'Music & Charts',
    difficulty: 'easy',
    prompt: 'Who headlined the 2025 Super Bowl Halftime Show?',
    options: ['Usher', 'Rihanna', 'Kendrick Lamar', 'Drake'],
    answerIndex: 2,
    quip: 'A whole stadium hit that one lowercase note in unison.',
  },
  {
    id: 'mc10',
    category: 'Music & Charts',
    difficulty: 'easy',
    prompt: 'Which Swedish pop quartet recorded "Dancing Queen" and "Mamma Mia"?',
    options: ['Roxette', 'Ace of Base', 'ABBA', 'The Cardigans'],
    answerIndex: 2,
    quip: 'Unmatched piano intro power across five decades.',
  },
  {
    id: 'mc11',
    category: 'Music & Charts',
    difficulty: 'medium',
    prompt: 'Which producer is Billie Eilish’s brother and longtime co-writer?',
    options: ['Jack Antonoff', 'Finneas', 'Max Martin', 'Blood Orange'],
    answerIndex: 1,
    quip: 'Recorded a Grammy sweep right out of a childhood bedroom.',
  },
  {
    id: 'mc12',
    category: 'Music & Charts',
    difficulty: 'medium',
    prompt: 'Which Puerto Rican superstar released the landmark album "Un Verano Sin Ti"?',
    options: ['J Balvin', 'Rauw Alejandro', 'Bad Bunny', 'Maluma'],
    answerIndex: 2,
    quip: 'Beach playlist royalty for an entire calendar year.',
  },
  {
    id: 'mc13',
    category: 'Music & Charts',
    difficulty: 'medium',
    prompt: 'Which Chappell Roan anthem tells listeners to do a cheerleader-style dance spell?',
    options: ['Pink Pony Club', 'HOT TO GO!', 'Good Luck, Babe!', 'Red Wine Supernova'],
    answerIndex: 1,
    quip: 'H-O-T-T-O-G-O — impossible not to spell with your arms.',
  },
  {
    id: 'mc14',
    category: 'Music & Charts',
    difficulty: 'medium',
    prompt: 'Which French electronic duo retired in 2021 with the video "Epilogue"?',
    options: ['Justice', 'Air', 'Daft Punk', 'M83'],
    answerIndex: 2,
    quip: 'Harder, better, faster, forever missed.',
  },
  {
    id: 'mc15',
    category: 'Music & Charts',
    difficulty: 'medium',
    prompt: 'What is the title of Kendrick Lamar’s 2017 album that won the Pulitzer Prize for Music?',
    options: ['To Pimp a Butterfly', 'good kid, m.A.A.d city', 'DAMN.', 'Mr. Morale'],
    answerIndex: 2,
    quip: 'First non-classical, non-jazz work to ever claim the Pulitzer.',
  },
  {
    id: 'mc16',
    category: 'Music & Charts',
    difficulty: 'medium',
    prompt: 'Which British indie duo released the viral 2021 single "Chaise Longue"?',
    options: ['Fontaines D.C.', 'Wet Leg', 'Wolf Alice', 'The Last Dinner Party'],
    answerIndex: 1,
    quip: 'Straight off the Isle of Wight and straight onto every indie playlist.',
  },
  {
    id: 'mc17',
    category: 'Music & Charts',
    difficulty: 'medium',
    prompt: 'Which 2024 hit by Sabrina Carpenter compares a romance to a bold caffeinated drink?',
    options: ['Feather', 'Espresso', 'Please Please Please', 'Nonsense'],
    answerIndex: 1,
    quip: 'Now he’s thinkin’ ’bout me every night, oh.',
  },
  {
    id: 'mc18',
    category: 'Music & Charts',
    difficulty: 'medium',
    prompt: 'Which Nigerian singer-songwriter released "Calm Down" alongside Selena Gomez on the remix?',
    options: ['Burna Boy', 'Wizkid', 'Rema', 'Davido'],
    answerIndex: 2,
    quip: 'First African-led song to cross a billion Spotify streams.',
  },
  {
    id: 'mc19',
    category: 'Music & Charts',
    difficulty: 'medium',
    prompt: 'In music theory, how many semitones separate the root and fifth of a standard power chord?',
    options: ['5', '6', '7', '8'],
    answerIndex: 2,
    quip: 'Seven half-steps: the backbone of garage rock everywhere.',
  },
  {
    id: 'mc20',
    category: 'Music & Charts',
    difficulty: 'medium',
    prompt: 'Which album by Frank Ocean features the tracks "Nights" and "Ivy"?',
    options: ['Channel Orange', 'Blonde', 'Endless', 'Nostalgia, Ultra'],
    answerIndex: 1,
    quip: 'That beat switch at 3:30 splits the album right down the middle.',
  },
  {
    id: 'mc21',
    category: 'Music & Charts',
    difficulty: 'spicy',
    prompt: 'Which Swedish pop songwriter co-wrote hits for Britney Spears, Katy Perry, The Weeknd, and Ariana Grande?',
    options: ['Shellback', 'Benny Blanco', 'Max Martin', 'Ryan Tedder'],
    answerIndex: 2,
    quip: 'Melodic math wizard with more #1s than almost anyone alive.',
  },
  {
    id: 'mc22',
    category: 'Music & Charts',
    difficulty: 'spicy',
    prompt: 'Which classic 1973 breakbeat is the most sampled drum loop in hip-hop and jungle history?',
    options: ['Funky Drummer', 'Amen Break', 'Think Break', 'Apache'],
    answerIndex: 1,
    quip: 'Six seconds from The Winstons built whole genres.',
  },
  {
    id: 'mc23',
    category: 'Music & Charts',
    difficulty: 'spicy',
    prompt: 'Which jazz trumpeter recorded the 1959 modal landmark "Kind of Blue"?',
    options: ['John Coltrane', 'Chet Baker', 'Miles Davis', 'Dizzy Gillespie'],
    answerIndex: 2,
    quip: 'Coolest record sleeve ever pressed onto vinyl.',
  },
  {
    id: 'mc24',
    category: 'Music & Charts',
    difficulty: 'spicy',
    prompt: 'Which album by Rosalía blended classical instrumentation, reggaeton, and avant-garde pop in 2022?',
    options: ['El Mal Querer', 'Motomami', 'Los Ángeles', 'Lux'],
    answerIndex: 1,
    quip: 'Saoko, papi, saoko — zero rules obeyed.',
  },
  {
    id: 'mc25',
    category: 'Music & Charts',
    difficulty: 'spicy',
    prompt: 'Which composer won Oscars for both The Social Network and Soul?',
    options: ['Max Richter', 'Trent Reznor', 'Ludwig Göransson', 'Jonny Greenwood'],
    answerIndex: 1,
    quip: 'Alongside Atticus Ross — from industrial rock to Pixar jazz.',
  },
  {
    id: 'mc26',
    category: 'Music & Charts',
    difficulty: 'spicy',
    prompt: 'Which singer holds the title of most Grammy wins of all time?',
    options: ['Stevie Wonder', 'Quincy Jones', 'Beyoncé', 'Georg Solti'],
    answerIndex: 2,
    quip: 'Broke the all-time record in 2023 and kept climbing.',
  },
  {
    id: 'mc27',
    category: 'Music & Charts',
    difficulty: 'spicy',
    prompt: 'Which 1998 album by Lauryn Hill swept five Grammys in a single night?',
    options: ['Supa Dupa Fly', 'The Miseducation of Lauryn Hill', 'The Score', 'Voodoo'],
    answerIndex: 1,
    quip: 'One solo studio album — and it never aged a day.',
  },
  {
    id: 'mc28',
    category: 'Music & Charts',
    difficulty: 'spicy',
    prompt: 'Which synthesizer made famous by Wendy Carlos and Kraftwerk shares its name with Robert’s surname?',
    options: ['Roland', 'Korg', 'Moog', 'Prophet'],
    answerIndex: 2,
    quip: 'Pronounced to rhyme with "vogue," not "food."',
  },
  {
    id: 'mc29',
    category: 'Music & Charts',
    difficulty: 'spicy',
    prompt: 'Which Scottish duo released the influential 1998 ambient electronic album "Music Has the Right to Children"?',
    options: ['Orbital', 'Boards of Canada', 'Autechre', 'The Chemical Brothers'],
    answerIndex: 1,
    quip: 'Warm tape hiss nostalgia wrapped in hexagon math.',
  },
  {
    id: 'mc30',
    category: 'Music & Charts',
    difficulty: 'spicy',
    prompt: 'Which rapper’s beloved 2018 NPR Tiny Desk Concert featured live strings performing "2009"?',
    options: ['Juvenile', 'Anderson .Paak', 'Mac Miller', 'Dua Lipa'],
    answerIndex: 2,
    quip: 'That live string band rendition of "2009" is pure gold.',
  },

  // ================= Gaming & Esports (30) =================
  {
    id: 'ge01',
    category: 'Gaming & Esports',
    difficulty: 'easy',
    prompt: 'Which block-building sandbox is the best-selling video game of all time?',
    options: ['Terraria', 'Minecraft', 'Roblox', 'Fortnite'],
    answerIndex: 1,
    quip: 'Over 300 million copies sold — all from punchable oak trees.',
  },
  {
    id: 'ge02',
    category: 'Gaming & Esports',
    difficulty: 'easy',
    prompt: 'In Among Us, what are the sabotaging players secretly called?',
    options: ['Traitors', 'Impostors', 'Spies', 'Moles'],
    answerIndex: 1,
    quip: 'Red definitely vented near Electrical.',
  },
  {
    id: 'ge03',
    category: 'Gaming & Esports',
    difficulty: 'easy',
    prompt: 'Which Nintendo hero explores Hyrule in Breath of the Wild and Tears of the Kingdom?',
    options: ['Mario', 'Link', 'Pit', 'Marth'],
    answerIndex: 1,
    quip: 'Still silently breaking pots while Zelda waits patiently.',
  },
  {
    id: 'ge04',
    category: 'Gaming & Esports',
    difficulty: 'easy',
    prompt: 'What is the main competitive 5v5 mode in Riot Games’ Valorant focused on?',
    options: ['Capture the Flag', 'Planting/Defusing the Spike', 'Payload Escort', 'King of the Hill'],
    answerIndex: 1,
    quip: 'One clean tap on eco round changes everything.',
  },
  {
    id: 'ge05',
    category: 'Gaming & Esports',
    difficulty: 'easy',
    prompt: 'Which cozy farming simulator was solo-developed by Eric Barone (ConcernedApe)?',
    options: ['Animal Crossing', 'Story of Seasons', 'Stardew Valley', 'Sun Haven'],
    answerIndex: 2,
    quip: 'Just one more in-game day... and suddenly it’s 2 a.m.',
  },
  {
    id: 'ge06',
    category: 'Gaming & Esports',
    difficulty: 'easy',
    prompt: 'In Mario Kart, which item targets the player currently in 1st place?',
    options: ['Red Shell', 'Spiny Blue Shell', 'Banana Peel', 'Bullet Bill'],
    answerIndex: 1,
    quip: 'Friendship destroyer in ceramic form.',
  },
  {
    id: 'ge07',
    category: 'Gaming & Esports',
    difficulty: 'easy',
    prompt: 'Which Pokémon is the electric mouse mascot of the entire franchise?',
    options: ['Eevee', 'Raichu', 'Pikachu', 'Jigglypuff'],
    answerIndex: 2,
    quip: 'Zero chance anyone misses that one.',
  },
  {
    id: 'ge08',
    category: 'Gaming & Esports',
    difficulty: 'easy',
    prompt: 'What is the name of the fantasy epic collaboration between FromSoftware and George R.R. Martin?',
    options: ['Dark Souls IV', 'Sekiro', 'Elden Ring', 'Bloodborne'],
    answerIndex: 2,
    quip: 'Behold, tarnished — and maybe level up Vigor.',
  },
  {
    id: 'ge09',
    category: 'Gaming & Esports',
    difficulty: 'easy',
    prompt: 'Which viral daily word game was bought by The New York Times in 2022?',
    options: ['Spelling Bee', 'Wordle', 'Connections', 'Letter Boxed'],
    answerIndex: 1,
    quip: 'Green, yellow, gray — and a sudden obsession with starter words.',
  },
  {
    id: 'ge10',
    category: 'Gaming & Esports',
    difficulty: 'easy',
    prompt: 'In Fortnite, what flying vehicle drops players onto the island at the start of a match?',
    options: ['Storm Jet', 'Battle Bus', 'Sky Glider', 'Loot Chopper'],
    answerIndex: 1,
    quip: 'Always thank the bus driver.',
  },
  {
    id: 'ge11',
    category: 'Gaming & Esports',
    difficulty: 'medium',
    prompt: 'Which League of Legends superstar is famously known as "Faker"?',
    options: ['Lee Sang-hyeok', 'Rasmus Winther', 'Uzi', 'ShowMaker'],
    answerIndex: 0,
    quip: 'The Unkillable Demon King and five-time World Champion.',
  },
  {
    id: 'ge12',
    category: 'Gaming & Esports',
    difficulty: 'medium',
    prompt: 'Which studio created Baldur’s Gate 3, winner of Game of the Year 2023?',
    options: ['CD Projekt Red', 'Obsidian', 'Larian Studios', 'BioWare'],
    answerIndex: 2,
    quip: 'Critical hit on a twenty-sided die for CRPG fans everywhere.',
  },
  {
    id: 'ge13',
    category: 'Gaming & Esports',
    difficulty: 'medium',
    prompt: 'In Hades, who is the young Prince trying to escape the Underworld?',
    options: ['Orpheus', 'Zagreus', 'Thanatos', 'Achilles'],
    answerIndex: 1,
    quip: 'Die, pet Cerberus, grab a boon, go again.',
  },
  {
    id: 'ge14',
    category: 'Gaming & Esports',
    difficulty: 'medium',
    prompt: 'Which indie hit of 2024 turned poker hands into a wildly addictive roguelike deckbuilder?',
    options: ['Slay the Spire', 'Balatro', 'Inscryption', 'Dicey Dungeons'],
    answerIndex: 1,
    quip: 'One more Joker synergy and the score hits scientific notation.',
  },
  {
    id: 'ge15',
    category: 'Gaming & Esports',
    difficulty: 'medium',
    prompt: 'In Hollow Knight, what fallen kingdom of insects do you explore?',
    options: ['Pharloom', 'Hallownest', 'Lordran', 'Caelid'],
    answerIndex: 1,
    quip: 'Bench checkpoints have never felt cozier.',
  },
  {
    id: 'ge16',
    category: 'Gaming & Esports',
    difficulty: 'medium',
    prompt: 'What is the fictional island’s classic starting currency in Animal Crossing?',
    options: ['Rupees', 'Rings', 'Bells', 'Glimmer'],
    answerIndex: 2,
    quip: 'Tom Nook politely reminds you about your mortgage.',
  },
  {
    id: 'ge17',
    category: 'Gaming & Esports',
    difficulty: 'medium',
    prompt: 'Which game series features the villainous robot-building AI GLaDOS?',
    options: ['Half-Life', 'Portal', 'BioShock', 'System Shock'],
    answerIndex: 1,
    quip: 'The cake was, tragically, still a lie.',
  },
  {
    id: 'ge18',
    category: 'Gaming & Esports',
    difficulty: 'medium',
    prompt: 'Which Counter-Strike map features the iconic Mid Doors sniper lane and Bombsite A Long?',
    options: ['Inferno', 'Dust II', 'Nuke', 'Overpass'],
    answerIndex: 1,
    quip: 'Rush B, don’t stop — immortal words since 2001.',
  },
  {
    id: 'ge19',
    category: 'Gaming & Esports',
    difficulty: 'medium',
    prompt: 'In Rocket League, what do players drive to hit the giant soccer ball?',
    options: ['Hovercrafts', 'Rocket-powered cars', 'Motorcycles', 'Mechs'],
    answerIndex: 1,
    quip: 'What a save! What a save! What a save! (Chat disabled for 3s.)',
  },
  {
    id: 'ge20',
    category: 'Gaming & Esports',
    difficulty: 'medium',
    prompt: 'Which 2018 puzzle-platformer stars Madeline climbing a haunted mountain in Canada?',
    options: ['Ori', 'Gris', 'Celeste', 'Tunic'],
    answerIndex: 2,
    quip: 'Strawberries optional, resilience mandatory.',
  },
  {
    id: 'ge21',
    category: 'Gaming & Esports',
    difficulty: 'spicy',
    prompt: 'In Tetris, what is the official name of the classic straight four-block piece?',
    options: ['L-Tetromino', 'I-Tetromino', 'T-Tetromino', 'Line-Box'],
    answerIndex: 1,
    quip: 'Every player has waited anxiously for the long bar at level 19.',
  },
  {
    id: 'ge22',
    category: 'Gaming & Esports',
    difficulty: 'spicy',
    prompt: 'Which famous Fighting Game Moment #37 features Daigo Umehara parrying Justin Wong’s Chun-Li super?',
    options: ['Tekken 5', 'Street Fighter III: 3rd Strike', 'Guilty Gear XX', 'Marvel vs. Capcom 2'],
    answerIndex: 1,
    quip: 'Evo 2004 still gets louder every time the crowd replay drops.',
  },
  {
    id: 'ge23',
    category: 'Gaming & Esports',
    difficulty: 'spicy',
    prompt: 'What is the name of the annual Dota 2 world championship tournament?',
    options: ['The Masters', 'The International', 'Worlds', 'The Major Cup'],
    answerIndex: 1,
    quip: 'Famous for crowdfunding prize pools that redefined esports.',
  },
  {
    id: 'ge24',
    category: 'Gaming & Esports',
    difficulty: 'spicy',
    prompt: 'Which indie mystery game lets you explore a doomed 1807 merchant ship using a pocket watch of death?',
    options: ['Outer Wilds', 'Return of the Obra Dinn', 'Disco Elysium', 'Chants of Sennaar'],
    answerIndex: 1,
    quip: 'Sixty sailors, one sketchbook, zero hand-holding.',
  },
  {
    id: 'ge25',
    category: 'Gaming & Esports',
    difficulty: 'spicy',
    prompt: 'In Outer Wilds, how long is the time loop before the sun goes supernova?',
    options: ['12 minutes', '18 minutes', '22 minutes', '30 minutes'],
    answerIndex: 2,
    quip: 'Marshmallows, banjo music, and pure cosmic curiosity.',
  },
  {
    id: 'ge26',
    category: 'Gaming & Esports',
    difficulty: 'spicy',
    prompt: 'Which Nintendo game designer created Mario, Zelda, and Donkey Kong?',
    options: ['Masahiro Sakurai', 'Shigeru Miyamoto', 'Hideo Kojima', 'Satoru Iwata'],
    answerIndex: 1,
    quip: 'Literally sketched the blueprint of modern console joy.',
  },
  {
    id: 'ge27',
    category: 'Gaming & Esports',
    difficulty: 'spicy',
    prompt: 'What is the term in speedrunning for clipping through a wall or exploiting geometry to skip sections?',
    options: ['TASing', 'Wrong Warp', 'Out-of-Bounds Glitch', 'Frame Buffering'],
    answerIndex: 2,
    quip: 'Hours of practice just to shave 0.4 seconds off a world record.',
  },
  {
    id: 'ge28',
    category: 'Gaming & Esports',
    difficulty: 'spicy',
    prompt: 'Which 2019 RPG by ZA/UM stars an amnesiac detective navigating the district of Revachol?',
    options: ['Pentiment', 'Citizen Sleeper', 'Disco Elysium', 'Kentucky Route Zero'],
    answerIndex: 2,
    quip: 'You lost your badge, your tie is talking, and your checks keep failing.',
  },
  {
    id: 'ge29',
    category: 'Gaming & Esports',
    difficulty: 'spicy',
    prompt: 'What was the name of the earliest known graphical coin-op arcade game released in 1971 before Pong?',
    options: ['Spacewar!', 'Computer Space', 'Asteroids', 'Galaxian'],
    answerIndex: 1,
    quip: 'Fiberglass cabinet straight out of a sci-fi movie set.',
  },
  {
    id: 'ge30',
    category: 'Gaming & Esports',
    difficulty: 'spicy',
    prompt: 'Which famous programming shortcut inside Quake III Arena computed `1/sqrt(x)` with a bizarre hex constant?',
    options: ['Carmack Flip', 'Fast Inverse Square Root', 'Euler Step', 'Doom Hash'],
    answerIndex: 1,
    quip: '`0x5f3759df` — the most famous magic number in graphics history.',
  },

  // ================= Internet & Tech (30) =================
  {
    id: 'it01',
    category: 'Internet & Tech',
    difficulty: 'easy',
    prompt: 'Which HTTP status code means "Not Found"?',
    options: ['200', '301', '404', '500'],
    answerIndex: 2,
    quip: 'The classic detour sign of the World Wide Web.',
  },
  {
    id: 'it02',
    category: 'Internet & Tech',
    difficulty: 'easy',
    prompt: 'What does "PDF" stand for?',
    options: ['Public Data File', 'Portable Document Format', 'Printed Design Folder', 'Page Display Form'],
    answerIndex: 1,
    quip: 'Finally, a file format that looks the same on every laptop.',
  },
  {
    id: 'it03',
    category: 'Internet & Tech',
    difficulty: 'easy',
    prompt: 'Which company builds the iPhone, MacBook, and iPad?',
    options: ['Samsung', 'Apple', 'Sony', 'Google'],
    answerIndex: 1,
    quip: 'Warm-up pitch right down the middle of the plate.',
  },
  {
    id: 'it04',
    category: 'Internet & Tech',
    difficulty: 'easy',
    prompt: 'What is the mascot animal of the Linux operating system?',
    options: ['Fox', 'Octopus', 'Penguin', 'Owl'],
    answerIndex: 2,
    quip: 'Tux has quietly powered half the internet since the ’90s.',
  },
  {
    id: 'it05',
    category: 'Internet & Tech',
    difficulty: 'easy',
    prompt: 'Which social video app pioneered the short looping vertical feed known as "For You"?',
    options: ['Snapchat', 'TikTok', 'Twitch', 'Pinterest'],
    answerIndex: 1,
    quip: 'Five minutes of scrolling turns into 45 minutes instantly.',
  },
  {
    id: 'it06',
    category: 'Internet & Tech',
    difficulty: 'easy',
    prompt: 'In web browsers, what keyboard shortcut typically opens a new tab?',
    options: ['Ctrl/Cmd + W', 'Ctrl/Cmd + T', 'Ctrl/Cmd + R', 'Ctrl/Cmd + P'],
    answerIndex: 1,
    quip: 'Only 47 more tabs and you’ll definitely read them later.',
  },
  {
    id: 'it07',
    category: 'Internet & Tech',
    difficulty: 'easy',
    prompt: 'What does "Wi-Fi" connect devices to without using an Ethernet cable?',
    options: ['Satellite TV', 'A local wireless network', 'Bluetooth speakers only', 'Cellular towers only'],
    answerIndex: 1,
    quip: 'Step one of fixing it: unplug it for ten seconds.',
  },
  {
    id: 'it08',
    category: 'Internet & Tech',
    difficulty: 'easy',
    prompt: 'Which coding language’s mascot is a pair of blue-and-yellow snakes?',
    options: ['Ruby', 'Python', 'Rust', 'Go'],
    answerIndex: 1,
    quip: 'Named after Monty Python — not the reptile.',
  },
  {
    id: 'it09',
    category: 'Internet & Tech',
    difficulty: 'easy',
    prompt: 'What does "URL" stand for?',
    options: ['Universal Resource Link', 'Uniform Resource Locator', 'Unified Routing Label', 'User Request Line'],
    answerIndex: 1,
    quip: 'Every address bar starts with one.',
  },
  {
    id: 'it10',
    category: 'Internet & Tech',
    difficulty: 'easy',
    prompt: 'Which iconic internet GIF shows a tiny dog sitting in a burning room claiming "This is fine"?',
    options: ['Doge', 'KC Green’s Question Hound', 'Keyboard Cat', 'Pepe'],
    answerIndex: 1,
    quip: 'Honestly the most relatable Monday-morning mood online.',
  },
  {
    id: 'it11',
    category: 'Internet & Tech',
    difficulty: 'medium',
    prompt: 'Who created the distributed version-control system Git in 2005?',
    options: ['Guido van Rossum', 'Linus Torvalds', 'Ken Thompson', 'Brendan Eich'],
    answerIndex: 1,
    quip: 'Built in about two weeks to manage the Linux kernel.',
  },
  {
    id: 'it12',
    category: 'Internet & Tech',
    difficulty: 'medium',
    prompt: 'What is the maximum number of characters in a classic 2006–2017 tweet?',
    options: ['120', '140', '160', '280'],
    answerIndex: 1,
    quip: 'Shaped around old SMS text message limits.',
  },
  {
    id: 'it13',
    category: 'Internet & Tech',
    difficulty: 'medium',
    prompt: 'Which British computer scientist invented the World Wide Web in 1989 at CERN?',
    options: ['Alan Turing', 'Tim Berners-Lee', 'Ada Lovelace', 'Vint Cerf'],
    answerIndex: 1,
    quip: 'And gave the whole thing away royalty-free.',
  },
  {
    id: 'it14',
    category: 'Internet & Tech',
    difficulty: 'medium',
    prompt: 'In Git, which command creates a clean copy of a commit’s inverse rather than rewriting history?',
    options: ['git reset --hard', 'git rebase', 'git revert', 'git stash'],
    answerIndex: 2,
    quip: 'Your team’s main branch says thank you.',
  },
  {
    id: 'it15',
    category: 'Internet & Tech',
    difficulty: 'medium',
    prompt: 'Which image format supports lossless compression, transparency, and no 256-color cap?',
    options: ['JPEG', 'PNG', 'BMP', 'ICO'],
    answerIndex: 1,
    quip: 'UI designers’ trusty friend since 1996.',
  },
  {
    id: 'it16',
    category: 'Internet & Tech',
    difficulty: 'medium',
    prompt: 'What was the very first YouTube video uploaded in April 2005 titled?',
    options: ['Keyboard Cat', 'Me at the zoo', 'Evolution of Dance', 'Charlie Bit My Finger'],
    answerIndex: 1,
    quip: 'Nineteen seconds about elephant trunks — pure history.',
  },
  {
    id: 'it17',
    category: 'Internet & Tech',
    difficulty: 'medium',
    prompt: 'Which color-coded 2015 internet illusion split the planet between "blue & black" and "white & gold"?',
    options: ['The Sneakers', 'The Dress', 'The Couch', 'The Nail Polish'],
    answerIndex: 1,
    quip: 'Yes, it really was blue and black. We survived the debate.',
  },
  {
    id: 'it18',
    category: 'Internet & Tech',
    difficulty: 'medium',
    prompt: 'What does "CSS" stand for in web development?',
    options: ['Creative Script System', 'Cascading Style Sheets', 'Coded Screen Syntax', 'Column Structure Spec'],
    answerIndex: 1,
    quip: 'Centering a div has humbled us all.',
  },
  {
    id: 'it19',
    category: 'Internet & Tech',
    difficulty: 'medium',
    prompt: 'Which Japanese emoji creator designed the original 176 mobile emoji set for NTT DoCoMo in 1999?',
    options: ['Shigetaka Kurita', 'Satoshi Tajiri', 'Kenya Hara', 'Masayuki Uemura'],
    answerIndex: 0,
    quip: 'Twelve-by-twelve pixel art now displayed in MoMA.',
  },
  {
    id: 'it20',
    category: 'Internet & Tech',
    difficulty: 'medium',
    prompt: 'Which programming language compiles to run safely without garbage collection using a "borrow checker"?',
    options: ['Swift', 'Kotlin', 'Rust', 'Zig'],
    answerIndex: 2,
    quip: 'Once it finally compiles, you celebrate.',
  },
  {
    id: 'it21',
    category: 'Internet & Tech',
    difficulty: 'spicy',
    prompt: 'Which 2017 research paper introduced the Transformer architecture powering modern LLMs?',
    options: ['Sequence to Sequence', 'Attention Is All You Need', 'Deep Residual Learning', 'BERT Pre-training'],
    answerIndex: 1,
    quip: 'Eight authors, one iconic title, an entire AI wave.',
  },
  {
    id: 'it22',
    category: 'Internet & Tech',
    difficulty: 'spicy',
    prompt: 'What HTTP status code was famously added as an April Fools’ joke in RFC 2324 meaning "I’m a teapot"?',
    options: ['412', '418', '420', '451'],
    answerIndex: 1,
    quip: 'Cannot brew coffee — specification strictly forbids it.',
  },
  {
    id: 'it23',
    category: 'Internet & Tech',
    difficulty: 'spicy',
    prompt: 'Which standard network port does HTTPS use by default?',
    options: ['22', '80', '443', '8080'],
    answerIndex: 2,
    quip: 'Locks down your traffic before you even spot the padlock.',
  },
  {
    id: 'it24',
    category: 'Internet & Tech',
    difficulty: 'spicy',
    prompt: 'What is the maximum decimal value of a single unsigned 8-bit byte?',
    options: ['127', '128', '255', '256'],
    answerIndex: 2,
    quip: 'Zero through 255 — that’s 256 total states.',
  },
  {
    id: 'it25',
    category: 'Internet & Tech',
    difficulty: 'spicy',
    prompt: 'In relational databases, what does the "A" in ACID transactions stand for?',
    options: ['Availability', 'Atomicity', 'Asynchronous', 'Aggregation'],
    answerIndex: 1,
    quip: 'All or nothing — no half-finished transfers allowed.',
  },
  {
    id: 'it26',
    category: 'Internet & Tech',
    difficulty: 'spicy',
    prompt: 'Which pioneer coined the term "debugging" after her team found a moth stuck inside a relay of the Mark II?',
    options: ['Ada Lovelace', 'Margaret Hamilton', 'Grace Hopper', 'Radia Perlman'],
    answerIndex: 2,
    quip: 'They literally taped the moth into the logbook.',
  },
  {
    id: 'it27',
    category: 'Internet & Tech',
    difficulty: 'spicy',
    prompt: 'What DNS record type maps a domain name directly to an IPv6 address?',
    options: ['A', 'AAAA', 'CNAME', 'PTR'],
    answerIndex: 1,
    quip: 'Four A’s for four times the address bits (128 vs 32).',
  },
  {
    id: 'it28',
    category: 'Internet & Tech',
    difficulty: 'spicy',
    prompt: 'What was the very first internet domain name ever registered in March 1985?',
    options: ['mit.edu', 'symbolics.com', 'ibm.com', 'xerox.com'],
    answerIndex: 1,
    quip: 'Still online as a little digital museum.',
  },
  {
    id: 'it29',
    category: 'Internet & Tech',
    difficulty: 'spicy',
    prompt: 'In big-O notation, what is the average lookup time of a well-sized hash table?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
    answerIndex: 0,
    quip: 'Constant time — the magic trick behind almost every fast app.',
  },
  {
    id: 'it30',
    category: 'Internet & Tech',
    difficulty: 'spicy',
    prompt: 'Which 1995 scripting language was famously prototyped in just ten days by Brendan Eich?',
    options: ['PHP', 'JavaScript', 'Perl', 'Lua'],
    answerIndex: 1,
    quip: 'And now it runs everything from browser games to servers.',
  },

  // ================= Science & Space (30) =================
  {
    id: 'ss01',
    category: 'Science & Space',
    difficulty: 'easy',
    prompt: 'Which planet in our solar system is famously known as the Red Planet?',
    options: ['Venus', 'Mars', 'Jupiter', 'Mercury'],
    answerIndex: 1,
    quip: 'Iron oxide dust makes the whole skyline rusty.',
  },
  {
    id: 'ss02',
    category: 'Science & Space',
    difficulty: 'easy',
    prompt: 'What chemical symbol represents gold on the periodic table?',
    options: ['Ag', 'Gd', 'Au', 'Go'],
    answerIndex: 2,
    quip: 'From the Latin "aurum" — shining dawn.',
  },
  {
    id: 'ss03',
    category: 'Science & Space',
    difficulty: 'easy',
    prompt: 'Which powerful space telescope launched in December 2021 to succeed Hubble in infrared?',
    options: ['Kepler', 'James Webb', 'Spitzer', 'Voyager 2'],
    answerIndex: 1,
    quip: 'Eighteen gold-coated hexagonal mirrors peering back 13 billion years.',
  },
  {
    id: 'ss04',
    category: 'Science & Space',
    difficulty: 'easy',
    prompt: 'What gas makes up roughly 78% of Earth’s atmosphere?',
    options: ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Argon'],
    answerIndex: 2,
    quip: 'Quietly dominating every breath you take.',
  },
  {
    id: 'ss05',
    category: 'Science & Space',
    difficulty: 'easy',
    prompt: 'Which organ in the human body pumps oxygenated blood through the circulatory system?',
    options: ['Lungs', 'Liver', 'Heart', 'Kidney'],
    answerIndex: 2,
    quip: 'About 100,000 beats a day without asking for a weekend off.',
  },
  {
    id: 'ss06',
    category: 'Science & Space',
    difficulty: 'easy',
    prompt: 'What is the hardest naturally occurring mineral on the Mohs scale?',
    options: ['Quartz', 'Ruby', 'Diamond', 'Topaz'],
    answerIndex: 2,
    quip: 'Carbon atoms locked into a crystal superpower.',
  },
  {
    id: 'ss07',
    category: 'Science & Space',
    difficulty: 'easy',
    prompt: 'How many bones does a typical adult human skeleton have?',
    options: ['196', '206', '218', '224'],
    answerIndex: 1,
    quip: 'Babies start with around 300 before many fuse together.',
  },
  {
    id: 'ss08',
    category: 'Science & Space',
    difficulty: 'easy',
    prompt: 'Which planet has the most prominent system of icy rings?',
    options: ['Uranus', 'Jupiter', 'Saturn', 'Neptune'],
    answerIndex: 2,
    quip: 'Photogenic enough to be every science poster’s star.',
  },
  {
    id: 'ss09',
    category: 'Science & Space',
    difficulty: 'easy',
    prompt: 'What part of a plant cell captures sunlight for photosynthesis?',
    options: ['Nucleus', 'Chloroplast', 'Ribosome', 'Vacuole'],
    answerIndex: 1,
    quip: 'Tiny solar panels painted bright green.',
  },
  {
    id: 'ss10',
    category: 'Science & Space',
    difficulty: 'easy',
    prompt: 'What is the closest star to Earth after the Sun?',
    options: ['Sirius', 'Betelgeuse', 'Proxima Centauri', 'Vega'],
    answerIndex: 2,
    quip: 'Only 4.24 light-years away — basically next door.',
  },
  {
    id: 'ss11',
    category: 'Science & Space',
    difficulty: 'medium',
    prompt: 'Which Apollo mission first landed humans on the Moon in July 1969?',
    options: ['Apollo 8', 'Apollo 11', 'Apollo 12', 'Apollo 13'],
    answerIndex: 1,
    quip: 'Tranquility Base here — the Eagle has landed.',
  },
  {
    id: 'ss12',
    category: 'Science & Space',
    difficulty: 'medium',
    prompt: 'What is the only metal that is liquid at standard room temperature?',
    options: ['Gallium', 'Mercury', 'Cesium', 'Bismuth'],
    answerIndex: 1,
    quip: 'Also nicknamed quicksilver for a reason.',
  },
  {
    id: 'ss13',
    category: 'Science & Space',
    difficulty: 'medium',
    prompt: 'Which scientist formulated the three laws of motion and universal gravitation?',
    options: ['Galileo Galilei', 'Johannes Kepler', 'Isaac Newton', 'Michael Faraday'],
    answerIndex: 2,
    quip: 'Apple story optional; calculus was very real.',
  },
  {
    id: 'ss14',
    category: 'Science & Space',
    difficulty: 'medium',
    prompt: 'What is the largest moon orbiting Saturn?',
    options: ['Europa', 'Titan', 'Ganymede', 'Phobos'],
    answerIndex: 1,
    quip: 'Thick orange haze and liquid methane lakes.',
  },
  {
    id: 'ss15',
    category: 'Science & Space',
    difficulty: 'medium',
    prompt: 'What does the acronym "DNA" stand for?',
    options: ['Dynamic Nuclear Acid', 'Deoxyribonucleic Acid', 'Double Nucleotide Assembly', 'Dextrose Nitrate Acid'],
    answerIndex: 1,
    quip: 'A spiral staircase carrying every blueprint for life.',
  },
  {
    id: 'ss16',
    category: 'Science & Space',
    difficulty: 'medium',
    prompt: 'At what temperature are Celsius and Fahrenheit exactly equal?',
    options: ['−32°', '−40°', '0°', '−18°'],
    answerIndex: 1,
    quip: 'Cold enough that both thermometers stop arguing.',
  },
  {
    id: 'ss17',
    category: 'Science & Space',
    difficulty: 'medium',
    prompt: 'Which force gives subatomic particles like electrons their mass via its famous field?',
    options: ['Strong force', 'Higgs mechanism', 'Casimir effect', 'Coulomb force'],
    answerIndex: 1,
    quip: 'Confirmed at CERN’s Large Hadron Collider in 2012.',
  },
  {
    id: 'ss18',
    category: 'Science & Space',
    difficulty: 'medium',
    prompt: 'How long does sunlight take to travel from the Sun to Earth?',
    options: ['About 2 minutes', 'About 8 minutes', 'About 15 minutes', 'About 24 minutes'],
    answerIndex: 1,
    quip: '8 minutes 20 seconds — every sunny morning is a tiny replay.',
  },
  {
    id: 'ss19',
    category: 'Science & Space',
    difficulty: 'medium',
    prompt: 'Which blood type is known as the universal red-blood-cell donor?',
    options: ['AB positive', 'O positive', 'O negative', 'A negative'],
    answerIndex: 2,
    quip: 'Zero A, B, or Rh antigens means emergency rooms treasure it.',
  },
  {
    id: 'ss20',
    category: 'Science & Space',
    difficulty: 'medium',
    prompt: 'Which spacecraft became the first human-made object to enter interstellar space in 2012?',
    options: ['Pioneer 10', 'Voyager 1', 'New Horizons', 'Cassini'],
    answerIndex: 1,
    quip: 'Still carrying a Golden Record of Earth songs out in the dark.',
  },
  {
    id: 'ss21',
    category: 'Science & Space',
    difficulty: 'spicy',
    prompt: 'What is the boundary around a black hole beyond which not even light can escape?',
    options: ['Roche limit', 'Event horizon', 'Oort cloud', 'Photon wall'],
    answerIndex: 1,
    quip: 'Also a terrific metaphor for forgetting to save your draft.',
  },
  {
    id: 'ss22',
    category: 'Science & Space',
    difficulty: 'spicy',
    prompt: 'Which element has atomic number 74 and the highest melting point of any pure metal?',
    options: ['Titanium', 'Tungsten', 'Platinum', 'Osmium'],
    answerIndex: 1,
    quip: 'Symbol W from wolfram — melts at a wild 3,422°C.',
  },
  {
    id: 'ss23',
    category: 'Science & Space',
    difficulty: 'spicy',
    prompt: 'What is the largest volcano in the entire solar system, located on Mars?',
    options: ['Mauna Kea', 'Olympus Mons', 'Tharsis Tholus', 'Maxwell Montes'],
    answerIndex: 1,
    quip: 'Nearly three times the height of Mount Everest.',
  },
  {
    id: 'ss24',
    category: 'Science & Space',
    difficulty: 'spicy',
    prompt: 'Which scientist used X-ray diffraction Photo 51 to reveal DNA’s double-helix structure?',
    options: ['Marie Curie', 'Rosalind Franklin', 'Barbara McClintock', 'Dorothy Hodgkin'],
    answerIndex: 1,
    quip: 'Sharpest photograph in twentieth-century biology.',
  },
  {
    id: 'ss25',
    category: 'Science & Space',
    difficulty: 'spicy',
    prompt: 'Which galaxy is the nearest major spiral neighbor rushing toward the Milky Way?',
    options: ['Triangulum', 'Whirlpool', 'Andromeda', 'Sombrero'],
    answerIndex: 2,
    quip: 'Scheduled to merge in about 4.5 billion years — mark your calendar.',
  },
  {
    id: 'ss26',
    category: 'Science & Space',
    difficulty: 'spicy',
    prompt: 'What phenomenon bends light around massive galaxy clusters, acting like a cosmic magnifying glass?',
    options: ['Refraction drift', 'Gravitational lensing', 'Doppler shift', 'Cherenkov glow'],
    answerIndex: 1,
    quip: 'Einstein predicted it; JWST turned it into wallpaper.',
  },
  {
    id: 'ss27',
    category: 'Science & Space',
    difficulty: 'spicy',
    prompt: 'What is the SI unit of electrical capacitance?',
    options: ['Henry', 'Farad', 'Weber', 'Tesla'],
    answerIndex: 1,
    quip: 'Named after Michael Faraday, father of electromagnetism.',
  },
  {
    id: 'ss28',
    category: 'Science & Space',
    difficulty: 'spicy',
    prompt: 'Which CRISPR enzyme acts as the famous programmable molecular "scissors"?',
    options: ['Polymerase', 'Helicase', 'Cas9', 'Ligase'],
    answerIndex: 2,
    quip: 'Borrowed straight from bacterial immune defense.',
  },
  {
    id: 'ss29',
    category: 'Science & Space',
    difficulty: 'spicy',
    prompt: 'Approximately how hot is absolute zero (0 Kelvin) in degrees Celsius?',
    options: ['−196.2°C', '−235.0°C', '−273.15°C', '−301.5°C'],
    answerIndex: 2,
    quip: 'Atomic motion gets about as chill as physics allows.',
  },
  {
    id: 'ss30',
    category: 'Science & Space',
    difficulty: 'spicy',
    prompt: 'Which moon of Jupiter hides a global salty ocean under an icy crust and sprays water plumes?',
    options: ['Io', 'Europa', 'Callisto', 'Amalthea'],
    answerIndex: 1,
    quip: 'NASA’s Europa Clipper is already on its way to peek closer.',
  },

  // ================= World & Culture (30) =================
  {
    id: 'wc01',
    category: 'World & Culture',
    difficulty: 'easy',
    prompt: 'Which city hosted the 2024 Summer Olympic Games?',
    options: ['Tokyo', 'Paris', 'London', 'Los Angeles'],
    answerIndex: 1,
    quip: 'Beach volleyball right under the Eiffel Tower hit different.',
  },
  {
    id: 'wc02',
    category: 'World & Culture',
    difficulty: 'easy',
    prompt: 'Which Japanese dish consists of vinegared rice paired with seafood or vegetables?',
    options: ['Ramen', 'Tempura', 'Sushi', 'Udon'],
    answerIndex: 2,
    quip: 'Pro tip: dip the fish, not the rice.',
  },
  {
    id: 'wc03',
    category: 'World & Culture',
    difficulty: 'easy',
    prompt: 'In which country would you find the ancient citadel Machu Picchu?',
    options: ['Mexico', 'Chile', 'Peru', 'Colombia'],
    answerIndex: 2,
    quip: 'Perched 2,430 meters up in the misty Andes.',
  },
  {
    id: 'wc04',
    category: 'World & Culture',
    difficulty: 'easy',
    prompt: 'Which museum in Paris is home to the Mona Lisa?',
    options: ['Musée d’Orsay', 'The Louvre', 'Centre Pompidou', 'Rodin Museum'],
    answerIndex: 1,
    quip: 'Expect 200 phones held up around one surprisingly tiny painting.',
  },
  {
    id: 'wc05',
    category: 'World & Culture',
    difficulty: 'easy',
    prompt: 'Which continent has the largest number of sovereign countries?',
    options: ['Asia', 'Europe', 'Africa', 'South America'],
    answerIndex: 2,
    quip: 'Fifty-four diverse nations packed with languages and landmarks.',
  },
  {
    id: 'wc06',
    category: 'World & Culture',
    difficulty: 'easy',
    prompt: 'Which iconic Italian city is famous for its canals and gondolas?',
    options: ['Florence', 'Venice', 'Milan', 'Naples'],
    answerIndex: 1,
    quip: 'Cars stayed outside — boats got the whole commute.',
  },
  {
    id: 'wc07',
    category: 'World & Culture',
    difficulty: 'easy',
    prompt: 'What is the traditional Spanish cold tomato-and-bread soup called?',
    options: ['Paella', 'Gazpacho', 'Chorizo', 'Tarta'],
    answerIndex: 1,
    quip: 'Summer heat’s favorite liquid antidote.',
  },
  {
    id: 'wc08',
    category: 'World & Culture',
    difficulty: 'easy',
    prompt: 'Which desert covers much of northern Africa and is the world’s largest hot desert?',
    options: ['Gobi', 'Kalahari', 'Sahara', 'Atacama'],
    answerIndex: 2,
    quip: 'Roughly the size of the entire United States.',
  },
  {
    id: 'wc09',
    category: 'World & Culture',
    difficulty: 'easy',
    prompt: 'Which celebration in Mexico honors loved ones with marigolds, candles, and sugar skulls?',
    options: ['Cinco de Mayo', 'Día de los Muertos', 'Las Posadas', 'La Tomatina'],
    answerIndex: 1,
    quip: 'Vibrant memory, zero gloom.',
  },
  {
    id: 'wc10',
    category: 'World & Culture',
    difficulty: 'easy',
    prompt: 'Which country gifted the Statue of Liberty to the United States in 1886?',
    options: ['United Kingdom', 'Italy', 'France', 'Spain'],
    answerIndex: 2,
    quip: 'Designed by Bartholdi with inner ironwork by Gustave Eiffel.',
  },
  {
    id: 'wc11',
    category: 'World & Culture',
    difficulty: 'medium',
    prompt: 'Which country spans the most time zones when including its overseas territories?',
    options: ['Russia', 'United States', 'France', 'United Kingdom'],
    answerIndex: 2,
    quip: 'Twelve time zones — the sun genuinely never sets on French croissants.',
  },
  {
    id: 'wc12',
    category: 'World & Culture',
    difficulty: 'medium',
    prompt: 'Which Turkish city is famously the only major metropolis straddling Europe and Asia?',
    options: ['Ankara', 'Izmir', 'Istanbul', 'Antalya'],
    answerIndex: 2,
    quip: 'Cross the Bosphorus ferry and you literally switch continents for tea.',
  },
  {
    id: 'wc13',
    category: 'World & Culture',
    difficulty: 'medium',
    prompt: 'What is the capital city of Australia?',
    options: ['Sydney', 'Melbourne', 'Canberra', 'Brisbane'],
    answerIndex: 2,
    quip: 'Built as a peaceful compromise between Sydney and Melbourne.',
  },
  {
    id: 'wc14',
    category: 'World & Culture',
    difficulty: 'medium',
    prompt: 'Which Dutch artist painted "The Starry Night" in 1889?',
    options: ['Johannes Vermeer', 'Rembrandt', 'Vincent van Gogh', 'Piet Mondrian'],
    answerIndex: 2,
    quip: 'Swirling cobalt skies straight out of Saint-Rémy.',
  },
  {
    id: 'wc15',
    category: 'World & Culture',
    difficulty: 'medium',
    prompt: 'Which ancient city in Jordan is famous for rose-red buildings carved straight into sandstone cliffs?',
    options: ['Palmyra', 'Petra', 'Jerash', 'Luxor'],
    answerIndex: 1,
    quip: 'Walk through the narrow Siq and boom — The Treasury.',
  },
  {
    id: 'wc16',
    category: 'World & Culture',
    difficulty: 'medium',
    prompt: 'What is the deepest freshwater lake on Earth, located in Siberia?',
    options: ['Lake Tanganyika', 'Lake Superior', 'Lake Baikal', 'Crater Lake'],
    answerIndex: 2,
    quip: 'Holds around one-fifth of the planet’s unfrozen surface freshwater.',
  },
  {
    id: 'wc17',
    category: 'World & Culture',
    difficulty: 'medium',
    prompt: 'Which fermented Korean side dish of spiced cabbage is considered a national staple?',
    options: ['Gochujang', 'Kimchi', 'Bulgogi', 'Bibimbap'],
    answerIndex: 1,
    quip: 'So cherished that Korea builds dedicated kimchi refrigerators.',
  },
  {
    id: 'wc18',
    category: 'World & Culture',
    difficulty: 'medium',
    prompt: 'Which language has the most native speakers worldwide?',
    options: ['English', 'Spanish', 'Hindi', 'Mandarin Chinese'],
    answerIndex: 3,
    quip: 'Over 900 million native voices.',
  },
  {
    id: 'wc19',
    category: 'World & Culture',
    difficulty: 'medium',
    prompt: 'Which river flows through Vienna, Budapest, and Belgrade on its way to the Black Sea?',
    options: ['Rhine', 'Danube', 'Elbe', 'Po'],
    answerIndex: 1,
    quip: 'Threads through ten countries — more than any other river.',
  },
  {
    id: 'wc20',
    category: 'World & Culture',
    difficulty: 'medium',
    prompt: 'Which West African literary classic by Chinua Achebe was published in 1958?',
    options: ['Half of a Yellow Sun', 'Things Fall Apart', 'Americanah', 'No Longer at Ease'],
    answerIndex: 1,
    quip: 'Translated into more than 50 languages around the globe.',
  },
  {
    id: 'wc21',
    category: 'World & Culture',
    difficulty: 'spicy',
    prompt: 'Which architect designed Barcelona’s soaring Sagrada Família basilica?',
    options: ['Le Corbusier', 'Antoni Gaudí', 'Santiago Calatrava', 'Frank Lloyd Wright'],
    answerIndex: 1,
    quip: 'Started in 1882 and still turning stone into geometry.',
  },
  {
    id: 'wc22',
    category: 'World & Culture',
    difficulty: 'spicy',
    prompt: 'Which writing system used in South Korea was scientifically designed under King Sejong in the 1440s?',
    options: ['Katakana', 'Hangul', 'Devanagari', 'Cyrillic'],
    answerIndex: 1,
    quip: 'Letter shapes literally mimic your mouth and tongue.',
  },
  {
    id: 'wc23',
    category: 'World & Culture',
    difficulty: 'spicy',
    prompt: 'Which country is home to the world’s oldest continuously operating university, al-Qarawiyyin (founded 859 CE)?',
    options: ['Egypt', 'Morocco', 'Tunisia', 'Iraq'],
    answerIndex: 1,
    quip: 'Founded in Fez by Fatima al-Fihri.',
  },
  {
    id: 'wc24',
    category: 'World & Culture',
    difficulty: 'spicy',
    prompt: 'Which tiny Himalayan kingdom measures national progress with "Gross National Happiness"?',
    options: ['Nepal', 'Bhutan', 'Sikkim', 'Laos'],
    answerIndex: 1,
    quip: 'Also carbon-negative — genuinely ahead of the curve.',
  },
  {
    id: 'wc25',
    category: 'World & Culture',
    difficulty: 'spicy',
    prompt: 'Which strait separates Morocco in Africa from Spain in Europe?',
    options: ['Strait of Hormuz', 'Strait of Gibraltar', 'Strait of Messina', 'Bosphorus'],
    answerIndex: 1,
    quip: 'Less than 15 kilometers between two entire continents.',
  },
  {
    id: 'wc26',
    category: 'World & Culture',
    difficulty: 'spicy',
    prompt: 'Which South American capital sits highest above sea level as a seat of government?',
    options: ['Quito', 'Bogotá', 'La Paz', 'Santiago'],
    answerIndex: 2,
    quip: 'At ~3,650 meters, even the commuter network uses aerial cable cars.',
  },
  {
    id: 'wc27',
    category: 'World & Culture',
    difficulty: 'spicy',
    prompt: 'Which ancient library in Egypt became the most famous center of scholarship in the classical world?',
    options: ['Library of Pergamum', 'Library of Alexandria', 'Library of Celsus', 'House of Wisdom'],
    answerIndex: 1,
    quip: 'Scrolls from every ship docking in port were copied on the spot.',
  },
  {
    id: 'wc28',
    category: 'World & Culture',
    difficulty: 'spicy',
    prompt: 'Which 20th-century Mexican artist painted vivid self-portraits from her home, La Casa Azul?',
    options: ['Remedios Varo', 'Frida Kahlo', 'Leonora Carrington', 'Tamara de Lempicka'],
    answerIndex: 1,
    quip: 'Unflinching honesty in bold cobalt blue.',
  },
  {
    id: 'wc29',
    category: 'World & Culture',
    difficulty: 'spicy',
    prompt: 'Which country has the most UNESCO World Heritage Sites as of 2024?',
    options: ['China', 'France', 'Italy', 'Spain'],
    answerIndex: 2,
    quip: 'Hard to dig a subway tunnel in Italy without discovering history.',
  },
  {
    id: 'wc30',
    category: 'World & Culture',
    difficulty: 'spicy',
    prompt: 'Which island nation in the Indian Ocean is the only natural home of wild lemurs?',
    options: ['Sri Lanka', 'Madagascar', 'Mauritius', 'Zanzibar'],
    answerIndex: 1,
    quip: 'Drifted off on its own evolutionary remix millions of years ago.',
  },

  // ── Animals (24 questions: 8 easy, 8 medium, 8 spicy) ───────────────────
  {
    id: 'an1',
    category: 'Animals',
    difficulty: 'easy',
    prompt: 'Which land animal is the fastest sprinter on Earth?',
    options: ['Lion', 'Cheetah', 'Greyhound', 'Pronghorn'],
    answerIndex: 1,
    quip: '0 to 60 mph faster than most sports cars.',
  },
  {
    id: 'an2',
    category: 'Animals',
    difficulty: 'easy',
    prompt: 'How many hearts does an octopus have?',
    options: ['One', 'Two', 'Three', 'Four'],
    answerIndex: 2,
    quip: 'Two pump to the gills, one handles the rest of the tentacle show.',
  },
  {
    id: 'an3',
    category: 'Animals',
    difficulty: 'easy',
    prompt: 'Which mammal is capable of true sustained flight?',
    options: ['Flying squirrel', 'Sugar glider', 'Bat', 'Colugo'],
    answerIndex: 2,
    quip: 'Everything else just glides dramatically.',
  },
  {
    id: 'an4',
    category: 'Animals',
    difficulty: 'easy',
    prompt: 'What is a baby kangaroo called?',
    options: ['Cub', 'Joey', 'Kit', 'Calf'],
    answerIndex: 1,
    quip: 'Small enough to ride shotgun in a built-in pouch.',
  },
  {
    id: 'an5',
    category: 'Animals',
    difficulty: 'easy',
    prompt: 'Which sea creature is the largest animal known to have ever lived?',
    options: ['Orca', 'Whale shark', 'Blue whale', 'Sperm whale'],
    answerIndex: 2,
    quip: 'Its tongue alone weighs about as much as an elephant.',
  },
  {
    id: 'an6',
    category: 'Animals',
    difficulty: 'easy',
    prompt: 'What is a group of lions famously called?',
    options: ['Pack', 'Herd', 'Pride', 'Troop'],
    answerIndex: 2,
    quip: 'And they sleep up to 20 hours a day like they earned it.',
  },
  {
    id: 'an7',
    category: 'Animals',
    difficulty: 'easy',
    prompt: 'Which bird is famous for being unable to fly and laying the largest eggs?',
    options: ['Emu', 'Ostrich', 'Cassowary', 'Penguin'],
    answerIndex: 1,
    quip: 'One egg equals roughly two dozen chicken eggs.',
  },
  {
    id: 'an8',
    category: 'Animals',
    difficulty: 'easy',
    prompt: 'What color is a polar bear’s skin underneath its white-looking fur?',
    options: ['Pink', 'White', 'Black', 'Blue'],
    answerIndex: 2,
    quip: 'Black skin absorbs heat; translucent fur just scatters light.',
  },
  {
    id: 'an9',
    category: 'Animals',
    difficulty: 'medium',
    prompt: 'Which animal sleeps standing up on one leg to conserve body heat?',
    options: ['Pelican', 'Flamingo', 'Albatross', 'Ostrich'],
    answerIndex: 1,
    quip: 'Their joints literally lock into place so they barely spend energy.',
  },
  {
    id: 'an10',
    category: 'Animals',
    difficulty: 'medium',
    prompt: 'What is the collective noun for a group of crows?',
    options: ['Parliament', 'Murder', 'Pod', 'Cackle'],
    answerIndex: 1,
    quip: 'Nature’s goth social club.',
  },
  {
    id: 'an11',
    category: 'Animals',
    difficulty: 'medium',
    prompt: 'Which male sea creature carries the fertilized eggs and gives birth?',
    options: ['Narwhal', 'Seahorse', 'Manta ray', 'Clownfish'],
    answerIndex: 1,
    quip: 'Dad of the ocean, every single season.',
  },
  {
    id: 'an12',
    category: 'Animals',
    difficulty: 'medium',
    prompt: 'Which marsupial leaves cube-shaped droppings?',
    options: ['Koala', 'Wombat', 'Tasmanian devil', 'Quokka'],
    answerIndex: 1,
    quip: 'Built-in stackability so territory markers do not roll away.',
  },
  {
    id: 'an13',
    category: 'Animals',
    difficulty: 'medium',
    prompt: 'Which insect has the highest known wingbeat rate?',
    options: ['Honeybee', 'Biting midge', 'Dragonfly', 'Mosquito'],
    answerIndex: 1,
    quip: 'Over 1,000 flaps per second — pure buzz.',
  },
  {
    id: 'an14',
    category: 'Animals',
    difficulty: 'medium',
    prompt: 'How many legs does a lobster have, including its front claws?',
    options: ['Six', 'Eight', 'Ten', 'Twelve'],
    answerIndex: 2,
    quip: 'Decapod literally means ten-footed.',
  },
  {
    id: 'an15',
    category: 'Animals',
    difficulty: 'medium',
    prompt: 'Which mammal’s fingerprints are so close to human prints they can confuse experts?',
    options: ['Chimpanzee', 'Koala', 'Raccoon', 'Dolphin'],
    answerIndex: 1,
    quip: 'Good luck framing a eucalyptus addict.',
  },
  {
    id: 'an16',
    category: 'Animals',
    difficulty: 'medium',
    prompt: 'Which bird is the only one capable of flying backward steadily?',
    options: ['Kingfisher', 'Hummingbird', 'Swift', 'Barn swallow'],
    answerIndex: 1,
    quip: 'Figure-eight wingbeats turn it into a tiny feathered drone.',
  },
  {
    id: 'an17',
    category: 'Animals',
    difficulty: 'spicy',
    prompt: 'What is the only venomous primate known to science?',
    options: ['Aye-aye', 'Slow loris', 'Tarsier', 'Capuchin'],
    answerIndex: 1,
    quip: 'Cute eyes, toxic elbows — do not boop.',
  },
  {
    id: 'an18',
    category: 'Animals',
    difficulty: 'spicy',
    prompt: 'Which shark species is the longest-lived known vertebrate, living over 300 years?',
    options: ['Great white', 'Greenland shark', 'Whale shark', 'Basking shark'],
    answerIndex: 1,
    quip: 'Still cruising the Arctic with centuries on the clock.',
  },
  {
    id: 'an19',
    category: 'Animals',
    difficulty: 'spicy',
    prompt: 'What color is the blood of a horseshoe crab?',
    options: ['Green', 'Clear', 'Blue', 'Purple'],
    answerIndex: 2,
    quip: 'Copper-based hemocyanin gives it that neon-royal tint.',
  },
  {
    id: 'an20',
    category: 'Animals',
    difficulty: 'spicy',
    prompt: 'Which mammal is famous for being one of the very few egg-laying monotremes alongside the platypus?',
    options: ['Pangolin', 'Echidna', 'Okapi', 'Fossa'],
    answerIndex: 1,
    quip: 'Spiky, toothless, and proudly breaking mammal rules.',
  },
  {
    id: 'an21',
    category: 'Animals',
    difficulty: 'spicy',
    prompt: 'What is the technical name for the fearsome snapping sound created by a pistol shrimp’s claw?',
    options: ['Echolocation', 'Cavitation bubble', 'Sonar pulse', 'Stridulation'],
    answerIndex: 1,
    quip: 'It collapses so violently it flashes brief plasma-hot temperatures.',
  },
  {
    id: 'an22',
    category: 'Animals',
    difficulty: 'spicy',
    prompt: 'Which jellyfish species can revert its cells back to a juvenile polyp, earning the title "immortal jellyfish"?',
    options: ['Moon jelly', 'Turritopsis dohrnii', 'Box jellyfish', 'Portuguese man o’ war'],
    answerIndex: 1,
    quip: 'The ocean’s ultimate factory reset button.',
  },
  {
    id: 'an23',
    category: 'Animals',
    difficulty: 'spicy',
    prompt: 'How many stomach compartments does a cow have?',
    options: ['Two', 'Three', 'Four', 'Five'],
    answerIndex: 2,
    quip: 'Rumen, reticulum, omasum, and abomasum — heavy-duty salad engineering.',
  },
  {
    id: 'an24',
    category: 'Animals',
    difficulty: 'spicy',
    prompt: 'Which bird has the widest wingspan of any living bird?',
    options: ['Andean condor', 'Wandering albatross', 'Mute swan', 'Harpy eagle'],
    answerIndex: 1,
    quip: 'Over 11 feet tip to tip, gliding thousands of miles without flapping.',
  },

  // ── Greek Mythology (24 questions: 8 easy, 8 medium, 8 spicy) ───────────
  {
    id: 'gm1',
    category: 'Greek Mythology',
    difficulty: 'easy',
    prompt: 'Who is the king of the Olympian gods and ruler of the sky?',
    options: ['Poseidon', 'Zeus', 'Apollo', 'Ares'],
    answerIndex: 1,
    quip: 'Lightning bolt in hand, dramatic plotline guaranteed.',
  },
  {
    id: 'gm2',
    category: 'Greek Mythology',
    difficulty: 'easy',
    prompt: 'Which god ruled over the seas with a trident?',
    options: ['Hades', 'Hermes', 'Poseidon', 'Hephaestus'],
    answerIndex: 2,
    quip: 'Earthshaker, horse-maker, and bad person to insult on a boat.',
  },
  {
    id: 'gm3',
    category: 'Greek Mythology',
    difficulty: 'easy',
    prompt: 'Who was the Greek goddess of wisdom and warfare, namesake of Athens?',
    options: ['Hera', 'Artemis', 'Athena', 'Demeter'],
    answerIndex: 2,
    quip: 'Sprang straight from Zeus’s headache fully armored.',
  },
  {
    id: 'gm4',
    category: 'Greek Mythology',
    difficulty: 'easy',
    prompt: 'Which three-headed dog guarded the entrance to the Underworld?',
    options: ['Orthrus', 'Cerberus', 'Chimera', 'Fenrir'],
    answerIndex: 1,
    quip: 'His name likely relates to "spotted" — the original Spot.',
  },
  {
    id: 'gm5',
    category: 'Greek Mythology',
    difficulty: 'easy',
    prompt: 'Who flew too close to the sun on wings held together with wax?',
    options: ['Daedalus', 'Perseus', 'Icarus', 'Bellerophon'],
    answerIndex: 2,
    quip: 'His dad gave literally one rule.',
  },
  {
    id: 'gm6',
    category: 'Greek Mythology',
    difficulty: 'easy',
    prompt: 'Which Gorgon had living snakes for hair and turned onlookers to stone?',
    options: ['Scylla', 'Medusa', 'Circe', 'Calypso'],
    answerIndex: 1,
    quip: 'Do not make eye contact without a bronze shield.',
  },
  {
    id: 'gm7',
    category: 'Greek Mythology',
    difficulty: 'easy',
    prompt: 'Who was the swift messenger god with winged sandals?',
    options: ['Dionysus', 'Hermes', 'Eros', 'Helios'],
    answerIndex: 1,
    quip: 'Same-second delivery before delivery apps existed.',
  },
  {
    id: 'gm8',
    category: 'Greek Mythology',
    difficulty: 'easy',
    prompt: 'Which hero completed Twelve Labors to atone for his crimes?',
    options: ['Achilles', 'Theseus', 'Heracles', 'Odysseus'],
    answerIndex: 2,
    quip: 'Known as Hercules to Rome, Heracles to Greece.',
  },
  {
    id: 'gm9',
    category: 'Greek Mythology',
    difficulty: 'medium',
    prompt: 'Who was the ferryman who carried souls across the river Styx or Acheron?',
    options: ['Thanatos', 'Charon', 'Minos', 'Hypnos'],
    answerIndex: 1,
    quip: 'No coin, no cruise.',
  },
  {
    id: 'gm10',
    category: 'Greek Mythology',
    difficulty: 'medium',
    prompt: 'Whose abduction by Hades explained the changing of the seasons?',
    options: ['Eurydice', 'Persephone', 'Psyche', 'Ariadne'],
    answerIndex: 1,
    quip: 'Demeter takes winter off until her daughter returns.',
  },
  {
    id: 'gm11',
    category: 'Greek Mythology',
    difficulty: 'medium',
    prompt: 'Which monster, half-man and half-bull, stalked the Cretan Labyrinth?',
    options: ['Centaur', 'Minotaur', 'Cyclops', 'Satyr'],
    answerIndex: 1,
    quip: 'Ariadne’s thread was the original GPS.',
  },
  {
    id: 'gm12',
    category: 'Greek Mythology',
    difficulty: 'medium',
    prompt: 'What was the one vulnerable spot on the warrior Achilles?',
    options: ['His chest', 'His shoulder', 'His heel', 'His wrist'],
    answerIndex: 2,
    quip: 'One grip above the ankle left an eternal idiom.',
  },
  {
    id: 'gm13',
    category: 'Greek Mythology',
    difficulty: 'medium',
    prompt: 'Who built the legendary Labyrinth on Crete for King Minos?',
    options: ['Hephaestus', 'Daedalus', 'Pygmalion', 'Cadmus'],
    answerIndex: 1,
    quip: 'So good at designing mazes he had to invent wings to leave.',
  },
  {
    id: 'gm14',
    category: 'Greek Mythology',
    difficulty: 'medium',
    prompt: 'Which Titan stole fire from Olympus to give it to humanity?',
    options: ['Atlas', 'Cronus', 'Prometheus', 'Hyperion'],
    answerIndex: 2,
    quip: 'Gave humans cooking and metallurgy, got a liver-eating eagle.',
  },
  {
    id: 'gm15',
    category: 'Greek Mythology',
    difficulty: 'medium',
    prompt: 'Which musician ventured into the Underworld to rescue his wife Eurydice?',
    options: ['Pan', 'Orpheus', 'Paris', 'Jason'],
    answerIndex: 1,
    quip: 'Passed every boss fight, failed "do not turn around."',
  },
  {
    id: 'gm16',
    category: 'Greek Mythology',
    difficulty: 'medium',
    prompt: 'What winged horse sprang from the blood of Medusa?',
    options: ['Chiron', 'Pegasus', 'Arion', 'Sleipnir'],
    answerIndex: 1,
    quip: 'Instant mythology cover star.',
  },
  {
    id: 'gm17',
    category: 'Greek Mythology',
    difficulty: 'spicy',
    prompt: 'Which Titan was condemned to hold up the celestial heavens on his shoulders?',
    options: ['Prometheus', 'Atlas', 'Oceanus', 'Iapetus'],
    answerIndex: 1,
    quip: 'He holds the sky, not just the globe.',
  },
  {
    id: 'gm18',
    category: 'Greek Mythology',
    difficulty: 'spicy',
    prompt: 'What remained inside Pandora’s jar (or box) after all the evils escaped?',
    options: ['Wisdom', 'Hope', 'Mercy', 'Silence'],
    answerIndex: 1,
    quip: 'Elpis stayed sealed right at the bottom.',
  },
  {
    id: 'gm19',
    category: 'Greek Mythology',
    difficulty: 'spicy',
    prompt: 'What was the name of the golden ship sailed by Jason and his crew?',
    options: ['Trireme', 'Argo', 'Nautilus', 'Charybdis'],
    answerIndex: 1,
    quip: 'Built with a talking piece of oak from Dodona.',
  },
  {
    id: 'gm20',
    category: 'Greek Mythology',
    difficulty: 'spicy',
    prompt: 'Who was the king of Corinth punished to roll a boulder uphill forever?',
    options: ['Tantalus', 'Sisyphus', 'Midas', 'Ixion'],
    answerIndex: 1,
    quip: 'The mascot of every never-ending to-do list.',
  },
  {
    id: 'gm21',
    category: 'Greek Mythology',
    difficulty: 'spicy',
    prompt: 'Which three-named Moirai sister measured the thread of a mortal’s life?',
    options: ['Clotho', 'Lachesis', 'Atropos', 'Alecto'],
    answerIndex: 1,
    quip: 'Clotho spins, Lachesis measures, Atropos snips.',
  },
  {
    id: 'gm22',
    category: 'Greek Mythology',
    difficulty: 'spicy',
    prompt: 'Who was the Greek goddess of the rainbow and messenger for Hera?',
    options: ['Eos', 'Iris', 'Selene', 'Nike'],
    answerIndex: 1,
    quip: 'Also gave her name to flowers and eyes.',
  },
  {
    id: 'gm23',
    category: 'Greek Mythology',
    difficulty: 'spicy',
    prompt: 'Which river of the Underworld caused anyone who drank from it to forget everything?',
    options: ['Styx', 'Phlegethon', 'Lethe', 'Cocytus'],
    answerIndex: 2,
    quip: 'Literally means oblivion.',
  },
  {
    id: 'gm24',
    category: 'Greek Mythology',
    difficulty: 'spicy',
    prompt: 'What was the name of the giant bronze automaton that patrolled the shores of Crete?',
    options: ['Typhon', 'Talos', 'Antaeus', 'Briareus'],
    answerIndex: 1,
    quip: 'One ankle plug away from total shutdown.',
  },

  // ── History (24 questions: 8 easy, 8 medium, 8 spicy) ───────────────────
  {
    id: 'hi1',
    category: 'History',
    difficulty: 'easy',
    prompt: 'In which year did humans first walk on the Moon?',
    options: ['1965', '1969', '1972', '1975'],
    answerIndex: 1,
    quip: 'Apollo 11 brought a tiny giant leap to live TV.',
  },
  {
    id: 'hi2',
    category: 'History',
    difficulty: 'easy',
    prompt: 'Which ancient wonder is the only one still standing today?',
    options: ['Colossus of Rhodes', 'Great Pyramid of Giza', 'Lighthouse of Alexandria', 'Hanging Gardens'],
    answerIndex: 1,
    quip: 'Over 4,500 years old and still dominating the skyline.',
  },
  {
    id: 'hi3',
    category: 'History',
    difficulty: 'easy',
    prompt: 'Who painted the ceiling of the Sistine Chapel in Vatican City?',
    options: ['Leonardo da Vinci', 'Raphael', 'Michelangelo', 'Donatello'],
    answerIndex: 2,
    quip: 'Four years staring straight up on scaffolding.',
  },
  {
    id: 'hi4',
    category: 'History',
    difficulty: 'easy',
    prompt: 'Which German goldsmith introduced movable-type printing to Europe around 1440?',
    options: ['Johannes Gutenberg', 'Martin Luther', 'Albrecht Dürer', 'Carl Zeiss'],
    answerIndex: 0,
    quip: 'The original viral content machine.',
  },
  {
    id: 'hi5',
    category: 'History',
    difficulty: 'easy',
    prompt: 'Which wall dividing East and West Berlin fell in November 1989?',
    options: ['Hadrian’s Wall', 'Berlin Wall', 'Iron Curtain', 'Great Wall'],
    answerIndex: 1,
    quip: 'A televised sledgehammer party that reshaped Europe.',
  },
  {
    id: 'hi6',
    category: 'History',
    difficulty: 'easy',
    prompt: 'Which ship sank on its maiden voyage across the North Atlantic in April 1912?',
    options: ['Lusitania', 'RMS Titanic', 'HMS Victory', 'Britannic'],
    answerIndex: 1,
    quip: 'Still the most famous iceberg plot twist in history.',
  },
  {
    id: 'hi7',
    category: 'History',
    difficulty: 'easy',
    prompt: 'Who was the first woman to win a Nobel Prize, and the only person to win in two sciences?',
    options: ['Rosalind Franklin', 'Ada Lovelace', 'Marie Curie', 'Dorothy Hodgkin'],
    answerIndex: 2,
    quip: 'Physics and Chemistry — unmatched trophy shelf.',
  },
  {
    id: 'hi8',
    category: 'History',
    difficulty: 'easy',
    prompt: 'Which empire built the stone citadel of Machu Picchu high in the Andes?',
    options: ['Maya', 'Aztec', 'Inca', 'Olmec'],
    answerIndex: 2,
    quip: 'Zero mortar, earthquake-proof, cloud-level views.',
  },
  {
    id: 'hi9',
    category: 'History',
    difficulty: 'medium',
    prompt: 'In which year did the Roman Empire officially fall in the West with the deposition of Romulus Augustulus?',
    options: ['395 CE', '410 CE', '476 CE', '527 CE'],
    answerIndex: 2,
    quip: 'Ironic name for the last guy to hold the seat.',
  },
  {
    id: 'hi10',
    category: 'History',
    difficulty: 'medium',
    prompt: 'Which ancient stone tablet enabled scholars to finally decode Egyptian hieroglyphs?',
    options: ['Stele of Hammurabi', 'Rosetta Stone', 'Behistun Inscription', 'Palermo Stone'],
    answerIndex: 1,
    quip: 'One decree, three scripts, endless breakthroughs.',
  },
  {
    id: 'hi11',
    category: 'History',
    difficulty: 'medium',
    prompt: 'Who served as the first female prime minister of the United Kingdom?',
    options: ['Theresa May', 'Margaret Thatcher', 'Clementine Churchill', 'Liz Truss'],
    answerIndex: 1,
    quip: 'Took office in 1979 and earned the nickname Iron Lady.',
  },
  {
    id: 'hi12',
    category: 'History',
    difficulty: 'medium',
    prompt: 'Which English charter signed in 1215 limited the power of King John?',
    options: ['Domesday Book', 'Magna Carta', 'Bill of Rights', 'Treaty of Troyes'],
    answerIndex: 1,
    quip: 'Sealed in a meadow at Runnymede.',
  },
  {
    id: 'hi13',
    category: 'History',
    difficulty: 'medium',
    prompt: 'Which deadly pandemic swept across Europe in the mid-1300s?',
    options: ['Spanish Flu', 'Black Death', 'Justinian Plague', 'Antonine Plague'],
    answerIndex: 1,
    quip: 'Forever altered medieval wages, art, and society.',
  },
  {
    id: 'hi14',
    category: 'History',
    difficulty: 'medium',
    prompt: 'Which volcanic eruption buried the Roman cities of Pompeii and Herculaneum in 79 CE?',
    options: ['Mount Etna', 'Stromboli', 'Mount Vesuvius', 'Santorini'],
    answerIndex: 2,
    quip: 'Ash froze everyday street graffiti and loaves of bread in place.',
  },
  {
    id: 'hi15',
    category: 'History',
    difficulty: 'medium',
    prompt: 'Who led the famous 1930 Salt March protesting British colonial salt taxes in India?',
    options: ['Jawaharlal Nehru', 'Mahatma Gandhi', 'Subhas Chandra Bose', 'Sardar Patel'],
    answerIndex: 1,
    quip: '240 miles to the sea to pick up a handful of salt.',
  },
  {
    id: 'hi16',
    category: 'History',
    difficulty: 'medium',
    prompt: 'Which Viking explorer is widely credited with reaching North America around the year 1000?',
    options: ['Erik the Red', 'Leif Erikson', 'Harald Hardrada', 'Ragnar Lothbrok'],
    answerIndex: 1,
    quip: 'Beat Columbus by roughly half a millennium.',
  },
  {
    id: 'hi17',
    category: 'History',
    difficulty: 'spicy',
    prompt: 'Which ancient Mesopotamian city was home to the famous Code of Hammurabi?',
    options: ['Nineveh', 'Babylon', 'Ur', 'Persepolis'],
    answerIndex: 1,
    quip: 'One of the earliest written law codes etched in black diorite.',
  },
  {
    id: 'hi18',
    category: 'History',
    difficulty: 'spicy',
    prompt: 'Which battle in 1415 saw English longbowmen defeat a larger French army during the Hundred Years’ War?',
    options: ['Crécy', 'Poitiers', 'Agincourt', 'Bannockburn'],
    answerIndex: 2,
    quip: 'Muddy fields and yew bows rewrote medieval tactics.',
  },
  {
    id: 'hi19',
    category: 'History',
    difficulty: 'spicy',
    prompt: 'What was the name of the 1494 treaty dividing newly explored lands outside Europe between Spain and Portugal?',
    options: ['Treaty of Westphalia', 'Treaty of Tordesillas', 'Treaty of Utrecht', 'Treaty of Ghent'],
    answerIndex: 1,
    quip: 'Literally drew a meridian line across the Atlantic.',
  },
  {
    id: 'hi20',
    category: 'History',
    difficulty: 'spicy',
    prompt: 'Which dynasty built the Terracotta Army guarding the tomb of China’s first emperor?',
    options: ['Han dynasty', 'Qin dynasty', 'Tang dynasty', 'Ming dynasty'],
    answerIndex: 1,
    quip: 'Over 8,000 clay soldiers, each sculpted with a distinct face.',
  },
  {
    id: 'hi21',
    category: 'History',
    difficulty: 'spicy',
    prompt: 'Who was the 14th-century ruler of the Mali Empire famed for his staggering gold wealth during his pilgrimage to Mecca?',
    options: ['Sundiata Keita', 'Mansa Musa', 'Askia Muhammad', 'Shaka Zulu'],
    answerIndex: 1,
    quip: 'Handed out so much gold in Cairo it depressed prices for years.',
  },
  {
    id: 'hi22',
    category: 'History',
    difficulty: 'spicy',
    prompt: 'Which 1648 series of treaties ended the Thirty Years’ War in Europe?',
    options: ['Congress of Vienna', 'Peace of Westphalia', 'Treaty of Versailles', 'Edict of Nantes'],
    answerIndex: 1,
    quip: 'Laid the blueprint for the modern sovereign nation-state.',
  },
  {
    id: 'hi23',
    category: 'History',
    difficulty: 'spicy',
    prompt: 'Which Byzantine cathedral in Istanbul was completed under Emperor Justinian in 537 CE?',
    options: ['Basilica of San Marco', 'Hagia Sophia', 'Pantheon', 'Sagrada Família'],
    answerIndex: 1,
    quip: 'Its floating dome held the world’s largest-span record for centuries.',
  },
  {
    id: 'hi24',
    category: 'History',
    difficulty: 'spicy',
    prompt: 'Which 1868 political revolution restored imperial rule to Japan and sparked rapid modernization?',
    options: ['Taika Reform', 'Meiji Restoration', 'Shogunate Pact', 'Edo Edict'],
    answerIndex: 1,
    quip: 'Fastest jump from feudal castles to railroads in world history.',
  },
];

// ---------------------------------------------------------------------------
// Lookup & Deterministic Helpers
// ---------------------------------------------------------------------------

export const QUIZ_QUESTION_MAP: Record<string, QuizQuestion> = Object.fromEntries(
  QUIZ_DECK.map((q) => [q.id, q]),
);

export function quizQuestionById(id: string): QuizQuestion | null {
  return QUIZ_QUESTION_MAP[id] ?? null;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function cleanQuizSetup(raw: unknown): QuizSetup {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const categoryRaw = typeof obj.category === 'string' ? obj.category : 'All mixed';
  const category: QuizCategory = (QUIZ_CATEGORIES as readonly string[]).includes(categoryRaw)
    ? (categoryRaw as QuizCategory)
    : 'All mixed';

  const countRaw = Number(obj.count);
  const count: QuizCount = countRaw === 7 || countRaw === 15 ? countRaw : 10;

  const timerRaw = Number(obj.secondsPerQ);
  const secondsPerQ: QuizTimerSeconds = timerRaw === 12 || timerRaw === 20 ? timerRaw : 15;

  const maxRaw = Number(obj.maxPlayers);
  const maxPlayers = Number.isFinite(maxRaw)
    ? Math.max(QUIZ_MIN_PARTY, Math.min(QUIZ_MAX_PLAYERS, Math.round(maxRaw)))
    : QUIZ_MAX_PLAYERS;

  const isPublic = obj.isPublic === undefined ? true : Boolean(obj.isPublic);
  const passcode =
    typeof obj.passcode === 'string' && obj.passcode.trim().length > 0
      ? obj.passcode.trim().slice(0, 12)
      : undefined;

  return {
    category,
    count,
    secondsPerQ,
    maxPlayers,
    isPublic,
    ...(passcode ? { passcode } : {}),
  };
}

/**
 * Deterministic deck builder that ramps smoothly from easy -> medium -> spicy.
 * Returns question IDs.
 */
export function buildQuizDeck(seed: number, setup: Pick<QuizSetup, 'category' | 'count'>): string[] {
  const rng = mulberry32(seed);
  const pool =
    setup.category === 'All mixed'
      ? QUIZ_DECK
      : QUIZ_DECK.filter((q) => q.category === setup.category);

  const easy = seededShuffle(
    pool.filter((q) => q.difficulty === 'easy'),
    rng,
  );
  const medium = seededShuffle(
    pool.filter((q) => q.difficulty === 'medium'),
    rng,
  );
  const spicy = seededShuffle(
    pool.filter((q) => q.difficulty === 'spicy'),
    rng,
  );

  const n = Math.min(setup.count, pool.length);
  const easyTarget = Math.max(1, Math.floor(n * 0.35));
  const spicyTarget = Math.max(1, Math.floor(n * 0.3));
  const medTarget = Math.max(0, n - easyTarget - spicyTarget);

  const pickedEasy = easy.slice(0, easyTarget);
  const pickedMed = medium.slice(0, medTarget);
  const pickedSpicy = spicy.slice(0, spicyTarget);

  const chosen = [...pickedEasy, ...pickedMed, ...pickedSpicy];
  if (chosen.length < n) {
    const used = new Set(chosen.map((q) => q.id));
    const leftovers = seededShuffle(
      pool.filter((q) => !used.has(q.id)),
      rng,
    );
    chosen.push(...leftovers.slice(0, n - chosen.length));
  }

  return chosen.slice(0, n).map((q) => q.id);
}

/**
 * Returns 2 distinct WRONG option indices to redact with 50/50 Ink Blot.
 * Guaranteed never to include q.answerIndex.
 */
export function fiftyFiftyEliminations(q: QuizQuestion, seed: number): [number, number] {
  const wrongs = [0, 1, 2, 3].filter((i) => i !== q.answerIndex);
  const shuffled = seededShuffle(wrongs, mulberry32(seed ^ (q.answerIndex * 2654435761)));
  return [shuffled[0], shuffled[1]].sort((a, b) => a - b) as [number, number];
}

/**
 * Score a single Pop Press answer:
 * - Wrong / timeout: doubled ? -150 : 0
 * - Correct: round((100 + speedBonus(0..150) + min(streakBefore, 4)*25) * (doubled ? 2 : 1))
 */
export function quizQuestionPoints(
  correct: boolean,
  elapsedMs: number,
  secondsPerQ: number,
  streakBefore: number,
  doubled: boolean,
): number {
  if (!correct) {
    return doubled ? -150 : 0;
  }
  const budgetMs = Math.max(1000, secondsPerQ * 1000);
  const clamped = Math.max(0, Math.min(budgetMs, elapsedMs));
  const speedRatio = 1 - clamped / budgetMs;
  const speedBonus = Math.round(speedRatio * 150);
  const streakBonus = Math.min(Math.max(0, streakBefore), 4) * 25;
  const base = 100 + speedBonus + streakBonus;
  return Math.round(base * (doubled ? 2 : 1));
}

/** Deterministic FNV-1a 32-bit string hash shared across client and server. */
export function quizSeedHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministic bot run for solo-vs-bot Pop Press duels.
 */
export function botQuizRun(
  deckIds: string[],
  seed: number,
  secondsPerQ: number,
  level: BotLevel = 'steady',
): QuizRunRecord {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const profile =
    level === 'easy'
      ? { acc: { easy: 0.68, medium: 0.48, spicy: 0.32 }, speedShift: 0.12, doubleChance: 0.35 }
      : level === 'sharp'
        ? { acc: { easy: 0.94, medium: 0.84, spicy: 0.72 }, speedShift: -0.08, doubleChance: 0.75 }
        : { acc: { easy: 0.84, medium: 0.68, spicy: 0.5 }, speedShift: 0, doubleChance: 0.55 };

  const answers: QuizAnswerLog[] = [];
  let score = 0;
  let correctCount = 0;
  let elapsedTotal = 0;
  let streak = 0;
  let fiftyUsed = false;

  for (let i = 0; i < deckIds.length; i++) {
    const q = quizQuestionById(deckIds[i]);
    if (!q) continue;
    const isFinal = i === deckIds.length - 1;
    const accuracy = profile.acc[q.difficulty];
    const usedFifty = !fiftyUsed && q.difficulty === 'spicy' && rng() < 0.65;
    if (usedFifty) fiftyUsed = true;
    const effAccuracy = usedFifty ? Math.min(0.96, accuracy + 0.2) : accuracy;
    const doubled = isFinal && rng() < profile.doubleChance;

    const correct = rng() < effAccuracy;
    let choiceIndex: number;
    if (correct) {
      choiceIndex = q.answerIndex;
    } else {
      const wrongs = [0, 1, 2, 3].filter((idx) => idx !== q.answerIndex);
      choiceIndex = wrongs[Math.floor(rng() * wrongs.length)];
    }

    const baseFrac = (q.difficulty === 'easy' ? 0.22 : q.difficulty === 'medium' ? 0.36 : 0.5) + profile.speedShift;
    const elapsedMs = Math.round(
      Math.max(900, Math.min(secondsPerQ * 1000 - 400, (baseFrac + rng() * 0.32) * secondsPerQ * 1000)),
    );
    const points = quizQuestionPoints(correct, elapsedMs, secondsPerQ, streak, doubled);
    streak = correct ? streak + 1 : 0;
    if (correct) correctCount += 1;
    score += points;
    elapsedTotal += elapsedMs;

    answers.push({
      questionId: q.id,
      choiceIndex,
      correct,
      elapsedMs,
      doubled,
      usedFiftyFifty: usedFifty,
      points,
      streakAfter: streak,
    });
  }

  return {
    answers,
    score,
    correctCount,
    elapsedMs: elapsedTotal,
    fiftyFiftyUsed: fiftyUsed,
    finishedAt: Date.now(),
  };
}

export function newQuizPartyState(
  hostUid: string,
  setup: QuizSetup,
  passcodeHash: string | null = null,
): QuizPartyState {
  const clean = cleanQuizSetup(setup);
  const { passcode: _passcode, ...persistedSetup } = clean;
  void _passcode;
  return {
    phase: 'lobby',
    round: 1,
    setup: persistedSetup,
    deck: [],
    questionIndex: 0,
    questionEndsAt: 0,
    revealEndsAt: 0,
    answers: {},
    fiftyBlots: {},
    players: {
      [hostUid]: {
        score: 0,
        streak: 0,
        bestStreak: 0,
        correctCount: 0,
        fiftyFiftyUsed: false,
        totalElapsedMs: 0,
      },
    },
    isPublic: persistedSetup.isPublic !== false,
    passcodeHash,
    startedAt: null,
    finishedAt: null,
  };
}
