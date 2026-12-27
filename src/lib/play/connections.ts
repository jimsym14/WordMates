// Headlines — 4×4 Newsroom Connections (pure TS, safe on server & client).
// 40 handcrafted, clever puzzles (160 groups, 640 crisp uppercase tiles).

import type { BotLevel } from './modes';

export const CONNECTIONS_MAX_MISTAKES = 4;
export const CONNECTIONS_HINT_PENALTY = 150;

export const CONNECTIONS_RULES: string[] = [
  'Sort 16 tiles into 4 hidden groups of 4. Every puzzle has exactly one clean solution.',
  'Watch out for red herrings — some words seem to fit more than one headline!',
  'Guessing 3 out of 4 right flashes “One away…” without giving the fourth away.',
  'You get 4 mistakes total. Need a nudge? Hint highlights 2 tiles from the easiest unsolved group (−150 pts).',
  'Groups rank from Tier 0 (Sun) → Tier 1 (Kelly) → Tier 2 (Cobalt) → Tier 3 (Pink / Spicy Wordplay).',
];

export type ConnectionsTier = 0 | 1 | 2 | 3;

export interface ConnectionsGroup {
  tier: ConnectionsTier;
  title: string;
  words: [string, string, string, string];
}

export interface ConnectionsPuzzle {
  id: string;
  title: string;
  groups: [ConnectionsGroup, ConnectionsGroup, ConnectionsGroup, ConnectionsGroup];
}

export interface ConnectionsGuessLog {
  words: [string, string, string, string];
  solvedTier: ConnectionsTier | null;
  oneAway: boolean;
  at: number;
}

export interface ConnectionsRunRecord {
  solvedTiers: ConnectionsTier[];
  mistakes: number;
  guesses: ConnectionsGuessLog[];
  hintGroupTier: ConnectionsTier | null;
  hintWords: [string, string] | null;
  score: number;
  elapsedMs: number;
  won: boolean;
  finishedAt: number | null;
}

export interface ConnectionsClientState {
  puzzleId: string;
  puzzleTitle: string;
  tiles: string[];
  /** Anti-cheat: only solved groups during live play; all 4 once finished. */
  solvedGroups: ConnectionsGroup[];
  myRun: ConnectionsRunRecord | null;
  myStartedAt: number | null;
  rivalId: string | null;
  rivalProgress: {
    solved: number;
    mistakes: number;
    score: number;
    done: boolean;
  } | null;
  rivalRun: ConnectionsRunRecord | null;
  botRun: { score: number; solvedCount: number; mistakes: number; won: boolean } | null;
}

