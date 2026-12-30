/**
 * Builds compact borderless cartoony globe geometry from world-atlas:
 *   - `land`: plain 2-color landmass rings from land-110m.json (ZERO country borders!)
 *   - `countries`: per-country polygon rings from countries-50m.json for exact
 *     point-in-polygon scoring, nearest-border distance, and reveal highlights.
 *
 * Critical guarantees for d3-geo spherical rendering:
 *   1. Never unwraps rings that span the prime meridian (0° lon), preventing giant chords
 *      across Eurasia/Africa and Antarctica.
 *   2. Enforces spherical clockwise exterior winding (`0 < geoArea < 2 * Math.PI`) on every
 *      single ring so continents and oceans never invert at any rotation or zoom.
 *   3. Merges duplicate numeric IDs (e.g. Australia '036') so no mainland polygon is dropped.
 */
import fs from 'node:fs';
import path from 'node:path';
import { geoArea } from 'd3-geo';
import { feature } from 'topojson-client';

import { COUNTRIES } from '../src/lib/play/geo';

type Pos = [number, number];
type Ring = Pos[];
type Poly = Ring[];

interface GeoFeature {
  id?: string | number;
  geometry?: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: Poly | Poly[];
  } | null;
}

const DP_EPS_COUNTRY = 0.22;

