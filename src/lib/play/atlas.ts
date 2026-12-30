/**
 * Atlas Spin — Plain 2-color cartoony globe geography game (pure TypeScript).
 * Two modes on a blank borderless globe:
 *   - `spot`:     Drop a pin on the named country. Inside border = 1,000 pts!
 *                 Inside the Capital Zone = +150 pts bonus (★ CAPITAL HIT!).
 *   - `capitals`: Globe spins to highlight just one country. Name its capital
 *                 (4 Choices or Type It).
 */
import atlasJson from './atlas-globe.json';
import { rng } from './engine';
import {
  COUNTRIES,
  COUNTRY_BY_CODE,
  haversineKm,
  matchesCapitalName,
  type CountryEntry,
  type GeoRegion,
} from './geo';
import { OUTLINE_EXCLUDED_CODES } from './outline';
import type { BotLevel } from './modes';

export type GlobePos = [number, number]; // [lon, lat]
export type GlobeRing = GlobePos[];

export interface AtlasGlobeData {
  land: GlobeRing[];
  countries: Record<string, GlobeRing[]>;
}

export const ATLAS_GLOBE = atlasJson as unknown as AtlasGlobeData;

export type AtlasMode = 'spot' | 'capitals';
export type AtlasInputMode = 'choices' | 'type';
import {
  ATLAS_REGIONS,
  ATLAS_RULES,
  type AtlasRegionFilter,
} from './options';
export { ATLAS_REGIONS, ATLAS_RULES, type AtlasRegionFilter };

export const ATLAS_CAPITAL_BONUS = 150;
export const ATLAS_SPOT_MAX = 1000;

/** Countries with both clean globe geometry and verified capital coordinates. */
export const ATLAS_COUNTRIES: CountryEntry[] = COUNTRIES.filter(
  (c) =>
    !OUTLINE_EXCLUDED_CODES.has(c.code) &&
    Boolean(ATLAS_GLOBE.countries[c.code]?.length) &&
    typeof c.capitalLat === 'number' &&
    typeof c.capitalLon === 'number'
);

export interface AtlasSetup {
  mode: AtlasMode;
  region: AtlasRegionFilter;
  inputMode: AtlasInputMode;
  count: number;
}

export interface AtlasSpotRoundLog {
  code: string;
  pinLat: number;
  pinLon: number;
  inside: boolean;
  borderKm: number;
  capitalKm: number;
  capitalHit: boolean;
  basePoints: number;
  capitalBonus: number;
  points: number;
}

export interface AtlasCapitalRoundLog {
  code: string;
  guess: string;
  correct: boolean;
  elapsedMs: number;
  points: number;
}

export interface AtlasRoundLog {
  code: string;
  points: number;
  spot?: AtlasSpotRoundLog;
  capital?: AtlasCapitalRoundLog;
}

export function cleanAtlasSetup(raw: unknown): AtlasSetup {
  const o = raw && typeof raw === 'object' ? (raw as Partial<AtlasSetup>) : {};
  const mode: AtlasMode = o.mode === 'capitals' ? 'capitals' : 'spot';
  const region: AtlasRegionFilter = (ATLAS_REGIONS as readonly string[]).includes(o.region ?? '')
    ? (o.region as AtlasRegionFilter)
    : 'World';
  const inputMode: AtlasInputMode = o.inputMode === 'type' ? 'type' : 'choices';
  const cnt = Math.round(Number(o.count ?? 5));
  const count = Math.min(cnt === 3 || cnt === 8 ? cnt : 5, poolForAtlasRegion(region).length);
  return { mode, region, inputMode, count };
}

export function poolForAtlasRegion(region: AtlasRegionFilter): CountryEntry[] {
  if (region === 'World') return ATLAS_COUNTRIES;
  return ATLAS_COUNTRIES.filter((c) => c.region === region);
}