export const CONNECTIONS_PUZZLES: ConnectionsPuzzle[] = [
  {
    id: 'hl01',
    title: 'Morning Edition',
    groups: [
      { tier: 0, title: 'Coffee orders', words: ['LATTE', 'MOCHA', 'ESPRESSO', 'CORTADO'] },
      { tier: 1, title: 'Newspaper sections', words: ['METRO', 'OPINION', 'SPORTS', 'STYLE'] },
      { tier: 2, title: 'Ways to fold paper', words: ['PLEAT', 'CREASE', 'CRANE', 'ACCORDION'] },
      { tier: 3, title: 'Words after “HOT”', words: ['SPOT', 'SHOT', 'DOG', 'PRESS'] },
    ],
  },
  {
    id: 'hl02',
    title: 'Screen Time',
    groups: [
      { tier: 0, title: 'Streaming genres', words: ['SITCOM', 'THRILLER', 'WESTERN', 'NOIR'] },
      { tier: 1, title: 'Video game genres', words: ['SANDBOX', 'STEALTH', 'PUZZLE', 'RACER'] },
      { tier: 2, title: 'Keyboard action keys', words: ['SHIFT', 'ENTER', 'TAB', 'ESCAPE'] },
      { tier: 3, title: '“___ BAR”', words: ['SPACE', 'SNACK', 'SCROLL', 'SEARCH'] },
    ],
  },
  {
    id: 'hl03',
    title: 'Sound Check',
    groups: [
      { tier: 0, title: 'String instruments', words: ['CELLO', 'BANJO', 'HARP', 'VIOLA'] },
      { tier: 1, title: 'Audio mix controls', words: ['GAIN', 'BASS', 'TREBLE', 'REVERB'] },
      { tier: 2, title: 'Music chart terms', words: ['SINGLE', 'ALBUM', 'DEBUT', 'ENCORE'] },
      { tier: 3, title: 'Homophones of letters', words: ['BEE', 'QUEUE', 'TEA', 'JAY'] },
    ],
  },
  {
    id: 'hl04',
    title: 'Kitchen Sink',
    groups: [
      { tier: 0, title: 'Citrus fruits', words: ['LEMON', 'LIME', 'YUZU', 'POMELO'] },
      { tier: 1, title: 'Cooking verbs', words: ['SEAR', 'POACH', 'WHISK', 'BRAISE'] },
      { tier: 2, title: 'Things in a toolbox', words: ['LEVEL', 'CLAMP', 'AUGER', 'MALLET'] },
      { tier: 3, title: '“SOFT ___”', words: ['SERVE', 'SHELL', 'LAUNCH', 'SKILL'] },
    ],
  },
  {
    id: 'hl05',
    title: 'Night Flight',
    groups: [
      { tier: 0, title: 'Airport signs', words: ['GATE', 'CUSTOMS', 'LOUNGE', 'BAGGAGE'] },
      { tier: 1, title: 'Parts of a ship', words: ['STERN', 'HULL', 'MAST', 'KEEL'] },
      { tier: 2, title: 'Astronomy terms', words: ['ORBIT', 'COMET', 'NEBULA', 'ECLIPSE'] },
      { tier: 3, title: 'Starts of planet names', words: ['VEN', 'MER', 'JUP', 'SAT'] },
    ],
  },
  {
    id: 'hl06',
    title: 'City Beat',
    groups: [
      { tier: 0, title: 'Transit modes', words: ['SUBWAY', 'TRAM', 'FERRY', 'SHUTTLE'] },
      { tier: 1, title: 'Crosswalk features', words: ['CURB', 'RAMP', 'SIGNAL', 'STRIPE'] },
      { tier: 2, title: 'Shades of blue', words: ['COBALT', 'INDIGO', 'TEAL', 'NAVY'] },
      { tier: 3, title: '“DOUBLE ___”', words: ['TAKE', 'DOWN', 'DUTCH', 'CHECK'] },
    ],
  },
  {
    id: 'hl07',
    title: 'Ink & Lead',
    groups: [
      { tier: 0, title: 'Typeface weights', words: ['LIGHT', 'MEDIUM', 'BOLD', 'BLACK'] },
      { tier: 1, title: 'Stationery items', words: ['ERASER', 'STAPLE', 'BINDER', 'FOLDER'] },
      { tier: 2, title: 'Classic board games', words: ['CHESS', 'RISK', 'CLUE', 'SORRY'] },
      { tier: 3, title: 'Silent first letter', words: ['KNEE', 'WREN', 'GNAT', 'PSALM'] },
    ],
  },
  {
    id: 'hl08',
    title: 'Weekend Market',
    groups: [
      { tier: 0, title: 'Artisan cheeses', words: ['BRIE', 'GOUDA', 'FETA', 'COMTE'] },
      { tier: 1, title: 'Cut flowers', words: ['PEONY', 'TULIP', 'DAHLIA', 'ZINNIA'] },
      { tier: 2, title: 'Canvas bag fabrics', words: ['LINEN', 'DENIM', 'TWILL', 'HEMP'] },
      { tier: 3, title: '“FRESH ___”', words: ['AIR', 'START', 'WATER', 'PICK'] },
    ],
  },
  {
    id: 'hl09',
    title: 'Court Report',
    groups: [
      { tier: 0, title: 'Tennis terms', words: ['VOLLEY', 'DEUCE', 'SERVE', 'FAULT'] },
      { tier: 1, title: 'Trial roles', words: ['JUDGE', 'JUROR', 'BAILIFF', 'CLERK'] },
      { tier: 2, title: 'Poker hand ranks', words: ['FLUSH', 'PAIR', 'FULL', 'ROYAL'] },
      { tier: 3, title: '“___ CARD”', words: ['WILD', 'CREDIT', 'YELLOW', 'TRUMP'] },
    ],
  },
  {
    id: 'hl10',
    title: 'Late Breaking',
    groups: [
      { tier: 0, title: 'Storm types', words: ['SQUALL', 'CYCLONE', 'BLIZZARD', 'MONSOON'] },
      { tier: 1, title: 'Time units', words: ['EPOCH', 'DECADE', 'MINUTE', 'FORTNIGHT'] },
      { tier: 2, title: 'Web status verbs', words: ['CACHE', 'FETCH', 'PARSE', 'DEPLOY'] },
      { tier: 3, title: 'Hidden animals inside', words: ['SCATHE', 'CROWNS', 'BANTER', 'BEARD'] },
    ],
  },
  {
    id: 'hl11',
    title: 'Pop Desk',
    groups: [
      { tier: 0, title: 'Pasta shapes', words: ['PENNE', 'ORZO', 'RIGATONI', 'FUSILLI'] },
      { tier: 1, title: 'Film crew jobs', words: ['GAFFER', 'GRIP', 'EDITOR', 'SCOUT'] },
      { tier: 2, title: 'Shoe styles', words: ['LOAFER', 'MULE', 'BROGUE', 'DERBY'] },
      { tier: 3, title: '“RED ___”', words: ['TAPE', 'HERRING', 'FLAG', 'CARPET'] },
    ],
  },
  {
    id: 'hl12',
    title: 'Science Desk',
    groups: [
      { tier: 0, title: 'Lab glassware', words: ['BEAKER', 'FLASK', 'PIPETTE', 'VIAL'] },
      { tier: 1, title: 'Noble gases', words: ['NEON', 'ARGON', 'XENON', 'HELIUM'] },
      { tier: 2, title: 'Cloud shapes', words: ['CIRRUS', 'NIMBUS', 'STRATUS', 'CUMULUS'] },
      { tier: 3, title: 'Contain a body part', words: ['EARNEST', 'HIPPO', 'ELBOWS', 'CHINO'] },
    ],
  },
  {
    id: 'hl13',
    title: 'Arcade Weekly',
    groups: [
      { tier: 0, title: 'Arcade controls', words: ['JOYSTICK', 'TRACKBALL', 'PADDLE', 'SPINNER'] },
      { tier: 1, title: 'Chess pieces', words: ['BISHOP', 'KNIGHT', 'ROOK', 'PAWN'] },
      { tier: 2, title: 'Words for money', words: ['DOUGH', 'BREAD', 'CHEDDAR', 'MOOLA'] },
      { tier: 3, title: '“HIGH ___”', words: ['FIVE', 'SCORE', 'LIGHT', 'NOON'] },
    ],
  },
  {
    id: 'hl14',
    title: 'Travelogue',
    groups: [
      { tier: 0, title: 'European capitals', words: ['OSLO', 'PRAGUE', 'LISBON', 'BERN'] },
      { tier: 1, title: 'Camping gear', words: ['TARP', 'LANTERN', 'THERMOS', 'STOVE'] },
      { tier: 2, title: 'Map features', words: ['LEGEND', 'COMPASS', 'SCALE', 'GRID'] },
      { tier: 3, title: 'Anagrams of “TEAM”', words: ['MEAT', 'MATE', 'TAME', 'META'] },
    ],
  },
  {
    id: 'hl15',
    title: 'Sports Extra',
    groups: [
      { tier: 0, title: 'Basketball moves', words: ['DUNK', 'LAYUP', 'PIVOT', 'SCREEN'] },
      { tier: 1, title: 'Soccer positions', words: ['KEEPER', 'WINGER', 'STRIKER', 'SWEEPER'] },
      { tier: 2, title: 'Golf clubs', words: ['IRON', 'WEDGE', 'PUTTER', 'DRIVER'] },
      { tier: 3, title: '“___ BALL”', words: ['BASE', 'SNOW', 'CURVE', 'FIRE'] },
    ],
  },
  {
    id: 'hl16',
    title: 'Book Club',
    groups: [
      { tier: 0, title: 'Parts of a book', words: ['SPINE', 'JACKET', 'INDEX', 'PREFACE'] },
      { tier: 1, title: 'Poetry forms', words: ['HAIKU', 'SONNET', 'ODE', 'BALLAD'] },
      { tier: 2, title: 'Sentence terms', words: ['PASSIVE', 'ACTIVE', 'VERB', 'CLAUSE'] },
      { tier: 3, title: 'Palindromes', words: ['LEVEL', 'RADAR', 'CIVIC', 'KAYAK'] },
    ],
  },
  {
    id: 'hl17',
    title: 'Backstage Pass',
    groups: [
      { tier: 0, title: 'Stage lighting', words: ['SPOT', 'STROBE', 'WASH', 'GOBO'] },
      { tier: 1, title: 'Dance styles', words: ['SALSA', 'WALTZ', 'TANGO', 'POLKA'] },
      { tier: 2, title: 'Things that bounce', words: ['CHECK', 'EMAIL', 'SPRING', 'RUBBER'] },
      { tier: 3, title: '“OPEN ___”', words: ['MIC', 'HOUSE', 'SOURCE', 'BOOK'] },
    ],
  },
  {
    id: 'hl18',
    title: 'Design Brief',
    groups: [
      { tier: 0, title: 'Color models', words: ['CMYK', 'RGBA', 'HSLA', 'OKLCH'] },
      { tier: 1, title: 'UI widgets', words: ['TOGGLE', 'SLIDER', 'BADGE', 'MODAL'] },
      { tier: 2, title: 'Print paper sizes', words: ['FOLIO', 'LEGAL', 'TABLOID', 'LETTER'] },
      { tier: 3, title: '“DROP ___”', words: ['CAP', 'SHADOW', 'ZONE', 'DEAD'] },
    ],
  },
  {
    id: 'hl19',
    title: 'Snack Bar',
    groups: [
      { tier: 0, title: 'Sandwich breads', words: ['PITA', 'RYE', 'BRIOCHE', 'BAGEL'] },
      { tier: 1, title: 'Pizza toppings', words: ['BASIL', 'OLIVE', 'PEPPER', 'ONION'] },
      { tier: 2, title: 'Ice cream styles', words: ['GELATO', 'SORBET', 'CUSTARD', 'MOCHI'] },
      { tier: 3, title: 'Slang for “GREAT”', words: ['FIRE', 'SICK', 'MINT', 'PEACHY'] },
    ],
  },
  {
    id: 'hl20',
    title: 'Weather Wire',
    groups: [
      { tier: 0, title: 'Light precipitation', words: ['MIST', 'DRIZZLE', 'SLEET', 'FLURRY'] },
      { tier: 1, title: 'Forest trees', words: ['BIRCH', 'CEDAR', 'MAPLE', 'SPRUCE'] },
      { tier: 2, title: 'Ocean zones', words: ['SHOAL', 'REEF', 'TRENCH', 'ATOLL'] },
      { tier: 3, title: '“COLD ___”', words: ['SNAP', 'CASE', 'BREW', 'SHOULDER'] },
    ],
  },
  {
    id: 'hl21',
    title: 'Byte Size',
    groups: [
      { tier: 0, title: 'File formats', words: ['WEBP', 'FLAC', 'JSON', 'SVG'] },
      { tier: 1, title: 'Database verbs', words: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] },
      { tier: 2, title: 'Browser chrome', words: ['OMNIBOX', 'BOOKMARK', 'HISTORY', 'COOKIE'] },
      { tier: 3, title: '“CLOUD ___”', words: ['NINE', 'BURST', 'COVER', 'SEED'] },
    ],
  },
  {
    id: 'hl22',
    title: 'Wild Kingdom',
    groups: [
      { tier: 0, title: 'Big cats', words: ['PUMA', 'JAGUAR', 'LYNX', 'OCELOT'] },
      { tier: 1, title: 'Birds of prey', words: ['FALCON', 'OSPREY', 'HARRIER', 'CONDOR'] },
      { tier: 2, title: 'Group animal names', words: ['PRIDE', 'MURDER', 'POD', 'FLOCK'] },
      { tier: 3, title: 'Starts with a pronoun', words: ['HELMET', 'USUAL', 'WEIGH', 'ITEM'] },
    ],
  },
  {
    id: 'hl23',
    title: 'Golden Hour',
    groups: [
      { tier: 0, title: 'Camera parts', words: ['LENS', 'SHUTTER', 'SENSOR', 'PRISM'] },
      { tier: 1, title: 'Photo edits', words: ['CROP', 'VIGNETTE', 'CONTRAST', 'EXPOSURE'] },
      { tier: 2, title: 'Precious gems', words: ['RUBY', 'OPAL', 'GARNET', 'JADE'] },
      { tier: 3, title: '“FLASH ___”', words: ['BACK', 'DRIVE', 'FLOOD', 'MOB'] },
    ],
  },
  {
    id: 'hl24',
    title: 'Sunday Puzzle',
    groups: [
      { tier: 0, title: 'Word game types', words: ['ANAGRAM', 'REBUS', 'ACROSTIC', 'CRYPTIC'] },
      { tier: 1, title: 'Tableware', words: ['SAUCER', 'GOBLET', 'LADLE', 'PITCHER'] },
      { tier: 2, title: 'Chess outcomes', words: ['MATE', 'DRAW', 'FORK', 'PIN'] },
      { tier: 3, title: '“___ BREAK”', words: ['DAY', 'OUT', 'FAST', 'NEWS'] },
    ],
  },
  {
    id: 'hl25',
    title: 'Craft Corner',
    groups: [
      { tier: 0, title: 'Sewing notions', words: ['BOBBIN', 'THIMBLE', 'SEAM', 'BUTTON'] },
      { tier: 1, title: 'Paint types', words: ['GOUACHE', 'ACRYLIC', 'TEMPERA', 'OIL'] },
      { tier: 2, title: 'Pottery steps', words: ['THROW', 'GLAZE', 'KILN', 'SLIP'] },
      { tier: 3, title: '“CROSS ___”', words: ['WORD', 'WALK', 'FIRE', 'ROAD'] },
    ],
  },
  {
    id: 'hl26',
    title: 'Pop Charts',
    groups: [
      { tier: 0, title: 'Song sections', words: ['INTRO', 'VERSE', 'CHORUS', 'BRIDGE'] },
      { tier: 1, title: 'Vinyl parts', words: ['GROOVE', 'SPINDLE', 'STYLUS', 'SLEEVE'] },
      { tier: 2, title: 'Types of tempo', words: ['PRESTO', 'ADAGIO', 'LARGO', 'ALLEGRO'] },
      { tier: 3, title: '“BACK ___”', words: ['BEAT', 'STAGE', 'FLIP', 'PACK'] },
    ],
  },
  {
    id: 'hl27',
    title: 'Harbor Fog',
    groups: [
      { tier: 0, title: 'Nautical knots', words: ['CLOVE', 'BOWLINE', 'REEF', 'HITCH'] },
      { tier: 1, title: 'Seafood staples', words: ['MUSSEL', 'SCALLOP', 'SHRIMP', 'SQUID'] },
      { tier: 2, title: 'Weather instruments', words: ['VANE', 'GAUGE', 'DIAL', 'ROTOR'] },
      { tier: 3, title: 'Homophones of numbers', words: ['ATE', 'FORE', 'WON', 'TOO'] },
    ],
  },
  {
    id: 'hl28',
    title: 'Campus Life',
    groups: [
      { tier: 0, title: 'Academic terms', words: ['MAJOR', 'MINOR', 'THESIS', 'SEMINAR'] },
      { tier: 1, title: 'Lab subjects', words: ['OPTICS', 'BOTANY', 'ETHICS', 'LOGIC'] },
      { tier: 2, title: 'Dorm staples', words: ['FUTON', 'MUG', 'LAMP', 'POSTER'] },
      { tier: 3, title: '“STUDY ___”', words: ['HALL', 'GUIDE', 'GROUP', 'BREAK'] },
    ],
  },
  {
    id: 'hl29',
    title: 'Green Thumb',
    groups: [
      { tier: 0, title: 'Culinary herbs', words: ['THYME', 'SAGE', 'DILL', 'CHIVE'] },
      { tier: 1, title: 'Garden tools', words: ['TROWEL', 'RAKE', 'SHEARS', 'HOE'] },
      { tier: 2, title: 'Soil amendments', words: ['MULCH', 'PEAT', 'LOAM', 'SILT'] },
      { tier: 3, title: '“TIME ___”', words: ['OUT', 'LINE', 'ZONE', 'CAPSULE'] },
    ],
  },
  {
    id: 'hl30',
    title: 'Arcade Tokens',
    groups: [
      { tier: 0, title: 'Board currencies', words: ['BELLS', 'RUPEES', 'GOLD', 'CREDITS'] },
      { tier: 1, title: 'Card game verbs', words: ['DEAL', 'FOLD', 'DRAW', 'SHUFFLE'] },
      { tier: 2, title: 'Dice slang', words: ['PIPS', 'SNAKE', 'BOXCAR', 'SEVEN'] },
      { tier: 3, title: '“POWER ___”', words: ['UP', 'NAP', 'PLAY', 'PLANT'] },
    ],
  },
  {
    id: 'hl31',
    title: 'Midnight Diner',
    groups: [
      { tier: 0, title: 'Egg styles', words: ['FRIED', 'POACHED', 'SHIRRED', 'SCRAMBLE'] },
      { tier: 1, title: 'Diner pies', words: ['PECAN', 'CHERRY', 'APPLE', 'KEYLIME'] },
      { tier: 2, title: 'Neon sign words', words: ['OPEN', 'CAFE', 'VACANCY', 'LIVE'] },
      { tier: 3, title: '“BLUE ___”', words: ['MOON', 'PRINT', 'JAY', 'PLATE'] },
    ],
  },
  {
    id: 'hl32',
    title: 'Space Race',
    groups: [
      { tier: 0, title: 'Solar bodies', words: ['PLUTO', 'CERES', 'TITAN', 'EUROPA'] },
      { tier: 1, title: 'Rocket parts', words: ['STAGE', 'NOZZLE', 'FAIRING', 'BOOSTER'] },
      { tier: 2, title: 'Orbital maneuvers', words: ['BURN', 'DOCK', 'DECAY', 'SLING'] },
      { tier: 3, title: '“STAR ___”', words: ['FISH', 'DUST', 'GAZER', 'LIGHT'] },
    ],
  },
  {
    id: 'hl33',
    title: 'Fashion Desk',
    groups: [
      { tier: 0, title: 'Collar styles', words: ['CREW', 'MOCK', 'SHAWL', 'PETER'] },
      { tier: 1, title: 'Fabric patterns', words: ['PLAID', 'STRIPE', 'CHECK', 'PAISLEY'] },
      { tier: 2, title: 'Fasteners', words: ['ZIPPER', 'CLASP', 'SNAP', 'VELCRO'] },
      { tier: 3, title: '“FAST ___”', words: ['LANE', 'FOOD', 'TRACK', 'BALL'] },
    ],
  },
  {
    id: 'hl34',
    title: 'Mountain Pass',
    groups: [
      { tier: 0, title: 'Trail markers', words: ['CAIRN', 'BLAZE', 'POST', 'SIGN'] },
      { tier: 1, title: 'Alpine wildlife', words: ['MARMOT', 'PIKA', 'IBEX', 'BIGHORN'] },
      { tier: 2, title: 'Winter sports', words: ['LUGE', 'CURLING', 'SLALOM', 'BIATHLON'] },
      { tier: 3, title: '“SNOW ___”', words: ['FLAKE', 'GLOBE', 'DRIFT', 'DROP'] },
    ],
  },
  {
    id: 'hl35',
    title: 'Home Studio',
    groups: [
      { tier: 0, title: 'Podcast gear', words: ['BOOM', 'POP', 'MIXER', 'CANS'] },
      { tier: 1, title: 'Acoustic terms', words: ['ECHO', 'DAMPEN', 'PITCH', 'DECIBEL'] },
      { tier: 2, title: 'Desk organizers', words: ['TRAY', 'CADDY', 'RISER', 'STAND'] },
      { tier: 3, title: '“SOUND ___”', words: ['WAVE', 'BITE', 'PROOF', 'TRACK'] },
    ],
  },
  {
    id: 'hl36',
    title: 'Road Trip',
    groups: [
      { tier: 0, title: 'Highway stops', words: ['MOTEL', 'PLAZA', 'LOOKOUT', 'DEPOT'] },
      { tier: 1, title: 'Car gauges', words: ['TACH', 'ODOMETER', 'SPEEDO', 'FUEL'] },
      { tier: 2, title: 'Snack aisle hits', words: ['JERKY', 'CHIPS', 'PRETZEL', 'GUMMIES'] },
      { tier: 3, title: '“SIDE ___”', words: ['KICK', 'STEP', 'CAR', 'WALK'] },
    ],
  },
  {
    id: 'hl37',
    title: 'Math Club',
    groups: [
      { tier: 0, title: '2D shapes', words: ['RHOMBUS', 'KITE', 'SECTOR', 'OVAL'] },
      { tier: 1, title: 'Graph parts', words: ['AXIS', 'NODE', 'EDGE', 'SLOPE'] },
      { tier: 2, title: 'Card suits', words: ['HEART', 'SPADE', 'CLUB', 'DIAMOND'] },
      { tier: 3, title: '“PRIME ___”', words: ['TIME', 'RATE', 'CUT', 'MOVER'] },
    ],
  },
  {
    id: 'hl38',
    title: 'Bakery Window',
    groups: [
      { tier: 0, title: 'Pastries', words: ['ECLAIR', 'DANISH', 'SCONE', 'CANNOLI'] },
      { tier: 1, title: 'Baking staples', words: ['FLOUR', 'YEAST', 'SUGAR', 'BUTTER'] },
      { tier: 2, title: 'Cake textures', words: ['CRUMB', 'GLOSS', 'FROST', 'SPONGE'] },
      { tier: 3, title: '“SWEET ___”', words: ['SPOT', 'PEA', 'TOOTH', 'HEART'] },
    ],
  },
  {
    id: 'hl39',
    title: 'Global Pantry',
    groups: [
      { tier: 0, title: 'Condiment sauces', words: ['TAHINI', 'HARISSA', 'PESTO', 'HOISIN'] },
      { tier: 1, title: 'Grain varieties', words: ['FARRO', 'MILLET', 'QUINOA', 'BARLEY'] },
      { tier: 2, title: 'Teas of the world', words: ['OOLONG', 'CHAI', 'MATCHA', 'SENCHA'] },
      { tier: 3, title: '“HOT ___”', words: ['SAUCE', 'WING', 'TAKE', 'MESS'] },
    ],
  },
  {
    id: 'hl40',
    title: 'Front Page Finale',
    groups: [
      { tier: 0, title: 'Newsroom roles', words: ['ANCHOR', 'STRINGER', 'COLUMNIST', 'COPY'] },
      { tier: 1, title: 'Print layout terms', words: ['GUTTER', 'MARGIN', 'BLEED', 'KERNING'] },
      { tier: 2, title: 'Rubber stamp words', words: ['URGENT', 'DRAFT', 'PROOF', 'FINAL'] },
      { tier: 3, title: '“PRESS ___”', words: ['ROOM', 'BOX', 'PLAY', 'ON'] },
    ],
  },
];

