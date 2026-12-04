/**
 * Curated Style Packs grouping cosmetics that belong to one cohesive aesthetic.
 * Players can try an entire pack at once, buy remaining coin pieces as a
 * discounted bundle, and equip every owned piece of a pack in one tap.
 */

import { CATALOG_BY_ID, FREE_ITEMS, type CatalogItem } from '@/lib/rewards/catalog';

export interface StylePack {
  id: string;
  name: string;
  tagline: string;
  items: string[];
  /** Bundle discount percentage when buying 2+ remaining coin items together. */
  discountPct?: number;
  /** Recurring seasonal holiday event id that unlocks this pack. */
  eventId?: string;
  /** Hidden until at least one piece in the pack is owned. */
  secret?: boolean;
}

const aestheticPack = (key: string, name: string, tagline: string, extraItems: string[] = []): StylePack => ({
  id: key,
  name,
  tagline,
  items: [`theme:${key}`, `banner:${key}`, `frame:${key}`, `paper:${key}`, `keys:${key}`, ...extraItems],
  discountPct: 15,
});

const seasonalPack = (key: string, name: string, tagline: string): StylePack => ({
  id: key,
  name,
  tagline,
  eventId: key,
  items: [`theme:${key}`, `banner:${key}`, `frame:${key}`, `paper:${key}`, `keys:${key}`, `tiles:${key}`],
});

export const PACKS: StylePack[] = [
  // Starter reset pack
  {
    id: 'classic',
    name: 'Newsprint Classic',
    tagline: 'The original WordMates Gazette press.',
    items: ['theme:classic', 'banner:none', 'frame:none', 'paper:plain', 'keys:classic', 'tiles:classic', 'ink:plain'],
  },

  // Studied aesthetic worlds (Theme + Banner + Frame + Board + Keyboard)
  aestheticPack('aero', 'Frutiger Aero', 'Glossy sky glass, aqua caustics & crystal keys.'),
  aestheticPack('win98', 'Windows 98', 'Battleship grey 3D bevels, classic navy titlebars & teal desktop.'),
  aestheticPack('luna', 'Windows XP', 'Glossy royal Luna chrome, rolling Bliss hills & Start green.'),
  aestheticPack('vista', 'Windows Vista', 'Obsidian Aero Glass, glowing emerald-teal Aurora & glossy orbs.'),
  aestheticPack('win7', 'Windows 7', 'Crystal sky frosted glass, diagonal light streaks & luminous chrome.'),
  aestheticPack('heian', 'Heian Court', 'Kasane layered court silk, gilded Kikkō & gold leaf.'),
  aestheticPack('samurai', 'Edo Bushido', 'Urushi lacquerware, Odoshi silk lacing & iron Tsuba.'),
  aestheticPack('matrix', 'Phosphor Grid', 'Obsidian CRT terminal, phosphor rain & glowing scanlines.'),
  aestheticPack('royal', 'Imperial Velvet', 'Quilted Tyrian damask, bullion gold & heraldic crests.'),
  aestheticPack('neumorph', 'Soft Clay', 'Architectural matte extrusions & debossed tactile wells.'),
  aestheticPack('vectordelia', 'Vectordelia', 'Mid-2000s vector flourishes, pop blooms & offset shadows.'),
  aestheticPack('morute', 'Morute Lace', 'Faded porcelain blush, crochet eyelet lace & garnet ink.'),
  aestheticPack('softclub', 'Soft Club 99', 'Late-night transit mist, frosted glass & sodium amber.'),
  aestheticPack('weirdcore', 'Liminal Static', 'Sun-bleached hallway mint, perspective tiles & VHS haze.'),
  aestheticPack('vaporwave', 'Mallsoft 94', 'Pastel twilight sunset, neon wireframes & fluted marble.'),
  aestheticPack('cyberpunk', 'Kowloon 2099', 'Midnight asphalt HUD, chamfered optics & hazard yellow.'),
  aestheticPack('nihon', 'Kyoto Ink', 'Handmade Washi paper, Asanoha lattice & vermilion Hanko.'),
  aestheticPack('y2k', 'Y2K Chrome', 'Liquid brushed silver, orbital chrome rings & star flares.'),
  aestheticPack('bauhaus', 'Weimar 1919', 'Archival modernist grid, primary geometry & sharp edges.'),
  aestheticPack('solarpunk', 'Glasshouse', 'Art Nouveau stained-glass arches, brass & living emerald.'),
  aestheticPack('cassette', 'Braun 1978', 'Dieter Rams warm putty hardware, vent grilles & signal orange.'),
  aestheticPack('minecraft', 'Voxel Craft', 'Blocky Minecraft UI, grass-block cards, diamond helmet & inventory tiles.', ['tiles:minecraft']),
  aestheticPack('cat', 'Cat Café', 'Customisable kittens banner, perched cat ears, kitty tiles & toe-bean keys.', ['tiles:cat']),
  aestheticPack(
    'alitomacho',
    'Alito el Macho',
    'Golden-hour Sierra Madre mountains, blooming cactus flowers, nopal tiles & Mexican desert horizon.',
    ['tiles:alitomacho']
  ),

  // Seasonal Holiday Event Packs (earned through annual multi-stage seasonal challenges)
  seasonalPack('christmas', 'North Pole Press', 'Santa hat, woven tartan ornaments, candy-cane keys & falling snow.'),
  seasonalPack('halloween', 'Midnight Haunt', 'Crooked witch hat, gravestones, glowing pumpkins & bubbling green potion.'),
  seasonalPack('summer', 'Solstice Beach Club', 'Riviera parasols, citrus blooms, turquoise pool caustics & surfboard keys.'),
  seasonalPack('pascha', 'Greek Pascha', 'Lambada candle, crimson kokkina avga eggs, Santorini domes & Cycladic marble.'),
  seasonalPack('apokries', 'Apokries Carnival', 'Patras masquerade mask, Clean Monday chartaetos kites & harlequin brocade.'),
  seasonalPack('muertos', 'Día de los Muertos', 'Folk-art sugar skulls, cempasúchil marigolds, papel picado & ofrenda keys.'),
  seasonalPack('vivamexico', 'Viva México', 'Puebla Talavera ceramics, embroidered sombrero & festive fiesta glaze tiles.'),
  seasonalPack('americana', 'Star-Spangled Kitsch', 'Uncle Sam top hat, 50s chrome diner shields, atomic starbursts & jukebox keys.'),
  seasonalPack('newyear', 'Midnight Countdown', 'Gatsby Art Deco gold fans, crystal starbursts, champagne board & tuxedo keys.'),
  seasonalPack('valentine', 'Sweetheart Press', 'Scalloped eyelet lace, wax-sealed letters, candy-heart keys & doily halo.'),
  seasonalPack('lunar', 'Lantern Festival', 'Red silk palace lanterns, gilded dragon clouds, lacquer keys & jade seals.'),
  seasonalPack('spring', 'Cherry Blossom Festival', 'Flowing sakura boughs, butterflies, pressed-flower herbarium & porcelain keys.'),

  // Curated Gazette multi-piece collections
  {
    id: 'typewriter',
    name: 'Typewriter Desk',
    tagline: 'Archive stock, round mechanical keys & ruled paper.',
    items: ['theme:archive', 'frame:typewriter', 'tiles:typewriter', 'keys:typewriter', 'paper:ruled'],
    discountPct: 15,
  },
  {
    id: 'airmail',
    name: 'Airmail Edition',
    tagline: 'Broadsheet stock, postmark ring & par-avion stripes.',
    items: ['theme:broadsheet', 'frame:postmark', 'banner:stamps', 'paper:airmail'],
    discountPct: 15,
  },
  {
    id: 'botanical',
    name: 'Pressed Herbarium',
    tagline: 'Sage parchment, pressed florals & woven linen.',
    items: ['theme:herbarium', 'frame:botanical', 'banner:botanical', 'paper:linen'],
    discountPct: 15,
  },
  {
    id: 'gilt',
    name: 'Gilt Press',
    tagline: 'Ranked championship gold, star chart & diamond prism.',
    items: ['theme:gilt', 'frame:champion', 'banner:prism', 'paper:constellation', 'ink:gilt'],
  },
  {
    id: 'teamo',
    name: 'Te amo',
    tagline: 'Secret rose-and-amber letterpress collection.',
    items: ['theme:teamo', 'banner:hearts', 'frame:hearts', 'tiles:teamo', 'keys:teamo'],
    secret: true,
  },
  {
    id: 'alitomago',
    name: 'Alito el Mago',
    tagline: 'Secret alebrije desert mirage: neon Sierra Madre mountains, glowing cactus blooms & a lowkey mystic crest.',
    items: ['theme:alitomago', 'banner:alitomago', 'frame:alitomago', 'paper:alitomago', 'keys:alitomago', 'tiles:alitomago'],
    secret: true,
  },
];

