'use client';

import { useCallback, useEffect, useRef } from 'react';
import { geoDistance, geoGraticule10, geoOrthographic, geoPath, type GeoPermissibleObjects } from 'd3-geo';
import { Minus, Plus, RotateCcw } from 'lucide-react';

import { ATLAS_GLOBE } from '@/lib/play/atlas';
import { cn } from '@/lib/utils';

export interface GlobePin {
  lat: number;
  lon: number;
  label?: string;
  color?: 'tomato' | 'cobalt' | 'pink' | 'sun' | 'kelly' | 'ink';
  isMe?: boolean;
}

export interface GlobeCapitalStar {
  lat: number;
  lon: number;
  name: string;
  pulse?: boolean;
}

export interface GlobeHighlight {
  code: string;
  fill?: 'kelly' | 'tomato' | 'sun' | 'cobalt' | 'pink';
}

export interface GlobeArc {
  fromLat: number;
  fromLon: number;
  toLat: number;
  toLon: number;
  color?: 'tomato' | 'cobalt' | 'pink' | 'ink';
}

/** Pre-built GeoJSON structures for exact d3-geo spherical clipping. */
const LAND_GEO: GeoPermissibleObjects = {
  type: 'FeatureCollection',
  features: ATLAS_GLOBE.land.map((ring) => ({
    type: 'Feature',
    properties: {},
    geometry: { type: 'Polygon', coordinates: [ring] },
  })),
};

const GRATICULE_GEO: GeoPermissibleObjects = geoGraticule10();
const COUNTRY_GEO_CACHE = new Map<string, GeoPermissibleObjects>();

function getCountryGeo(code: string): GeoPermissibleObjects | null {
  const cached = COUNTRY_GEO_CACHE.get(code);
  if (cached) return cached;
  const rings = ATLAS_GLOBE.countries[code];
  if (!rings?.length) return null;
  const geo: GeoPermissibleObjects = {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'MultiPolygon',
      coordinates: rings.map((r) => [r]),
    },
  };
  COUNTRY_GEO_CACHE.set(code, geo);
  return geo;
}

function hslToken(styles: CSSStyleDeclaration, name: string, fallback: string): string {
  const raw = styles.getPropertyValue(name).trim();
  if (!raw) return fallback;
  return raw.startsWith('#') || raw.startsWith('rgb') || raw.startsWith('hsl') ? raw : `hsl(${raw})`;
}

function clampLat(lat: number): number {
  return Math.max(-80, Math.min(80, lat));
}

function wrapLon(lon: number): number {
  let x = lon;
  while (x > 180) x -= 360;
  while (x < -180) x += 360;
  return x;
}