export const CONNECTIONS_BY_ID = new Map<string, ConnectionsPuzzle>(
  CONNECTIONS_PUZZLES.map((p) => [p.id, p]),
);

export function connectionsSeedHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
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

export function connectionsPuzzleById(id: string): ConnectionsPuzzle | null {
  return CONNECTIONS_BY_ID.get(id) ?? null;
}

export function dailyConnectionsPuzzle(dateStr: string): { puzzle: ConnectionsPuzzle; editionNumber: number } {
  const epochMs = Date.parse('2025-01-01T00:00:00Z');
  const dayMs = Date.parse(`${dateStr}T00:00:00Z`);
  const diffDays = Number.isFinite(dayMs) ? Math.max(0, Math.floor((dayMs - epochMs) / 86_400_000)) : 0;
  const idx = diffDays % CONNECTIONS_PUZZLES.length;
  return {
    puzzle: CONNECTIONS_PUZZLES[idx],
    editionNumber: diffDays + 1,
  };
}

export function connectionsPuzzleForSeed(seed: string, puzzleId?: string | null): ConnectionsPuzzle {
  if (puzzleId) {
    const found = connectionsPuzzleById(puzzleId);
    if (found) return found;
  }
  const idx = connectionsSeedHash(seed) % CONNECTIONS_PUZZLES.length;
  return CONNECTIONS_PUZZLES[idx];
}

