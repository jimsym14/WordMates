/**
 * Recurring annual Seasonal Holiday Events & multi-stage challenge quests.
 * Each event runs for its calendar window every year and unlocks its 5-piece
 * holiday Style Pack piece by piece as players clear escalating challenges.
 */

export type EventMetric =
  | 'games'
  | 'wins'
  | 'daily'
  | 'cleanWins'
  | 'speedBest'
  | 'speedTotal'
  | 'multiWins'
  | 'sharpWins'
  | 'longest';

export type EventCounts = Record<EventMetric, number>;

export const EMPTY_EVENT_COUNTS: EventCounts = {
  games: 0,
  wins: 0,
  daily: 0,
  cleanWins: 0,
  speedBest: 0,
  speedTotal: 0,
  multiWins: 0,
  sharpWins: 0,
  longest: 0,
};

const MAX_EVENT_METRICS: readonly EventMetric[] = ['speedBest', 'longest'];

export function applyEventCounts(cur: Partial<EventCounts> | undefined, delta: Partial<EventCounts>): EventCounts {
  const out: EventCounts = { ...EMPTY_EVENT_COUNTS, ...(cur ?? {}) };
  for (const [k, v] of Object.entries(delta) as [EventMetric, number][]) {
    if (!v) continue;
    if (MAX_EVENT_METRICS.includes(k)) out[k] = Math.max(out[k], v);
    else out[k] += v;
  }
  return out;
}

export interface EventStage {
  stage: 1 | 2 | 3 | 4 | 5;
  title: string;
  description: string;
  metric: EventMetric;
  target: number;
  /** Catalog item id unlocked upon completing this stage. */
  rewardId: string;
  /** Optional bonus catalog item id unlocked alongside this stage (e.g. seasonal tile skin). */
  bonusRewardId?: string;
  /** Bonus coins awarded when clearing this stage. */
  coins: number;
}

export type EventRegion = 'Global' | 'Greece' | 'Mexico' | 'USA';

export interface SeasonalEvent {
  id: string;
  packId: string;
  name: string;
  subtitle: string;
  region: EventRegion;
  /** Inclusive recurring calendar window (1-indexed month & day). Wraps cleanly across Dec→Jan. */
  start: { month: number; day: number };
  end: { month: number; day: number };
  /** Two hex accents used for event cards & badges. */
  accent: [string, string];
  /** Five escalating challenges unlocking Board → Keyboard → Banner → Frame → Theme. */
  stages: [EventStage, EventStage, EventStage, EventStage, EventStage];
}

const stageList = (
  id: string,
  s1: Omit<EventStage, 'stage' | 'rewardId' | 'coins'>,
  s2: Omit<EventStage, 'stage' | 'rewardId' | 'coins'>,
  s3: Omit<EventStage, 'stage' | 'rewardId' | 'coins'>,
  s4: Omit<EventStage, 'stage' | 'rewardId' | 'coins'>,
  s5: Omit<EventStage, 'stage' | 'rewardId' | 'coins'>,
  stage2Bonus?: string
): [EventStage, EventStage, EventStage, EventStage, EventStage] => [
  { stage: 1, ...s1, rewardId: `paper:${id}`, coins: 20 },
  { stage: 2, ...s2, rewardId: `keys:${id}`, ...(stage2Bonus ? { bonusRewardId: stage2Bonus } : {}), coins: 25 },
  { stage: 3, ...s3, rewardId: `banner:${id}`, coins: 35 },
  { stage: 4, ...s4, rewardId: `frame:${id}`, coins: 45 },
  { stage: 5, ...s5, rewardId: `theme:${id}`, coins: 100 },
];

