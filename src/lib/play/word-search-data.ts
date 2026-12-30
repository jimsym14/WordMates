/**
 * Word Search (Sopa de Letras) — 40 curated newsstand magazine themes.
 * Pure uppercase A–Z single words (4–9 letters), zero duplicates per theme.
 */

export interface WordSearchTheme {
  id: string;
  title: string;
  category: string;
  words: readonly string[];
}

export const WORD_SEARCH_THEMES: readonly WordSearchTheme[] = [
  { id: 'morning-cafe', title: 'Morning Café', category: 'Food & Drink', words: ['ESPRESSO', 'LATTE', 'CROISSANT', 'ROAST', 'CREMA', 'MUFFIN', 'SUGAR', 'FOAM', 'SAUCER', 'NAPKIN', 'BARISTA', 'MOCHA', 'STEAM', 'PASTRY'] },
  { id: 'night-market', title: 'Night Market', category: 'Travel', words: ['LANTERN', 'NOODLE', 'SKEWER', 'SPICE', 'STALL', 'CROWD', 'STEAM', 'DUMPLING', 'MUSIC', 'NEON', 'VENDOR', 'GINGER', 'BOWL', 'AROMA'] },
  { id: 'movie-night', title: 'Movie Night', category: 'Culture', words: ['POPCORN', 'TICKET', 'CINEMA', 'TRAILER', 'SCREEN', 'DIRECTOR', 'CREDITS', 'DRAMA', 'COMEDY', 'ACTOR', 'SOUND', 'SCENE', 'SCRIPT', 'SEQUEL'] },
  { id: 'bookshop', title: 'Bookshop', category: 'Words', words: ['CHAPTER', 'NOVEL', 'SHELF', 'COVER', 'AUTHOR', 'POETRY', 'INDEX', 'SPINE', 'PAPER', 'MARGIN', 'STORY', 'GENRE', 'FICTION', 'ESSAY'] },
  { id: 'beach-day', title: 'Beach Day', category: 'Nature', words: ['SHORE', 'TOWEL', 'SHELL', 'CORAL', 'DRIFT', 'BREEZE', 'TIDE', 'SAND', 'SURFER', 'WAVE', 'ISLAND', 'LAGOON', 'GULL', 'COAST'] },
  { id: 'space-mission', title: 'Space Mission', category: 'Science', words: ['ROCKET', 'ORBIT', 'PLANET', 'COMET', 'NEBULA', 'ROVER', 'GALAXY', 'LUNAR', 'STAR', 'SIGNAL', 'CAPSULE', 'METEOR', 'SATURN', 'QUASAR'] },
  { id: 'bakery-case', title: 'Bakery Case', category: 'Food & Drink', words: ['BRIOCHE', 'BAGEL', 'SCONE', 'TART', 'DONUT', 'PRETZEL', 'YEAST', 'DOUGH', 'FLOUR', 'CRUST', 'GLAZE', 'LOAF', 'DANISH', 'ROLL'] },
  { id: 'kitchen-basics', title: 'Kitchen Basics', category: 'Everyday', words: ['SKILLET', 'WHISK', 'LADLE', 'APRON', 'TIMER', 'KNIFE', 'GRATER', 'SPICE', 'PANTRY', 'KETTLE', 'STOVE', 'MIXER', 'BOWL', 'PLATE'] },
  { id: 'music-studio', title: 'Music Studio', category: 'Culture', words: ['TEMPO', 'CHORD', 'SNARE', 'BASS', 'VOCAL', 'SYNTH', 'MELODY', 'LYRIC', 'VINYL', 'MIXER', 'PEDAL', 'TRACK', 'BRIDGE', 'RHYTHM'] },
  { id: 'road-trip', title: 'Road Trip', category: 'Travel', words: ['HIGHWAY', 'MOTEL', 'MAP', 'TRUNK', 'SCENIC', 'ROUTE', 'DINER', 'SNACK', 'PLAYLIST', 'DETOUR', 'MILE', 'SUNSET', 'DRIVER', 'COAST'].filter((w) => w.length >= 4) },
  { id: 'city-transit', title: 'City Transit', category: 'Travel', words: ['SUBWAY', 'TRAM', 'TICKET', 'STATION', 'BRIDGE', 'TUNNEL', 'PLATFORM', 'TOKEN', 'LINE', 'FERRY', 'ROUTE', 'SIGNAL', 'EXIT', 'METRO'] },
  { id: 'botanical-garden', title: 'Botanical Garden', category: 'Nature', words: ['ORCHID', 'FERN', 'CACTUS', 'BONSAI', 'PETAL', 'STEM', 'POLLEN', 'MOSS', 'LILY', 'CEDAR', 'SEED', 'BLOOM', 'IRIS', 'TULIP'] },
  { id: 'rainy-sunday', title: 'Rainy Sunday', category: 'Cozy', words: ['BLANKET', 'DRIZZLE', 'TEA', 'CANDLE', 'PUZZLE', 'SOFA', 'CLOUD', 'SLIPPER', 'QUIET', 'PUDDLE', 'WINDOW', 'SHOWER', 'BOOK', 'SOCKS'].filter((w) => w.length >= 4) },
  { id: 'greek-myths', title: 'Greek Myths', category: 'History', words: ['OLYMPIA', 'TITAN', 'ORACLE', 'SIREN', 'GRIFFIN', 'MEDUSA', 'ATLAS', 'PHOENIX', 'HERA', 'APOLLO', 'LYRE', 'LAUREL', 'MYTH', 'TROJAN'] },
  { id: 'ocean-life', title: 'Ocean Life', category: 'Nature', words: ['WHALE', 'TURTLE', 'SQUID', 'MANTA', 'OTTER', 'SHARK', 'CORAL', 'KELP', 'URCHIN', 'DOLPHIN', 'CRAB', 'CLAM', 'SEAL', 'REEF'] },
  { id: 'winter-cabin', title: 'Winter Cabin', category: 'Cozy', words: ['HEARTH', 'FLANNEL', 'COCOA', 'FROST', 'PINE', 'LODGE', 'TIMBER', 'CEDAR', 'QUILT', 'SNOW', 'MITTEN', 'SCARF', 'SMOKE', 'EMBER'] },
  { id: 'vinyl-records', title: 'Vinyl Records', category: 'Culture', words: ['NEEDLE', 'SLEEVE', 'GROOVE', 'ALBUM', 'LABEL', 'SINGLE', 'TURN', 'CRATE', 'STATIC', 'WAX', 'STEREO', 'AUDIO', 'MONO', 'DISCO'].filter((w) => w.length >= 4) },
  { id: 'art-studio', title: 'Art Studio', category: 'Culture', words: ['CANVAS', 'EASEL', 'BRUSH', 'PASTEL', 'OCHRE', 'SKETCH', 'FRAME', 'INK', 'CHARCOAL', 'PALETTE', 'MURAL', 'CLAY', 'STUDIO', 'SHADE'].filter((w) => w.length >= 4) },
  { id: 'street-food', title: 'Street Food', category: 'Food & Drink', words: ['TACO', 'AREPA', 'RAMEN', 'FALAFEL', 'CREPE', 'CHURRO', 'KEBAB', 'BAO', 'SALSA', 'NAAN', 'SUSHI', 'CURRY', 'PIZZA', 'GYRO'].filter((w) => w.length >= 4) },
  { id: 'camping-trip', title: 'Camping Trip', category: 'Travel', words: ['COMPASS', 'TENT', 'TRAIL', 'THERMOS', 'CANOE', 'STOVE', 'TORCH', 'SLEEP', 'BADGE', 'RIDGE', 'BROOK', 'SPARK', 'PACK', 'PINE'] },
  { id: 'astronomy', title: 'Astronomy', category: 'Science', words: ['ECLIPSE', 'ZENITH', 'CRATER', 'PRISM', 'SOLAR', 'PULSAR', 'APOLLO', 'SCOPE', 'LIGHT', 'NOVA', 'RING', 'POLE', 'DUST', 'AXIS'] },
  { id: 'detective-desk', title: 'Detective Desk', category: 'Mystery', words: ['CIPHER', 'CLUE', 'DOSSIER', 'ALIBI', 'WITNESS', 'FOLDER', 'STAMP', 'MOTIVE', 'BADGE', 'PROOF', 'TRACE', 'NOIR', 'FILE', 'HINT'] },
  { id: 'tea-house', title: 'Tea House', category: 'Food & Drink', words: ['MATCHA', 'OOLONG', 'JASMINE', 'KETTLE', 'STEEP', 'HONEY', 'INFUSE', 'MINT', 'CUP', 'TRAY', 'SPOON', 'HERBAL', 'AROMA', 'CHAI'].filter((w) => w.length >= 4) },
  { id: 'island-escape', title: 'Island Escape', category: 'Travel', words: ['PALM', 'HAMMOCK', 'CABANA', 'COVE', 'MANGO', 'CORAL', 'SAIL', 'DRIFT', 'BAY', 'SAND', 'DOCK', 'TIDE', 'SUN', 'REEF'].filter((w) => w.length >= 4) },
  { id: 'autumn-park', title: 'Autumn Park', category: 'Nature', words: ['MAPLE', 'ACORN', 'CIDER', 'CRISP', 'AMBER', 'SWEATER', 'SCARF', 'BENCH', 'LEAF', 'TRAIL', 'MIST', 'DUCK', 'BARK', 'POND'] },
  { id: 'jazz-club', title: 'Jazz Club', category: 'Culture', words: ['TRUMPET', 'SWING', 'BRASS', 'QUARTET', 'STAGE', 'BLUES', 'VELVET', 'LOUNGE', 'DRUM', 'HORN', 'PIANO', 'SOLO', 'BEAT', 'REED'] },
  { id: 'photography', title: 'Photography', category: 'Culture', words: ['SHUTTER', 'FOCUS', 'LENS', 'TRIPOD', 'FLASH', 'PRISM', 'FILTER', 'FRAME', 'ANGLE', 'PRINT', 'ZOOM', 'TONE', 'FILM', 'CROP'] },
  { id: 'cheese-board', title: 'Cheese Board', category: 'Food & Drink', words: ['CHEDDAR', 'GOUDA', 'RICOTTA', 'BRIE', 'FETA', 'OLIVE', 'GRAPE', 'HONEY', 'FIG', 'WALNUT', 'PEAR', 'KNIFE', 'SLATE', 'SAGE'].filter((w) => w.length >= 4) },
  { id: 'museum-hall', title: 'Museum Hall', category: 'Culture', words: ['GALLERY', 'STATUE', 'MARBLE', 'MURAL', 'RELIC', 'PLINTH', 'GUIDE', 'HALL', 'ARCH', 'BRONZE', 'VASE', 'FOSSIL', 'CROWN', 'CURATOR'] },
  { id: 'mountain-trail', title: 'Mountain Trail', category: 'Nature', words: ['SUMMIT', 'CANYON', 'VALLEY', 'CLIFF', 'STONE', 'GLACIER', 'BOULDER', 'CREEK', 'PINE', 'HAWK', 'PATH', 'PEAK', 'SLOPE', 'MOSS'] },
  { id: 'flower-market', title: 'Flower Market', category: 'Nature', words: ['PEONY', 'DAHLIA', 'ZINNIA', 'TULIP', 'ROSE', 'LILAC', 'POPPY', 'CLOVER', 'STEM', 'VASE', 'BOUQUET', 'BUD', 'DAISY', 'FERN'].filter((w) => w.length >= 4) },
  { id: 'board-games', title: 'Board Games', category: 'Everyday', words: ['KNIGHT', 'TOKEN', 'DICE', 'TIMER', 'PAWN', 'ROOK', 'QUEEN', 'CARD', 'MATCH', 'SCORE', 'DRAW', 'MOVE', 'TILE', 'BLUFF'] },
  { id: 'train-station', title: 'Train Station', category: 'Travel', words: ['EXPRESS', 'COACH', 'SLEEPER', 'TICKET', 'RAIL', 'DEPOT', 'TRACK', 'LUGGAGE', 'BELL', 'CLOCK', 'CABIN', 'SEAT', 'DOOR', 'STOP'] },
  { id: 'summer-festival', title: 'Summer Festival', category: 'Culture', words: ['PARADE', 'RIBBON', 'BANNER', 'STAGE', 'MUSIC', 'LIGHT', 'DANCE', 'CROWD', 'DRUM', 'SPARK', 'BOOTH', 'FLAG', 'SONG', 'TENT'] },
  { id: 'spices-herbs', title: 'Spices & Herbs', category: 'Food & Drink', words: ['SAFFRON', 'BASIL', 'THYME', 'CUMIN', 'PEPPER', 'CLOVE', 'NUTMEG', 'FENNEL', 'SAGE', 'DILL', 'ANISE', 'GINGER', 'MINT', 'SUMAC'] },
  { id: 'world-capitals', title: 'World Capitals', category: 'Geography', words: ['ATHENS', 'TOKYO', 'LISBON', 'CAIRO', 'OSLO', 'SEOUL', 'MADRID', 'DUBLIN', 'VIENNA', 'PRAGUE', 'OTTAWA', 'LIMA', 'QUITO', 'BERN'] },
  { id: 'cinema-classics', title: 'Cinema Classics', category: 'Culture', words: ['NOIR', 'REEL', 'STUDIO', 'OSCAR', 'SCRIPT', 'CAMEO', 'CLOSEUP', 'STORY', 'ACTOR', 'EXTRA', 'SCORE', 'PROP', 'CAST', 'STAR'] },
  { id: 'vintage-arcade', title: 'Vintage Arcade', category: 'Everyday', words: ['JOYSTICK', 'PIXEL', 'TOKEN', 'SCORE', 'LEVEL', 'BONUS', 'ARCADE', 'SPRITE', 'QUEST', 'COMBO', 'POWER', 'LIFE', 'COIN', 'GAME'] },
  { id: 'pastry-shop', title: 'Pastry Shop', category: 'Food & Drink', words: ['ECLAIR', 'CANOLI', 'TRUFFLE', 'TART', 'ALMOND', 'VANILLA', 'COCOA', 'CREAM', 'FUDGE', 'BERRY', 'ICED', 'SUGAR', 'CAKE', 'CHOUX'] },
  { id: 'coffee-roaster', title: 'Coffee Roaster', category: 'Food & Drink', words: ['BEAN', 'GRIND', 'FILTER', 'PRESS', 'BATCH', 'NOTES', 'CITRUS', 'CACAO', 'AROMA', 'POUR', 'BLOOM', 'DRIP', 'CREMA', 'ROAST'] },
];

export const WORD_SEARCH_THEME_BY_ID = new Map<string, WordSearchTheme>(
  WORD_SEARCH_THEMES.map((t) => [t.id, t])
);