function seededShuffle<T>(items: T[], r: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildAtlasDeck(seed: string, region: AtlasRegionFilter, count: number): CountryEntry[] {
  const pool = poolForAtlasRegion(region);
  const r = rng(`atlas:${seed}:${region}`);
  const tier1 = seededShuffle(pool.filter((c) => c.tier === 1), r);
  const tier2 = seededShuffle(pool.filter((c) => c.tier === 2), r);
  const tier3 = seededShuffle(pool.filter((c) => c.tier === 3), r);

  const ordered: CountryEntry[] = [];
  const take = (arr: CountryEntry[], n: number) => {
    for (let i = 0; i < n && arr.length; i++) ordered.push(arr.shift()!);
  };
  take(tier1, Math.ceil(count * 0.55));
  take(tier2, Math.ceil(count * 0.3));
  ordered.push(...seededShuffle([...tier1, ...tier2, ...tier3], r));
  return ordered.slice(0, Math.min(count, pool.length));
}

export function dailyAtlasDeck(dateStr: string): CountryEntry[] {
  return buildAtlasDeck(`atlas-daily:${dateStr}`, 'World', 5);
}

/* ── Spherical geometry & polygon hit-testing ────────────────────────────── */

function unwrapRingLon(ring: GlobeRing, refLon: number): GlobeRing {
  return ring.map(([lon, lat]) => {
    let x = lon;
    while (x - refLon > 180) x -= 360;
    while (x - refLon < -180) x += 360;
    return [x, lat];
  });
}

/** Ray-casting point-in-ring test in antimeridian-safe unwrapped lon/lat space. */
export function pointInRing(lat: number, lon: number, ring: GlobeRing): boolean {
  if (ring.length < 3) return false;
  const pts = unwrapRingLon(ring, lon);
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];
    const intersect = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pointInCountry(lat: number, lon: number, code: string): boolean {
  const rings = ATLAS_GLOBE.countries[code];
  if (!rings?.length) return false;
  return rings.some((ring) => pointInRing(lat, lon, ring));
}

function closestPointOnSegmentKm(
  lat: number,
  lon: number,
  a: GlobePos,
  b: GlobePos
): number {
  const cosLat = Math.max(0.15, Math.cos((lat * Math.PI) / 180));
  const px = 0;
  const py = 0;
  let alon = a[0] - lon;
  let blon = b[0] - lon;
  if (alon > 180) alon -= 360;
  if (alon < -180) alon += 360;
  if (blon - alon > 180) blon -= 360;
  if (blon - alon < -180) blon += 360;

  const ax = alon * cosLat;
  const ay = a[1] - lat;
  const bx = blon * cosLat;
  const by = b[1] - lat;
  const dx = bx - ax;
  const dy = by - ay;
  const denom = dx * dx + dy * dy;
  const t = denom > 1e-9 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / denom)) : 0;
  const cLon = lon + (ax + t * dx) / cosLat;
  const cLat = lat + (ay + t * dy);
  return haversineKm(lat, lon, cLat, cLon);
}

/** Distance in km from a pin to the country's nearest border (0 if inside). */
export function distanceToCountryBorderKm(lat: number, lon: number, code: string): number {
  const rings = ATLAS_GLOBE.countries[code];
  if (!rings?.length) {
    const c = COUNTRY_BY_CODE.get(code);
    return c ? haversineKm(lat, lon, c.lat, c.lon) : 10_000;
  }
  if (rings.some((r) => pointInRing(lat, lon, r))) return 0;

  let best = Infinity;
  for (const ring of rings) {
    for (let i = 0; i < ring.length - 1; i++) {
      const d = closestPointOnSegmentKm(lat, lon, ring[i], ring[i + 1]);
      if (d < best) best = d;
    }
  }
  return Math.round(best);
}

/**
 * Country-size-aware capital hit radius (clamped 55–140 km) so huge nations
 * reward genuine capital aiming and compact nations still feel fair & crisp.
 */