/**
 * Deterministic 16-tile shuffle guaranteeing no complete group of 4 lands on the same row.
 */
export function shuffledTilesForPuzzle(puzzle: ConnectionsPuzzle, seed: string): string[] {
  const all = puzzle.groups.flatMap((g) => g.words);
  const tierOf = new Map<string, ConnectionsTier>();
  for (const g of puzzle.groups) {
    for (const w of g.words) tierOf.set(w, g.tier);
  }
  const rng = mulberry32(connectionsSeedHash(seed) ^ 0x517cc1b7);
  for (let attempt = 0; attempt < 24; attempt++) {
    const copy = [...all];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    let clean = true;
    for (let r = 0; r < 4; r++) {
      const row = copy.slice(r * 4, r * 4 + 4);
      const t0 = tierOf.get(row[0]);
      if (row.every((w) => tierOf.get(w) === t0)) {
        clean = false;
        break;
      }
    }
    if (clean) return copy;
  }
  return all;
}

function comboKey(words: readonly string[]): string {
  return [...words].map((w) => w.toUpperCase().trim()).sort().join('|');
}

export function evaluateConnectionsGuess(
  puzzle: ConnectionsPuzzle,
  rawSelected: readonly string[],
  solvedTiers: readonly ConnectionsTier[],
  prevGuesses: readonly ConnectionsGuessLog[],
):
  | { ok: true; matchedTier: ConnectionsTier; group: ConnectionsGroup }
  | { ok: false; reason: 'invalid' | 'duplicate' | 'wrong'; oneAway: boolean; message: string } {
  const unique = Array.from(new Set(rawSelected.map((w) => w.toUpperCase().trim()).filter(Boolean)));
  if (unique.length !== 4) {
    return { ok: false, reason: 'invalid', oneAway: false, message: 'Pick exactly 4 tiles.' };
  }
  const validSet = new Set(puzzle.groups.flatMap((g) => g.words));
  if (!unique.every((w) => validSet.has(w))) {
    return { ok: false, reason: 'invalid', oneAway: false, message: 'Unknown tile in selection.' };
  }
  const solvedWords = new Set(
    puzzle.groups.filter((g) => solvedTiers.includes(g.tier)).flatMap((g) => g.words),
  );
  if (unique.some((w) => solvedWords.has(w))) {
    return { ok: false, reason: 'invalid', oneAway: false, message: 'That tile is already solved.' };
  }
  const key = comboKey(unique);
  if (prevGuesses.some((g) => comboKey(g.words) === key)) {
    return { ok: false, reason: 'duplicate', oneAway: false, message: 'Already tried that combo!' };
  }

  let bestOverlap = 0;
  for (const g of puzzle.groups) {
    if (solvedTiers.includes(g.tier)) continue;
    const gSet = new Set(g.words);
    const overlap = unique.filter((w) => gSet.has(w)).length;
    if (overlap === 4) {
      return { ok: true, matchedTier: g.tier, group: g };
    }
    if (overlap > bestOverlap) bestOverlap = overlap;
  }

  const oneAway = bestOverlap === 3;
  return {
    ok: false,
    reason: 'wrong',
    oneAway,
    message: oneAway ? 'One away…' : 'Not quite a headline.',
  };
}