export const PACK_BY_ID = new Map(PACKS.map((p) => [p.id, p]));

const FREE_SET = new Set(FREE_ITEMS);

export interface PackStatus {
  items: CatalogItem[];
  ownedItems: CatalogItem[];
  missingItems: CatalogItem[];
  buyableMissing: CatalogItem[];
  lockedMissing: CatalogItem[];
  rawPrice: number;
  bundlePrice: number;
  savedCoins: number;
  complete: boolean;
}

export function evaluatePack(pack: StylePack, ownedIds?: readonly string[] | null): PackStatus {
  const ownedSet = new Set(ownedIds ?? []);
  const items = pack.items
    .map((id) => CATALOG_BY_ID.get(id))
    .filter((i): i is CatalogItem => Boolean(i));

  const ownedItems: CatalogItem[] = [];
  const missingItems: CatalogItem[] = [];
  for (const item of items) {
    if (FREE_SET.has(item.id) || ownedSet.has(item.id)) ownedItems.push(item);
    else missingItems.push(item);
  }

  const buyableMissing = missingItems.filter((i) => Boolean(i.price));
  const lockedMissing = missingItems.filter((i) => !i.price);

  const rawPrice = buyableMissing.reduce((sum, i) => sum + (i.price ?? 0), 0);
  const discount = pack.discountPct && buyableMissing.length >= 2 ? pack.discountPct : 0;
  const bundlePrice = discount
    ? Math.max(10, Math.round((rawPrice * (100 - discount)) / 100 / 10) * 10)
    : rawPrice;

  return {
    items,
    ownedItems,
    missingItems,
    buyableMissing,
    lockedMissing,
    rawPrice,
    bundlePrice,
    savedCoins: Math.max(0, rawPrice - bundlePrice),
    complete: missingItems.length === 0 && items.length > 0,
  };
}