export function capitalHitRadiusKm(code: string): number {
  const rings = ATLAS_GLOBE.countries[code];
  if (!rings?.length) return 90;
  const main = rings[0];
  let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity;
  const refLon = main[0][0];
  for (const [lon, lat] of unwrapRingLon(main, refLon)) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
  }
  const latKm = (maxLat - minLat) * 111;
  const lonKm = (maxLon - minLon) * 111 * Math.max(0.2, Math.cos(((minLat + maxLat) / 2) * (Math.PI / 180)));
  const spanKm = Math.hypot(latKm, lonKm);
  return Math.round(Math.max(55, Math.min(140, spanKm * 0.085)));
}

export function countryFocusView(code: string): { lon: number; lat: number; zoom: number } {
  const c = COUNTRY_BY_CODE.get(code);
  const rings = ATLAS_GLOBE.countries[code];
  if (!rings?.length) {
    return { lon: c?.lon ?? 0, lat: c?.lat ?? 20, zoom: 1.6 };
  }
  const refLon = c?.lon ?? rings[0][0][0];
  let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity;
  for (const ring of rings) {
    for (const [lon, lat] of unwrapRingLon(ring, refLon)) {
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
    }
  }
  const span = Math.max(maxLat - minLat, (maxLon - minLon) * Math.max(0.3, Math.cos(((minLat + maxLat) / 2) * (Math.PI / 180))));
  const zoom = Math.max(1.05, Math.min(3.8, 56 / Math.max(10, span)));
  let centerLon = (minLon + maxLon) / 2;
  while (centerLon > 180) centerLon -= 360;
  while (centerLon < -180) centerLon += 360;
  return { lon: centerLon, lat: (minLat + maxLat) / 2, zoom };
}

export function regionFocusView(region: AtlasRegionFilter): { lon: number; lat: number; zoom: number } {
  switch (region) {
    case 'Europe':
      return { lon: 14, lat: 51, zoom: 1.85 };
    case 'Americas':
      return { lon: -74, lat: 8, zoom: 1.05 };
    case 'Asia':
      return { lon: 92, lat: 30, zoom: 1.15 };
    case 'Africa':
      return { lon: 18, lat: 4, zoom: 1.15 };
    case 'Oceania':
      return { lon: 142, lat: -26, zoom: 1.45 };
    default:
      return { lon: 10, lat: 20, zoom: 1.0 };
  }
}

export function evaluateAtlasSpot(pinLat: number, pinLon: number, target: CountryEntry): AtlasSpotRoundLog {
  const safeLat = Math.max(-89.9, Math.min(89.9, Number.isFinite(pinLat) ? pinLat : 0));
  let safeLon = Number.isFinite(pinLon) ? pinLon : 0;
  if (Math.abs(safeLon) > 180) safeLon = ((safeLon % 360 + 540) % 360) - 180;

  const capLat = target.capitalLat ?? target.lat;
  const capLon = target.capitalLon ?? target.lon;
  const capitalKm = haversineKm(safeLat, safeLon, capLat, capLon);
  const radius = capitalHitRadiusKm(target.code);
  // Simplified coastlines can omit a capital (e.g. Copenhagen). Honour precise
  // pins within 5 km of a known capital even when its polygon misses the city.
  const inside = pointInCountry(safeLat, safeLon, target.code) ||
    (target.capitalLat != null && target.capitalLon != null && capitalKm <= 5);
  const borderKm = inside ? 0 : distanceToCountryBorderKm(safeLat, safeLon, target.code);
  const capitalHit = inside && capitalKm <= radius;

  const basePoints = inside
    ? ATLAS_SPOT_MAX
    : borderKm < 120
      ? Math.max(880, Math.round(960 - borderKm * 0.6))
      : Math.max(0, Math.round(920 * Math.exp(-borderKm / 1150)));
  const capitalBonus = capitalHit ? ATLAS_CAPITAL_BONUS : 0;

  return {
    code: target.code,
    pinLat: Math.round(safeLat * 100) / 100,
    pinLon: Math.round(safeLon * 100) / 100,
    inside,
    borderKm,
    capitalKm,
    capitalHit,
    basePoints,
    capitalBonus,
    points: basePoints + capitalBonus,
  };
}