export const SEASONAL_EVENTS: SeasonalEvent[] = [
  {
    id: 'christmas',
    packId: 'christmas',
    name: 'North Pole Press',
    subtitle: 'Santa hat, twinkling fairy lights, snowfall tartan & candy-cane keys.',
    region: 'Global',
    start: { month: 12, day: 1 },
    end: { month: 12, day: 31 },
    accent: ['#C62828', '#1A7A42'],
    stages: stageList(
      'christmas',
      { title: 'Warm Up the Press', description: 'Finish 6 games of any kind', metric: 'games', target: 6 },
      { title: 'Festive Morning', description: 'Solve 4 Daily Words', metric: 'daily', target: 4 },
      { title: 'Sharp Elf', description: 'Solve 5 Classic or Daily words in 4 tries or fewer', metric: 'cleanWins', target: 5 },
      { title: 'Sleigh-Speed Sprint', description: 'Solve 9+ words in a single Speed run', metric: 'speedBest', target: 9 },
      { title: 'North Pole Champion', description: 'Win 15 matches during December', metric: 'wins', target: 15 },
      'tiles:christmas'
    ),
  },
  {
    id: 'newyear',
    packId: 'newyear',
    name: 'Midnight Countdown',
    subtitle: 'Sparkling party hat, crystal ball drop, champagne starburst & tuxedo keys.',
    region: 'Global',
    start: { month: 12, day: 26 },
    end: { month: 1, day: 10 },
    accent: ['#D4A017', '#1B254B'],
    stages: stageList(
      'newyear',
      { title: 'First Toast', description: 'Finish 5 games of any kind', metric: 'games', target: 5 },
      { title: 'Fresh Resolution', description: 'Solve 3 Daily Words', metric: 'daily', target: 3 },
      { title: 'Countdown Blitz', description: 'Solve 20 total words in Speed runs', metric: 'speedTotal', target: 20 },
      { title: 'Stroke of Twelve', description: 'Solve 4 Classic or Daily words in 4 tries or fewer', metric: 'cleanWins', target: 4 },
      { title: 'Ring In the Year', description: 'Win 12 matches during the countdown', metric: 'wins', target: 12 }
    ),
  },
  {
    id: 'lunar',
    packId: 'lunar',
    name: 'Lantern Festival',
    subtitle: 'Red silk lanterns, golden dragon clouds, lacquer keys & lattice brocade.',
    region: 'Global',
    start: { month: 1, day: 20 },
    end: { month: 2, day: 20 },
    accent: ['#C8232C', '#D99B16'],
    stages: stageList(
      'lunar',
      { title: 'Light the Lanterns', description: 'Finish 6 games of any kind', metric: 'games', target: 6 },
      { title: 'Auspicious Dawn', description: 'Solve 4 Daily Words', metric: 'daily', target: 4 },
      { title: 'Golden Scroll', description: 'Find a 7+ letter word in Rack, Trail or Splice', metric: 'longest', target: 7 },
      { title: 'Firecracker Rush', description: 'Solve 9+ words in a single Speed run', metric: 'speedBest', target: 9 },
      { title: 'Dragon’s Blessing', description: 'Win 14 matches during the festival', metric: 'wins', target: 14 }
    ),
  },
  {
    id: 'valentine',
    packId: 'valentine',
    name: 'Sweetheart Press',
    subtitle: 'Lace doily heart halo, Cupid’s arrow, candy-heart keys & love letters.',
    region: 'Global',
    start: { month: 2, day: 1 },
    end: { month: 2, day: 18 },
    accent: ['#D92662', '#F285A2'],
    stages: stageList(
      'valentine',
      { title: 'First Note', description: 'Finish 5 games of any kind', metric: 'games', target: 5 },
      { title: 'Daily Admirer', description: 'Solve 3 Daily Words', metric: 'daily', target: 3 },
      { title: 'Perfect Match', description: 'Win 4 multiplayer, co-op or bot games', metric: 'multiWins', target: 4 },
      { title: 'Cupid’s Aim', description: 'Solve 4 Classic or Daily words in 4 tries or fewer', metric: 'cleanWins', target: 4 },
      { title: 'Sealed With Ink', description: 'Win 12 matches before February 18', metric: 'wins', target: 12 }
    ),
  },
  {
    id: 'apokries',
    packId: 'apokries',
    name: 'Apokries Carnival',
    subtitle: 'Patras masquerade mask, Clean Monday kites (chartaetos) & festive streamers.',
    region: 'Greece',
    start: { month: 2, day: 10 },
    end: { month: 3, day: 20 },
    accent: ['#7B2CBF', '#F59E0B'],
    stages: stageList(
      'apokries',
      { title: 'Carnival Parade', description: 'Finish 6 games of any kind', metric: 'games', target: 6 },
      { title: 'Clean Monday Wind', description: 'Solve 24 total words in Speed runs', metric: 'speedTotal', target: 24 },
      { title: 'Masquerade Duel', description: 'Win 5 multiplayer, co-op or bot games', metric: 'multiWins', target: 5 },
      { title: 'High-Flying Kite', description: 'Find a 7+ letter word in Rack, Trail or Splice', metric: 'longest', target: 7 },
      { title: 'King of Carnival', description: 'Win 14 matches during Apokries', metric: 'wins', target: 14 }
    ),
  },
  {
    id: 'spring',
    packId: 'spring',
    name: 'Spring Equinox',
    subtitle: 'Cherry blossom garland, butterflies, pressed-flower herbarium & petal keys.',
    region: 'Global',
    start: { month: 3, day: 20 },
    end: { month: 5, day: 15 },
    accent: ['#D95B86', '#2D8A5E'],
    stages: stageList(
      'spring',
      { title: 'First Bloom', description: 'Finish 8 games of any kind', metric: 'games', target: 8 },
      { title: 'Morning Dew', description: 'Solve 5 Daily Words', metric: 'daily', target: 5 },
      { title: 'Petal Breeze', description: 'Find a 7+ letter word in Rack, Trail or Splice', metric: 'longest', target: 7 },
      { title: 'Sunlit Garden', description: 'Solve 6 Classic or Daily words in 4 tries or fewer', metric: 'cleanWins', target: 6 },
      { title: 'Equinox Keeper', description: 'Win 18 matches this spring', metric: 'wins', target: 18 }
    ),
  },
  {
    id: 'pascha',
    packId: 'pascha',
    name: 'Greek Pascha',
    subtitle: 'Lambada candle, crimson Easter eggs, Santorini blue dome & Cycladic marble.',
    region: 'Greece',
    start: { month: 4, day: 1 },
    end: { month: 5, day: 10 },
    accent: ['#0B5ED7', '#C82828'],
    stages: stageList(
      'pascha',
      { title: 'Holy Week Press', description: 'Finish 6 games of any kind', metric: 'games', target: 6 },
      { title: 'Dawn Candle', description: 'Solve 4 Daily Words', metric: 'daily', target: 4 },
      { title: 'Tsougrisma Clash', description: 'Win 5 multiplayer, co-op or bot games', metric: 'multiWins', target: 5 },
      { title: 'Lambada Flame', description: 'Solve 5 Classic or Daily words in 4 tries or fewer', metric: 'cleanWins', target: 5 },
      { title: 'Anastasi Crown', description: 'Win 15 matches during Pascha', metric: 'wins', target: 15 }
    ),
  },
  {
    id: 'summer',
    packId: 'summer',
    name: 'Solstice Beach Club',
    subtitle: 'Hibiscus lei & shades, striped cabana awning, pool caustics & surfboard keys.',
    region: 'Global',
    start: { month: 6, day: 21 },
    end: { month: 8, day: 31 },
    accent: ['#0088C2', '#F26430'],
    stages: stageList(
      'summer',
      { title: 'Poolside Warm-Up', description: 'Finish 8 games of any kind', metric: 'games', target: 8 },
      { title: 'High Noon Sun', description: 'Solve 6 Daily Words', metric: 'daily', target: 6 },
      { title: 'Heatwave Sprint', description: 'Solve 30 total words in Speed runs', metric: 'speedTotal', target: 30 },
      { title: 'Beach Club Ace', description: 'Win 6 multiplayer, co-op or bot games', metric: 'multiWins', target: 6 },
      { title: 'Endless Summer', description: 'Win 20 matches during summer', metric: 'wins', target: 20 }
    ),
  },
  {
    id: 'americana',
    packId: 'americana',
    name: 'Star-Spangled Kitsch',
    subtitle: 'Uncle Sam top hat, 50s neon diner chrome, Route 66 stars & firework frenzy.',
    region: 'USA',
    start: { month: 6, day: 25 },
    end: { month: 7, day: 12 },
    accent: ['#D4202C', '#1445A8'],
    stages: stageList(
      'americana',
      { title: 'Diner Counter', description: 'Finish 5 games of any kind', metric: 'games', target: 5 },
      { title: 'Jukebox Blitz', description: 'Solve 8+ words in a single Speed run', metric: 'speedBest', target: 8 },
      { title: 'Route 66 Edition', description: 'Solve 3 Daily Words', metric: 'daily', target: 3 },
      { title: 'Uncle Sam Special', description: 'Solve 4 Classic or Daily words in 4 tries or fewer', metric: 'cleanWins', target: 4 },
      { title: 'Grand Finale', description: 'Beat the Sharp bot or a Ranked rival 2 times', metric: 'sharpWins', target: 2 }
    ),
  },
  {
    id: 'vivamexico',
    packId: 'vivamexico',
    name: 'Viva México',
    subtitle: 'Embroidered sombrero, fiesta bunting, star piñata & Puebla Talavera tiles.',
    region: 'Mexico',
    start: { month: 9, day: 1 },
    end: { month: 9, day: 20 },
    accent: ['#0B7A43', '#CE2029'],
    stages: stageList(
      'vivamexico',
      { title: 'El Grito Warm-Up', description: 'Finish 5 games of any kind', metric: 'games', target: 5 },
      { title: 'Talavera Morning', description: 'Solve 3 Daily Words', metric: 'daily', target: 3 },
      { title: 'Piñata Rush', description: 'Solve 24 total words in Speed runs', metric: 'speedTotal', target: 24 },
      { title: 'Fiesta Sombrero', description: 'Win 5 multiplayer, co-op or bot games', metric: 'multiWins', target: 5 },
      { title: 'Zócalo Champion', description: 'Win 12 matches during Mes Patrio', metric: 'wins', target: 12 }
    ),
  },
  {
    id: 'halloween',
    packId: 'halloween',
    name: 'Midnight Haunt',
    subtitle: 'Crooked witch hat, swooping bats, glowing jack-o’-lanterns & haunted cobwebs.',
    region: 'Global',
    start: { month: 10, day: 10 },
    end: { month: 11, day: 2 },
    accent: ['#E85D04', '#7209B7'],
    stages: stageList(
      'halloween',
      { title: 'Enter the Haunt', description: 'Finish 5 games of any kind', metric: 'games', target: 5 },
      { title: 'Midnight Reader', description: 'Solve 3 Daily Words', metric: 'daily', target: 3 },
      { title: 'Dark Spellcaster', description: 'Find a 7+ letter word in Rack, Trail or Splice', metric: 'longest', target: 7 },
      { title: 'Witching Hour', description: 'Solve 4 Classic or Daily words in 4 tries or fewer', metric: 'cleanWins', target: 4 },
      { title: 'Lord of the Haunt', description: 'Beat the Sharp bot or a Ranked rival 2 times', metric: 'sharpWins', target: 2 },
      'tiles:halloween'
    ),
  },
  {
    id: 'muertos',
    packId: 'muertos',
    name: 'Día de los Muertos',
    subtitle: 'Cempasúchil marigold crown, papel picado banners, altar candles & fiesta keys.',
    region: 'Mexico',
    start: { month: 10, day: 25 },
    end: { month: 11, day: 6 },
    accent: ['#E86A10', '#B5179E'],
    stages: stageList(
      'muertos',
      { title: 'Light the Ofrenda', description: 'Finish 4 games of any kind', metric: 'games', target: 4 },
      { title: 'Marigold Trail', description: 'Solve 3 Daily Words', metric: 'daily', target: 3 },
      { title: 'Papel Picado', description: 'Solve 3 Classic or Daily words in 4 tries or fewer', metric: 'cleanWins', target: 3 },
      { title: 'Cempasúchil Crown', description: 'Solve 8+ words in a single Speed run', metric: 'speedBest', target: 8 },
      { title: 'Calavera Master', description: 'Win 10 matches during the festival', metric: 'wins', target: 10 }
    ),
  },
];