export function connectionsScore(
  solvedTiers: readonly ConnectionsTier[],
  mistakes: number,
  hintUsed: boolean,
): number {
  const uniqueTiers = Array.from(new Set(solvedTiers));
  let total = 0;
  for (const t of uniqueTiers) total += 200 + t * 50;
  if (uniqueTiers.length === 4) {
    total += Math.max(0, CONNECTIONS_MAX_MISTAKES - mistakes) * 125;
  }
  if (hintUsed) total -= CONNECTIONS_HINT_PENALTY;
  return Math.max(0, total);
}

export function pickConnectionsHint(
  puzzle: ConnectionsPuzzle,
  solvedTiers: readonly ConnectionsTier[],
  seed: string,
): { tier: ConnectionsTier; words: [string, string] } | null {
  const remaining = puzzle.groups.filter((g) => !solvedTiers.includes(g.tier)).sort((a, b) => a.tier - b.tier);
  const target = remaining[0];
  if (!target) return null;
  const rng = mulberry32(connectionsSeedHash(`${seed}:hint:${target.tier}`));
  const copy = [...target.words];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return { tier: target.tier, words: [copy[0], copy[1]] };
}

export function botConnectionsRun(
  puzzle: ConnectionsPuzzle,
  seed: string,
  level: BotLevel = 'steady',
): {
  steps: Array<{ at: number; solvedTier: ConnectionsTier | null; mistakesAfter: number; scoreAfter: number }>;
  score: number;
  solvedCount: number;
  mistakes: number;
  won: boolean;
} {
  const rng = mulberry32(connectionsSeedHash(`${seed}:bot:${level}`));
  const profile =
    level === 'easy'
      ? { hitChance: 0.56, stepMs: 9500, jitterMs: 3500 }
      : level === 'sharp'
        ? { hitChance: 0.88, stepMs: 5200, jitterMs: 1800 }
        : { hitChance: 0.72, stepMs: 7200, jitterMs: 2500 };

  const unsolved: ConnectionsTier[] = [0, 1, 2, 3];
  const solved: ConnectionsTier[] = [];
  let mistakes = 0;
  let elapsed = 0;
  const steps: Array<{ at: number; solvedTier: ConnectionsTier | null; mistakesAfter: number; scoreAfter: number }> = [];

  while (unsolved.length > 0 && mistakes < CONNECTIONS_MAX_MISTAKES) {
    elapsed += Math.round(profile.stepMs + rng() * profile.jitterMs);
    const tierChance = profile.hitChance - (unsolved[0] * 0.05);
    if (rng() < Math.max(0.25, tierChance)) {
      const tier = unsolved.shift()!;
      solved.push(tier);
      steps.push({
        at: elapsed,
        solvedTier: tier,
        mistakesAfter: mistakes,
        scoreAfter: connectionsScore(solved, mistakes, false),
      });
    } else {
      mistakes += 1;
      steps.push({
        at: elapsed,
        solvedTier: null,
        mistakesAfter: mistakes,
        scoreAfter: connectionsScore(solved, mistakes, false),
      });
    }
  }

  return {
    steps,
    score: connectionsScore(solved, mistakes, false),
    solvedCount: solved.length,
    mistakes,
    won: solved.length === 4,
  };
}

const TIER_EMOJI: Record<ConnectionsTier, string> = {
  0: '🟨',
  1: '🟩',
  2: '🟦',
  3: '🟪',
};

export function formatConnectionsShareGrid(
  editionLabel: string,
  puzzle: ConnectionsPuzzle,
  guesses: readonly ConnectionsGuessLog[],
  won: boolean,
): string {
  const tierOf = new Map<string, ConnectionsTier>();
  for (const g of puzzle.groups) {
    for (const w of g.words) tierOf.set(w, g.tier);
  }
  const rows = guesses.map((guess) =>
    guess.words.map((w) => TIER_EMOJI[tierOf.get(w) ?? 0]).join(''),
  );
  return [`WordMates Headlines · ${editionLabel}`, won ? 'Solved!' : 'Missed', ...rows].join('\n');
}