export function evaluateAtlasCapital(
  rawGuess: string,
  target: CountryEntry,
  inputMode: AtlasInputMode,
  elapsedMs: number,
  streakBefore: number
): AtlasCapitalRoundLog {
  const clean = rawGuess.trim();
  const correct = matchesCapitalName(clean, target);
  if (!correct) {
    return { code: target.code, guess: clean, correct: false, elapsedMs: Math.round(elapsedMs), points: 0 };
  }
  const base = inputMode === 'type' ? 150 : 100;
  const clamped = Math.max(0, Math.min(10_000, elapsedMs));
  const speedBonus = Math.round(((10_000 - clamped) / 10_000) * 100);
  const streakBonus = Math.min(streakBefore, 5) * 20;
  return {
    code: target.code,
    guess: target.commonCapital ?? target.capital,
    correct: true,
    elapsedMs: Math.round(elapsedMs),
    points: base + speedBonus + streakBonus,
  };
}

export function capitalChoicesFor(target: CountryEntry, seed: string, index: number): string[] {
  const label = (c: CountryEntry) => c.commonCapital?.split('/')[0]?.trim() || c.capital;
  const targetLabel = label(target);
  const r = rng(`atlas-cap:${seed}:${index}:${target.code}`);
  const picked: string[] = [targetLabel];
  const seen = new Set<string>([targetLabel.toLowerCase()]);

  const sameRegion = seededShuffle(
    COUNTRIES.filter((c) => c.code !== target.code && c.region === target.region),
    r
  );
  for (const c of sameRegion) {
    const cap = label(c);
    if (seen.has(cap.toLowerCase())) continue;
    picked.push(cap);
    seen.add(cap.toLowerCase());
    if (picked.length >= 4) break;
  }

  const world = seededShuffle(COUNTRIES.filter((c) => c.code !== target.code), r);
  for (const c of world) {
    if (picked.length >= 4) break;
    const cap = label(c);
    if (seen.has(cap.toLowerCase())) continue;
    picked.push(cap);
    seen.add(cap.toLowerCase());
  }

  return seededShuffle(picked, r);
}

export function botAtlasRun(
  seed: string,
  setup: AtlasSetup,
  level: BotLevel
): { score: number; steps: { at: number; code: string; points: number }[] } {
  const deck = buildAtlasDeck(seed, setup.region, setup.count);
  const r = rng(`atlas-bot:${seed}:${level}:${setup.mode}`);
  let score = 0;
  let streak = 0;
  let at = 0;
  const steps: { at: number; code: string; points: number }[] = [];

  for (const c of deck) {
    const dt = Math.round(
      (level === 'easy' ? 7500 : level === 'steady' ? 5200 : 3400) * (0.75 + r() * 0.6)
    );
    at += dt;
    let pts = 0;
    if (setup.mode === 'spot') {
      const hitProb = level === 'easy' ? 0.35 : level === 'steady' ? 0.6 : 0.85;
      if (r() < hitProb) {
        const capHit = r() < (level === 'sharp' ? 0.28 : level === 'steady' ? 0.14 : 0.05);
        pts = ATLAS_SPOT_MAX + (capHit ? ATLAS_CAPITAL_BONUS : 0);
      } else {
        const km = Math.round((level === 'easy' ? 1400 : level === 'steady' ? 700 : 280) * (0.6 + r()));
        pts = Math.round(920 * Math.exp(-km / 1150));
      }
    } else {
      const acc = level === 'easy' ? 0.52 : level === 'steady' ? 0.72 : 0.9;
      const correct = r() < acc;
      const res = evaluateAtlasCapital(
        correct ? c.capital : '—',
        c,
        setup.inputMode,
        dt,
        streak
      );
      pts = res.points;
      streak = correct ? streak + 1 : 0;
    }
    score += pts;
    steps.push({ at, code: c.code, points: pts });
  }

  return { score, steps };
}