export const SEASONAL_EVENT_BY_ID = new Map(SEASONAL_EVENTS.map((e) => [e.id, e]));

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatEventWindow(event: SeasonalEvent): string {
  const s = `${MONTH_SHORT[event.start.month - 1]} ${event.start.day}`;
  const e = `${MONTH_SHORT[event.end.month - 1]} ${event.end.day}`;
  return `${s} – ${e}`;
}

const MS_DAY = 86_400_000;

function utcDay(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day);
}

export interface EventSeasonStatus {
  active: boolean;
  /** Key used in Firestore `eventProgress`, e.g. `christmas:2026`. */
  seasonKey: string;
  seasonYear: number;
  /** Days remaining (inclusive of today) when active, else 0. */
  daysLeft: number;
  /** Days until the next start date when inactive, else 0. */
  daysUntil: number;
  windowLabel: string;
}

/**
 * Determine whether a recurring seasonal event is currently active on `now` (UTC),
 * along with its season year key and countdown. Handles Dec → Jan wrap cleanly.
 */
export function getEventSeasonStatus(event: SeasonalEvent, now: Date = new Date()): EventSeasonStatus {
  const y = now.getUTCFullYear();
  const todayMs = utcDay(y, now.getUTCMonth() + 1, now.getUTCDate());
  const wraps =
    event.start.month > event.end.month ||
    (event.start.month === event.end.month && event.start.day > event.end.day);

  const windowLabel = formatEventWindow(event);

  if (!wraps) {
    const startMs = utcDay(y, event.start.month, event.start.day);
    const endMs = utcDay(y, event.end.month, event.end.day);
    if (todayMs >= startMs && todayMs <= endMs) {
      return {
        active: true,
        seasonKey: `${event.id}:${y}`,
        seasonYear: y,
        daysLeft: Math.floor((endMs - todayMs) / MS_DAY) + 1,
        daysUntil: 0,
        windowLabel,
      };
    }
    const nextStartMs = todayMs < startMs ? startMs : utcDay(y + 1, event.start.month, event.start.day);
    const nextYear = todayMs < startMs ? y : y + 1;
    return {
      active: false,
      seasonKey: `${event.id}:${nextYear}`,
      seasonYear: nextYear,
      daysLeft: 0,
      daysUntil: Math.max(1, Math.round((nextStartMs - todayMs) / MS_DAY)),
      windowLabel,
    };
  }

  // Year-wrapping window (e.g. Dec 26 – Jan 10): check the window starting last year or this year.
  const prevStart = utcDay(y - 1, event.start.month, event.start.day);
  const thisEnd = utcDay(y, event.end.month, event.end.day);
  if (todayMs >= prevStart && todayMs <= thisEnd) {
    return {
      active: true,
      seasonKey: `${event.id}:${y - 1}`,
      seasonYear: y - 1,
      daysLeft: Math.floor((thisEnd - todayMs) / MS_DAY) + 1,
      daysUntil: 0,
      windowLabel,
    };
  }
  const thisStart = utcDay(y, event.start.month, event.start.day);
  const nextEnd = utcDay(y + 1, event.end.month, event.end.day);
  if (todayMs >= thisStart && todayMs <= nextEnd) {
    return {
      active: true,
      seasonKey: `${event.id}:${y}`,
      seasonYear: y,
      daysLeft: Math.floor((nextEnd - todayMs) / MS_DAY) + 1,
      daysUntil: 0,
      windowLabel,
    };
  }
  return {
    active: false,
    seasonKey: `${event.id}:${y}`,
    seasonYear: y,
    daysLeft: 0,
    daysUntil: Math.max(1, Math.round((thisStart - todayMs) / MS_DAY)),
    windowLabel,
  };
}

export function getActiveSeasonalEvents(now: Date = new Date()): Array<{ event: SeasonalEvent; status: EventSeasonStatus }> {
  return SEASONAL_EVENTS.map((event) => ({ event, status: getEventSeasonStatus(event, now) })).filter(
    ({ status }) => status.active
  );
}

export function stageProgress(stage: EventStage, counts?: Partial<EventCounts> | null): { value: number; target: number; pct: number; done: boolean } {
  const raw = counts?.[stage.metric] ?? 0;
  const value = Math.min(stage.target, raw);
  return {
    value,
    target: stage.target,
    pct: stage.target > 0 ? Math.min(1, raw / stage.target) : 1,
    done: raw >= stage.target,
  };
}