function ringArea2D(ring: Ring): number {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[i + 1];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

function perpDist(p: Pos, a: Pos, b: Pos): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  if (dx === 0 && dy === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function simplifyDP(points: Pos[], eps: number): Pos[] {
  if (points.length <= 5) return points;
  let maxDist = 0;
  let index = 0;
  const end = points.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpDist(points[i], points[0], points[end]);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > eps) {
    const left = simplifyDP(points.slice(0, index + 1), eps);
    const right = simplifyDP(points.slice(index), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[end]];
}

function roundRing(ring: Pos[]): Pos[] {
  const out: Pos[] = [];
  for (const [lon, lat] of ring) {
    const x = Math.round(lon * 10) / 10;
    const y = Math.round(lat * 10) / 10;
    const prev = out[out.length - 1];
    if (!prev || prev[0] !== x || prev[1] !== y) out.push([x, y]);
  }
  if (out.length >= 3) {
    const first = out[0];
    const last = out[out.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) out.push([first[0], first[1]]);
  }
  return out;
}

/**
 * Ensures exterior ring winding matches d3-geo's spherical convention:
 * `0 < geoArea(polygon) < 2 * Math.PI`. If larger than a hemisphere, reverses it.
 */
function ensureSphericalClockwise(ring: Ring): Ring | null {
  if (ring.length < 4) return null;
  let out = ring;
  let area = geoArea({ type: 'Polygon', coordinates: [out] });
  if (!Number.isFinite(area) || area <= 1e-6) return null;
  if (area > Math.PI * 2) {
    out = [...out].reverse();
    area = geoArea({ type: 'Polygon', coordinates: [out] });
  }
  if (!Number.isFinite(area) || area <= 1e-6 || area > Math.PI * 2) return null;
  return out;
}

/** Checks if a ring actually crosses ±180° (far from 0° prime meridian). */
function crossesOnlyAntimeridian(ring: Ring): boolean {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minAbsLon = Infinity;
  for (const [lon] of ring) {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    const abs = Math.abs(lon);
    if (abs < minAbsLon) minAbsLon = abs;
  }
  return maxLon - minLon > 180 && minAbsLon > 40;
}

function cleanLandRing(ring: Ring): Ring | null {
  if (ring.length < 4) return null;
  // Keep land-110m outer rings directly (only rounding + dedup) so Eurasia, Africa & Antarctica
  // stay 100% artifact-free across the prime meridian, antimeridian, and South Pole.
  const rounded = roundRing(ring);
  return ensureSphericalClockwise(rounded);
}

function cleanCountryRing(ring: Ring, eps: number, minArea: number): Ring | null {
  if (ring.length < 4) return null;
  if (ringArea2D(ring) < minArea) return null;
  const unwrap = crossesOnlyAntimeridian(ring);
  const work: Pos[] = unwrap ? ring.map(([lon, lat]) => [lon < 0 ? lon + 360 : lon, lat]) : ring;
  const simp = simplifyDP(work, eps);
  if (simp.length < 4) return null;
  const rewrapped: Pos[] = unwrap
    ? simp.map(([lon, lat]) => [lon > 180 ? lon - 360 : lon, lat])
    : simp;
  const rounded = roundRing(rewrapped);
  return ensureSphericalClockwise(rounded);
}

function main() {
  // 1. Plain borderless landmasses from land-110m.json
  const landTopoPath = path.join(process.cwd(), 'node_modules/world-atlas/land-110m.json');
  const landTopo = JSON.parse(fs.readFileSync(landTopoPath, 'utf8'));
  const landFc = feature(landTopo, landTopo.objects.land) as unknown as { features: GeoFeature[] };

  const land: Ring[] = [];
  for (const f of landFc.features) {
    if (!f.geometry) continue;
    const polys: Poly[] =
      f.geometry.type === 'Polygon'
        ? [f.geometry.coordinates as Poly]
        : (f.geometry.coordinates as Poly[]);
    for (const poly of polys) {
      const outer = poly[0];
      if (!outer) continue;
      if (ringArea2D(outer) < 0.25) continue;
      const cleaned = cleanLandRing(outer);
      if (cleaned) land.push(cleaned);
    }
  }

  // 2. Per-country outer rings from countries-50m.json (with duplicate numeric ID merging!)
  const countryTopoPath = path.join(process.cwd(), 'node_modules/world-atlas/countries-50m.json');
  const countryTopo = JSON.parse(fs.readFileSync(countryTopoPath, 'utf8'));
  const countryFc = feature(countryTopo, countryTopo.objects.countries) as unknown as { features: GeoFeature[] };

  const byNumeric = new Map<string, GeoFeature[]>();
  for (const f of countryFc.features) {
    if (f.id === undefined || f.id === null) continue;
    const key = String(f.id).padStart(3, '0');
    const list = byNumeric.get(key) ?? [];
    list.push(f);
    byNumeric.set(key, list);
  }

  const countries: Record<string, Ring[]> = {};
  for (const c of COUNTRIES) {
    const feats = byNumeric.get(c.numericId);
    if (!feats?.length) continue;
    const rawPolys: Poly[] = [];
    for (const f of feats) {
      if (!f.geometry) continue;
      if (f.geometry.type === 'Polygon') rawPolys.push(f.geometry.coordinates as Poly);
      else rawPolys.push(...(f.geometry.coordinates as Poly[]));
    }
    const annotated = rawPolys
      .filter((p) => p[0] && p[0].length >= 4)
      .map((p) => ({ outer: p[0], area: ringArea2D(p[0]) }))
      .sort((a, b) => b.area - a.area);
    if (!annotated.length) continue;

    // Keep mainland + major islands (up to 10 largest polygons per country)
    const rings: Ring[] = [];
    for (let i = 0; i < annotated.length && rings.length < 10; i++) {
      const item = annotated[i];
      if (i > 0 && item.area < 0.15) continue;
      const cleaned = cleanCountryRing(item.outer, DP_EPS_COUNTRY, i === 0 ? 0 : 0.15);
      if (cleaned) rings.push(cleaned);
    }
    if (rings.length > 0) countries[c.code] = rings;
  }

  const outPath = path.join(process.cwd(), 'src/lib/play/atlas-globe.json');
  const payload = JSON.stringify({ land, countries });
  fs.writeFileSync(outPath, payload, 'utf8');

  const sizeKb = (Buffer.byteLength(payload, 'utf8') / 1024).toFixed(1);
  console.log(
    `Generated atlas-globe.json: ${land.length} land rings, ${Object.keys(countries).length} countries (${sizeKb} KB)`
  );
  if (!countries['AU'] || countries['AU'][0].length < 25) {
    throw new Error('Australia globe polygon looks broken!');
  }
  const maxLandArea = Math.max(...land.map((r) => geoArea({ type: 'Polygon', coordinates: [r] })));
  if (maxLandArea >= Math.PI * 2) {
    throw new Error(`Inverted land ring detected! maxArea=${maxLandArea}`);
  }
  console.log(`Max land ring spherical area: ${maxLandArea.toFixed(4)} sr (< ${(Math.PI * 2).toFixed(4)})`);
}

main();
