import fs from 'node:fs';
import path from 'node:path';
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

const VIEW_W = 240;
const VIEW_H = 200;
const PAD = 14;
const MAX_DEG_DIST = 18;
const DP_EPS = 0.75;

function bboxOfRing(ring: Ring) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of ring) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

function ringArea(ring: Ring): number {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[i + 1];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

function bboxDistance(a: ReturnType<typeof bboxOfRing>, b: ReturnType<typeof bboxOfRing>): number {
  const dx = Math.max(0, a.minX - b.maxX, b.minX - a.maxX);
  const dy = Math.max(0, a.minY - b.maxY, b.minY - a.maxY);
  return Math.hypot(dx, dy);
}

function perpDist(p: Pos, a: Pos, b: Pos): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  if (dx === 0 && dy === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function simplifyDP(points: Pos[], eps: number): Pos[] {
  if (points.length <= 4) return points;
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

function main() {
  const topoPath = path.join(process.cwd(), 'node_modules/world-atlas/countries-10m.json');
  const topo = JSON.parse(fs.readFileSync(topoPath, 'utf8'));
  const fc = feature(topo, topo.objects.countries) as unknown as { features: GeoFeature[] };

  // Merge all features sharing the same numeric ID (e.g. Australia '036' appears twice in world-atlas!).
  const byNumeric = new Map<string, GeoFeature[]>();
  for (const f of fc.features) {
    if (f.id === undefined || f.id === null) continue;
    const key = String(f.id).padStart(3, '0');
    const list = byNumeric.get(key) ?? [];
    list.push(f);
    byNumeric.set(key, list);
  }

  const out: Record<string, string> = {};

  for (const country of COUNTRIES) {
    const feats = byNumeric.get(country.numericId);
    if (!feats?.length) continue;

    const rawPolys: Poly[] = [];
    for (const feat of feats) {
      if (!feat.geometry) continue;
      if (feat.geometry.type === 'Polygon') {
        rawPolys.push(feat.geometry.coordinates as Poly);
      } else {
        rawPolys.push(...(feat.geometry.coordinates as Poly[]));
      }
    }

    if (!rawPolys.length) continue;

    // Antimeridian check: if feature spans >140 and <-140, unwrap negative longitudes by +360.
    let hasEast = false;
    let hasWest = false;
    for (const poly of rawPolys) {
      for (const ring of poly) {
        for (const [lon] of ring) {
          if (lon > 140) hasEast = true;
          if (lon < -140) hasWest = true;
        }
      }
    }
    const unwrap = hasEast && hasWest;
    const unwrappedPolys: Poly[] = rawPolys.map((poly) =>
      poly.map((ring) => ring.map(([lon, lat]) => [unwrap && lon < 0 ? lon + 360 : lon, lat] as Pos))
    );

    // Filter out distant overseas territories (keep mainland + nearby islands within 18 deg).
    const annotated = unwrappedPolys
      .filter((poly) => poly[0] && poly[0].length >= 4)
      .map((poly) => ({
        poly,
        area: ringArea(poly[0]),
        bbox: bboxOfRing(poly[0]),
      }))
      .sort((a, b) => b.area - a.area);

    if (!annotated.length) continue;
    const mainBbox = annotated[0].bbox;
    // For US, keep contiguous mainland only so silhouette is iconic & unmistakable (no Alaska/Hawaii gap).
    const maxDist = country.code === 'US' ? 4 : MAX_DEG_DIST;
    const kept = annotated.filter((item, idx) => idx === 0 || bboxDistance(item.bbox, mainBbox) <= maxDist);

    // Determine latitude range for cosine-latitude aspect-preserving projection.
    let minLat = Infinity, maxLat = -Infinity;
    for (const item of kept) {
      if (item.bbox.minY < minLat) minLat = item.bbox.minY;
      if (item.bbox.maxY > maxLat) maxLat = item.bbox.maxY;
    }
    const midLat = (minLat + maxLat) / 2;
    const cosLat = Math.max(0.2, Math.cos((midLat * Math.PI) / 180));

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const projectedPolys = kept.map(({ poly }) =>
      poly.map((ring) =>
        ring.map(([lon, lat]) => {
          const x = lon * cosLat;
          const y = -lat;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          return [x, y] as Pos;
        })
      )
    );

    const w = Math.max(0.0001, maxX - minX);
    const h = Math.max(0.0001, maxY - minY);
    const scale = Math.min((VIEW_W - PAD * 2) / w, (VIEW_H - PAD * 2) / h);
    const offsetX = (VIEW_W - w * scale) / 2;
    const offsetY = (VIEW_H - h * scale) / 2;

    const parts: string[] = [];
    for (const poly of projectedPolys) {
      for (const ring of poly) {
        const fitted = ring.map(([x, y]) => [offsetX + (x - minX) * scale, offsetY + (y - minY) * scale] as Pos);
        const simp = simplifyDP(fitted, DP_EPS);
        if (simp.length < 4) continue;
        // Skip tiny speck islands < 2px wide and tall.
        const bb = bboxOfRing(simp);
        if (bb.maxX - bb.minX < 2.2 && bb.maxY - bb.minY < 2.2 && parts.length > 0) continue;
        const cmds = simp.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
        parts.push(`${cmds.join('')}Z`);
      }
    }

    if (!parts.length) continue;
    const d = parts.join('');
    if (d.includes('NaN') || d.includes('Infinity')) {
      throw new Error(`Invalid number in SVG path for ${country.code}`);
    }
    out[country.code] = d;
  }

  const outPath = path.join(process.cwd(), 'src/lib/play/country-outlines.json');
  const json = JSON.stringify(out);
  fs.writeFileSync(outPath, json, 'utf8');

  const count = Object.keys(out).length;
  const sizeKb = (Buffer.byteLength(json, 'utf8') / 1024).toFixed(1);
  console.log(`Generated ${count} country outlines -> ${outPath} (${sizeKb} KB)`);

  const iconic = ['US', 'FR', 'IT', 'JP', 'BR', 'AU', 'GB', 'DE', 'GR', 'NO', 'CL', 'IN', 'EG', 'ZA'];
  const missingIconic = iconic.filter((c) => !out[c]);
  if (missingIconic.length > 0) {
    throw new Error(`Missing iconic outlines: ${missingIconic.join(', ')}`);
  }
  for (const code of iconic) {
    const cmds = (out[code].match(/[MLZ]/g) || []).length;
    if (cmds < 25) {
      throw new Error(`Iconic outline ${code} has too few commands: ${cmds}`);
    }
    if (code === 'AU' && cmds < 100) {
      throw new Error(`Australia outline looks broken (${cmds} commands)`);
    }
  }
  console.log('Iconic vertex check passed. AU commands:', (out['AU'].match(/[MLZ]/g) || []).length);
  if (count < 100) {
    throw new Error(`Expected >= 100 outlines, got ${count}`);
  }
}

main();