function shortestLonDelta(from: number, to: number): number {
  let d = to - from;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

export function CartoonyGlobe({
  pins = [],
  capitalStar = null,
  highlight = null,
  arcs = [],
  focus = null,
  interactive = true,
  onPick,
  className,
}: {
  pins?: GlobePin[];
  capitalStar?: GlobeCapitalStar | null;
  highlight?: GlobeHighlight | null;
  arcs?: GlobeArc[];
  /** Smoothly spins & zooms the globe when this target changes (keyed by lon/lat/zoom). */
  focus?: { lon: number; lat: number; zoom: number } | null;
  interactive?: boolean;
  onPick?: (lat: number, lon: number) => void;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const camRef = useRef({
    lon: focus?.lon ?? 10,
    lat: focus?.lat ?? 20,
    zoom: focus?.zoom ?? 1.05,
  });
  const velRef = useRef({ vLon: 0, vLat: 0 });
  const tweenRef = useRef<{
    startLon: number;
    startLat: number;
    startZoom: number;
    endLon: number;
    endLat: number;
    endZoom: number;
    t0: number;
    dur: number;
  } | null>(null);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastT: number;
    pinchDist: number | null;
    startZoom: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastT: 0,
    pinchDist: null,
    startZoom: 1,
  });
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const rafRef = useRef<number | null>(null);
  const propsRef = useRef({ pins, capitalStar, highlight, arcs, interactive, onPick });
  useEffect(() => {
    propsRef.current = { pins, capitalStar, highlight, arcs, interactive, onPick };
  });

  const renderFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    const cssW = Math.max(100, Math.round(rect.width));
    const cssH = Math.max(100, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const styles = getComputedStyle(document.documentElement);
    const ink = hslToken(styles, '--ink', '#18181b');
    const paper = hslToken(styles, '--paper-raised', '#fffdf7');
    const ocean = hslToken(styles, '--cobalt', '#2c64d8');
    const land = hslToken(styles, '--kelly', '#22a06b');
    const sun = hslToken(styles, '--sun', '#facc15');
    const tomato = hslToken(styles, '--tomato', '#ef4444');
    const pink = hslToken(styles, '--pink', '#ec4899');
    const colorOf = (key?: string) =>
      key === 'kelly'
        ? land
        : key === 'tomato'
          ? tomato
          : key === 'sun'
            ? sun
            : key === 'pink'
              ? pink
              : key === 'ink'
                ? ink
                : ocean;

    const { lon: rotLon, lat: rotLat, zoom } = camRef.current;
    const cx = cssW / 2;
    const cy = cssH / 2;
    const baseR = Math.min(cssW, cssH) * 0.45;
    const R = baseR * zoom;

    // Exact spherical orthographic projection clipped cleanly to the visible hemisphere.
    const projection = geoOrthographic()
      .clipAngle(90)
      .translate([cx, cy])
      .scale(R)
      .rotate([-rotLon, -rotLat])
      .precision(0.4);
    const path = geoPath(projection, ctx);

    // 1. Offset comic print shadow behind sphere
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx + 5, cy + 5, R, 0, Math.PI * 2);
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.16;
    ctx.fill();
    ctx.restore();

    // 2. Sphere clip & flat cartoony ocean (ZERO country borders, ZERO labels!)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = paper;
    ctx.fill();
    ctx.clip();

    // Crisp cartoony flat ocean tint
    ctx.fillStyle = ocean;
    ctx.globalAlpha = 0.24;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

    // Very subtle curved graticule lines for sense of spinning 3D ball
    ctx.beginPath();
    path(GRATICULE_GEO);
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.08;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 3. Plain 2-color borderless landmasses (nonzero fill + exact spherical clipping)
    ctx.beginPath();
    path(LAND_GEO);
    ctx.fillStyle = land;
    ctx.globalAlpha = 0.88;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = Math.max(1.2, Math.min(2.1, zoom * 1.05));
    ctx.strokeStyle = ink;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 4. Optional single-country highlight (for Capitals mode or Spot reveal!)
    const { highlight: hl, arcs: arcList, pins: pinList, capitalStar: star } = propsRef.current;
    if (hl) {
      const countryGeo = getCountryGeo(hl.code);
      if (countryGeo) {
        ctx.beginPath();
        path(countryGeo);
        ctx.fillStyle = colorOf(hl.fill ?? 'sun');
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = ink;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    }

    // 5. Optional dashed great-circle arcs (reveal mode)
    for (const arc of arcList) {
      ctx.save();
      ctx.beginPath();
      path({
        type: 'LineString',
        coordinates: [
          [arc.fromLon, arc.fromLat],
          [arc.toLon, arc.toLat],
        ],
      });
      ctx.strokeStyle = colorOf(arc.color ?? 'tomato');
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 5]);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // Subtle cartoon top-left specular crescent highlight
    ctx.beginPath();
    ctx.arc(cx - R * 0.28, cy - R * 0.3, R * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.1;
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.restore();

    // 6. Thick comic ink sphere outline
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = ink;
    ctx.stroke();

    const centerLonLat: [number, number] = [rotLon, rotLat];
    const maxVisibleRad = Math.PI / 2 + 0.02;

    // 7. Capital Star marker (with celebratory pulse ring when hit!)
    if (star && geoDistance([star.lon, star.lat], centerLonLat) <= maxVisibleRad) {
      const pt = projection([star.lon, star.lat]);
      if (pt) {
        const [px, py] = pt;
        if (star.pulse) {
          const phase = (performance.now() % 1100) / 1100;
          ctx.save();
          ctx.beginPath();
          ctx.arc(px, py, 10 + phase * 18, 0, Math.PI * 2);
          ctx.strokeStyle = sun;
          ctx.lineWidth = 3.5 * (1 - phase);
          ctx.globalAlpha = 1 - phase;
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.translate(px, py);
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const rad = i % 2 === 0 ? 10 : 4.6;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const sx = Math.cos(a) * rad;
          const sy = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fillStyle = sun;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = ink;
        ctx.stroke();

        const txt = `★ ${star.name}`;
        ctx.font = '800 11px system-ui, -apple-system, sans-serif';
        const tw = ctx.measureText(txt).width;
        const pw = tw + 12;
        const ph = 19;
        ctx.fillStyle = sun;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-pw / 2, 13, pw, ph, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#141414';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, 0, 22.8);
        ctx.restore();
      }
    }

    // 8. Pushpins
    for (const pin of pinList) {
      if (geoDistance([pin.lon, pin.lat], centerLonLat) > maxVisibleRad) continue;
      const pt = projection([pin.lon, pin.lat]);
      if (!pt) continue;
      const [px, py] = pt;
      const fill = colorOf(pin.color ?? 'tomato');
      ctx.save();
      ctx.translate(px, py);
      ctx.beginPath();
      ctx.ellipse(0, 1, 5, 2.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.28;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -14);
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -18, pin.isMe === false ? 7 : 8.5, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = ink;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-2.5, -20.5, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.7;
      ctx.fill();
      ctx.globalAlpha = 1;

      if (pin.label) {
        ctx.font = '800 10.5px system-ui, -apple-system, sans-serif';
        const tw = ctx.measureText(pin.label).width;
        const pw = tw + 10;
        const ph = 17;
        ctx.fillStyle = paper;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-pw / 2, -48, pw, ph, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pin.label, 0, -39.2);
      }
      ctx.restore();
    }
  }, []);

  const ensureLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    const tick = () => {
      rafRef.current = null;
      let keepGoing = false;
      const tw = tweenRef.current;
      if (tw) {
        const p = Math.min(1, (performance.now() - tw.t0) / tw.dur);
        const eased = 1 - Math.pow(1 - p, 3);
        camRef.current.lon = wrapLon(tw.startLon + shortestLonDelta(tw.startLon, tw.endLon) * eased);
        camRef.current.lat = clampLat(tw.startLat + (tw.endLat - tw.startLat) * eased);
        camRef.current.zoom = tw.startZoom + (tw.endZoom - tw.startZoom) * eased;
        if (p < 1) keepGoing = true;
        else tweenRef.current = null;
      } else if (!dragRef.current.active) {
        const { vLon, vLat } = velRef.current;
        if (Math.abs(vLon) > 0.02 || Math.abs(vLat) > 0.02) {
          camRef.current.lon = wrapLon(camRef.current.lon + vLon);
          camRef.current.lat = clampLat(camRef.current.lat + vLat);
          velRef.current.vLon *= 0.91;
          velRef.current.vLat *= 0.91;
          keepGoing = true;
        }
      }

      if (propsRef.current.capitalStar?.pulse) keepGoing = true;

      renderFrame();
      if (keepGoing) rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
  }, [renderFrame]);

  // Smoothly animate camera when `focus` changes.
  const focusKey = focus ? `${focus.lon.toFixed(1)},${focus.lat.toFixed(1)},${focus.zoom.toFixed(2)}` : '';
  useEffect(() => {
    if (!focus) return;
    tweenRef.current = {
      startLon: camRef.current.lon,
      startLat: camRef.current.lat,
      startZoom: camRef.current.zoom,
      endLon: wrapLon(focus.lon),
      endLat: clampLat(focus.lat),
      endZoom: Math.max(0.95, Math.min(4.2, focus.zoom)),
      t0: performance.now(),
      dur: 520,
    };
    velRef.current = { vLon: 0, vLat: 0 };
    ensureLoop();
  }, [focusKey, focus, ensureLoop]);

  // Redraw when pins, highlights, arcs, or theme change.
  useEffect(() => {
    ensureLoop();
  }, [pins, capitalStar, highlight, arcs, ensureLoop]);

  // Non-passive wheel listener so scroll-to-zoom zooms the globe without scrolling the page.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handleWheel = (e: WheelEvent) => {
      if (!propsRef.current.interactive) return;
      e.preventDefault();
      e.stopPropagation();
      tweenRef.current = null;
      velRef.current = { vLon: 0, vLat: 0 };
      const dy = Math.max(-120, Math.min(120, e.deltaY));
      const factor = Math.exp(-dy * 0.0022);
      camRef.current.zoom = Math.max(0.95, Math.min(4.2, camRef.current.zoom * factor));
      ensureLoop();
    };
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [ensureLoop]);

  // ResizeObserver & theme observer
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(() => renderFrame());
    ro.observe(wrap);
    const mo = new MutationObserver(() => renderFrame());
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    renderFrame();
    return () => {
      ro.disconnect();
      mo.disconnect();
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [renderFrame]);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!propsRef.current.interactive) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    tweenRef.current = null;
    velRef.current = { vLon: 0, vLat: 0 };

    if (pointersRef.current.size === 2) {
      const [a, b] = Array.from(pointersRef.current.values());
      dragRef.current.pinchDist = Math.hypot(b.x - a.x, b.y - a.y);
      dragRef.current.startZoom = camRef.current.zoom;
      dragRef.current.moved = true;
      return;
    }

    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lastT: performance.now(),
      pinchDist: null,
      startZoom: camRef.current.zoom,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && dragRef.current.pinchDist) {
      const [a, b] = Array.from(pointersRef.current.values());
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const ratio = dist / Math.max(10, dragRef.current.pinchDist);
      camRef.current.zoom = Math.max(0.95, Math.min(4.2, dragRef.current.startZoom * ratio));
      ensureLoop();
      return;
    }

    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    const total = Math.hypot(e.clientX - dragRef.current.startX, e.clientY - dragRef.current.startY);
    if (total > 6) dragRef.current.moved = true;

    const sens = 0.32 / Math.max(0.9, camRef.current.zoom);
    camRef.current.lon = wrapLon(camRef.current.lon - dx * sens);
    camRef.current.lat = clampLat(camRef.current.lat + dy * sens);
    const now = performance.now();
    const dt = Math.max(8, now - dragRef.current.lastT);
    velRef.current = {
      vLon: (-dx * sens * 14) / dt,
      vLat: (dy * sens * 14) / dt,
    };
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    dragRef.current.lastT = now;
    ensureLoop();
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);
    const wasTap = dragRef.current.active && !dragRef.current.moved && pointersRef.current.size === 0;
    if (pointersRef.current.size < 2) dragRef.current.pinchDist = null;
    if (pointersRef.current.size === 0) dragRef.current.active = false;

    if (wasTap && propsRef.current.onPick && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const R = Math.min(rect.width, rect.height) * 0.45 * camRef.current.zoom;
      if (Math.hypot(px - cx, py - cy) <= R) {
        const projection = geoOrthographic()
          .clipAngle(90)
          .translate([cx, cy])
          .scale(R)
          .rotate([-camRef.current.lon, -camRef.current.lat]);
        const inverted = projection.invert?.([px, py]);
        if (inverted && Number.isFinite(inverted[0]) && Number.isFinite(inverted[1])) {
          velRef.current = { vLon: 0, vLat: 0 };
          propsRef.current.onPick(inverted[1], wrapLon(inverted[0]));
        }
      }
    } else {
      ensureLoop();
    }
  };

  const bumpZoom = (factor: number) => {
    tweenRef.current = null;
    camRef.current.zoom = Math.max(0.95, Math.min(4.2, camRef.current.zoom * factor));
    ensureLoop();
  };

  const resetCam = () => {
    const target = focus ?? { lon: 10, lat: 20, zoom: 1.05 };
    tweenRef.current = {
      startLon: camRef.current.lon,
      startLat: camRef.current.lat,
      startZoom: camRef.current.zoom,
      endLon: wrapLon(target.lon),
      endLat: clampLat(target.lat),
      endZoom: Math.max(0.95, Math.min(4.2, target.zoom)),
      t0: performance.now(),
      dur: 420,
    };
    ensureLoop();
  };

  return (
    <div
      ref={wrapRef}
      className={cn(
        'relative h-full min-h-0 w-full select-none overflow-hidden overscroll-none rounded-2xl border-2 border-ink bg-paper shadow-print',
        className
      )}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className={cn(
          'block h-full w-full touch-none overscroll-none',
          interactive ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
        )}
        aria-label="Interactive 2-color blank globe"
      />

      {interactive && (
        <div className="pointer-events-auto absolute bottom-2.5 right-2.5 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => bumpZoom(1.32)}
            aria-label="Zoom in"
            className="grid h-8 w-8 place-items-center rounded-lg border-2 border-ink bg-card text-ink shadow-[2px_2px_0_var(--shadow-ink)] hover:bg-sun hover:text-on-sun active:translate-x-px active:translate-y-px active:shadow-none"
          >
            <Plus className="h-4 w-4" strokeWidth={2.8} />
          </button>
          <button
            type="button"
            onClick={() => bumpZoom(0.76)}
            aria-label="Zoom out"
            className="grid h-8 w-8 place-items-center rounded-lg border-2 border-ink bg-card text-ink shadow-[2px_2px_0_var(--shadow-ink)] hover:bg-sun hover:text-on-sun active:translate-x-px active:translate-y-px active:shadow-none"
          >
            <Minus className="h-4 w-4" strokeWidth={2.8} />
          </button>
          <button
            type="button"
            onClick={resetCam}
            aria-label="Recenter globe"
            className="grid h-8 w-8 place-items-center rounded-lg border-2 border-ink bg-card text-ink shadow-[2px_2px_0_var(--shadow-ink)] hover:bg-sun hover:text-on-sun active:translate-x-px active:translate-y-px active:shadow-none"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={2.6} />
          </button>
        </div>
      )}
    </div>
  );
}
