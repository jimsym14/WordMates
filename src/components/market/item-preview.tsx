'use client';

import { ProfileFrame } from '@/components/profile-frame';
import type { CatalogItem } from '@/lib/rewards/catalog';
import { contrastInkForHex, type PatternColors } from '@/lib/rewards/palettes';
import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import { Banner, NameInk, TitleLine } from '@/components/cosmetics/looks';
import { ACHIEVEMENT_BY_ID } from '@/lib/rewards/achievements';
import { formatEventWindow, SEASONAL_EVENT_BY_ID } from '@/lib/rewards/events';

export function requirement(item: CatalogItem) {
  if (item.event) {
    const ev = SEASONAL_EVENT_BY_ID.get(item.event);
    if (ev) return `${ev.name} (${formatEventWindow(ev)})`;
    return 'Seasonal event';
  }
  if (item.achievement) return ACHIEVEMENT_BY_ID.get(item.achievement)?.name ?? 'Achievement';
  if (item.level) return `Level ${item.level}`;
  if (item.elo) return `${item.elo} rating`;
  if (item.price) return `${item.price} ¢`;
  return '';
}

export function ItemPreview({
  item,
  size = 56,
  colors,
}: {
  item: CatalogItem;
  size?: number;
  colors?: PatternColors | null;
}) {
  if (item.slot === 'frame') return <ProfileFrame name="WM" frame={item.key} colors={colors} size={size} />;
  if (item.slot === 'banner') return <Banner banner={item.key} colors={colors} className="h-16 w-full rounded-md border-2 border-ink" />;
  if (item.slot === 'ink')
    return (
      <span className="font-display text-2xl font-black">
        <NameInk ink={item.key}>Your name</NameInk>
      </span>
    );
  if (item.slot === 'title')
    return (
      <span className="text-center">
        <span className="block font-display text-lg font-bold leading-tight">Your name</span>
        <TitleLine title={item.key} className="text-sm" />
        {item.key === 'none' && <span className="block text-xs text-ink-soft">No line underneath</span>}
      </span>
    );
  if (item.slot === 'paper')
    return (
      <span className={cn('flex h-16 w-full items-center justify-center gap-1 rounded-md border-2 border-ink bg-paper-sunk', `paper-swatch-${item.key}`)}>
        {['W', 'M'].map((ch, i) => (
          <span key={ch} className="tile w-8 text-base" data-state={i ? 'present' : 'correct'}>
            {ch}
          </span>
        ))}
      </span>
    );
  if (item.slot === 'tiles') {
    if (item.key === 'halloween') {
      return (
        <span className="flex items-end gap-1.5" aria-hidden>
          <span
            className="grid h-8 w-8 place-items-center border-2 border-[#0D351B] font-display text-xs font-black text-[#F4FFF5]"
            style={{
              borderRadius: '30% 30% 42% 42%',
              background:
                'radial-gradient(circle at 26% 26%, rgba(235,255,210,0.8) 0 2px, transparent 2.8px), radial-gradient(circle at 74% 68%, rgba(200,255,170,0.65) 0 1.8px, transparent 2.4px), linear-gradient(180deg, #6EEA4C 0%, #22C55E 50%, #107C3A 100%)',
              boxShadow: 'inset 0 2px 0 rgba(230,255,215,0.7), 0 0 8px rgba(74,222,128,0.45)',
            }}
          >
            W
          </span>
          <span
            className="grid h-8 w-8 place-items-center border-2 border-[#2A1006] font-display text-xs font-black text-[#FFF7D6]"
            style={{
              borderRadius: '36% 36% 42% 42%',
              background:
                'repeating-linear-gradient(90deg, rgba(145,38,0,0.24) 0 2px, transparent 2px 8px), linear-gradient(180deg, #FF9929 0%, #E85D04 58%, #B53600 100%)',
              boxShadow: 'inset 0 2.5px 0 #2C8A3E, 0 0 8px rgba(255,138,43,0.4)',
            }}
          >
            M
          </span>
          <span
            className="grid h-8 w-8 place-items-center border-2 border-[#190F26] font-display text-xs font-black text-[#EAE4F2]"
            style={{
              borderRadius: '48% 48% 3px 3px',
              background: 'linear-gradient(180deg, #7B748C 0%, #58516A 60%, #3D374D 100%)',
              boxShadow: 'inset 0 2px 0 rgba(235,228,255,0.3)',
            }}
          >
            S
          </span>
        </span>
      );
    }
    if (item.key === 'minecraft') {
      const grassSvg =
        "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8' shape-rendering='crispEdges'%3E%3Crect width='8' height='8' fill='%2362A338'/%3E%3Crect x='0' y='0' width='1' height='1' fill='%2372B842'/%3E%3Crect x='2' y='0' width='2' height='1' fill='%2354912F'/%3E%3Crect x='5' y='0' width='1' height='1' fill='%2384C950'/%3E%3Crect x='7' y='0' width='1' height='1' fill='%234A8027'/%3E%3Crect x='1' y='1' width='1' height='1' fill='%2384C950'/%3E%3Crect x='4' y='1' width='2' height='1' fill='%2354912F'/%3E%3Crect x='2' y='2' width='1' height='1' fill='%238FD158'/%3E%3Crect x='6' y='2' width='2' height='1' fill='%234A8027'/%3E%3Crect x='1' y='3' width='2' height='1' fill='%2354912F'/%3E%3Crect x='3' y='3' width='1' height='1' fill='%2384C950'/%3E%3Crect x='4' y='4' width='2' height='1' fill='%2384C950'/%3E%3Crect x='2' y='4' width='1' height='1' fill='%234A8027'/%3E%3Crect x='7' y='5' width='1' height='1' fill='%238FD158'/%3E%3Crect x='0' y='6' width='1' height='1' fill='%238FD158'/%3E%3Crect x='4' y='6' width='1' height='1' fill='%234A8027'/%3E%3Crect x='6' y='6' width='1' height='1' fill='%2384C950'/%3E%3Crect x='3' y='7' width='2' height='1' fill='%237BC248'/%3E%3C/svg%3E\")";
      const dirtSvg =
        "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8' shape-rendering='crispEdges'%3E%3Crect width='8' height='8' fill='%23866043'/%3E%3Crect x='0' y='0' width='1' height='1' fill='%23A67B56'/%3E%3Crect x='2' y='0' width='1' height='1' fill='%236B4A31'/%3E%3Crect x='5' y='0' width='1' height='1' fill='%23593B26'/%3E%3Crect x='3' y='1' width='1' height='1' fill='%23828282'/%3E%3Crect x='6' y='1' width='1' height='1' fill='%23B0825A'/%3E%3Crect x='2' y='2' width='1' height='1' fill='%23B0825A'/%3E%3Crect x='6' y='2' width='1' height='1' fill='%23593B26'/%3E%3Crect x='1' y='3' width='1' height='1' fill='%23A67B56'/%3E%3Crect x='5' y='3' width='1' height='1' fill='%237A7A7A'/%3E%3Crect x='2' y='4' width='1' height='1' fill='%23868686'/%3E%3Crect x='4' y='4' width='1' height='1' fill='%23A67B56'/%3E%3Crect x='5' y='5' width='1' height='1' fill='%23593B26'/%3E%3Crect x='4' y='6' width='1' height='1' fill='%237A7A7A'/%3E%3Crect x='6' y='6' width='1' height='1' fill='%23B0825A'/%3E%3Crect x='1' y='7' width='1' height='1' fill='%23A67B56'/%3E%3C/svg%3E\")";
      const stoneSvg =
        "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8' shape-rendering='crispEdges'%3E%3Crect width='8' height='8' fill='%237D7D7D'/%3E%3Crect x='0' y='0' width='2' height='1' fill='%238F8F8F'/%3E%3Crect x='3' y='0' width='2' height='1' fill='%236E6E6E'/%3E%3Crect x='1' y='1' width='2' height='1' fill='%236A6A6A'/%3E%3Crect x='4' y='1' width='2' height='1' fill='%238C8C8C'/%3E%3Crect x='2' y='2' width='3' height='1' fill='%23969696'/%3E%3Crect x='5' y='2' width='2' height='1' fill='%236B6B6B'/%3E%3Crect x='1' y='3' width='2' height='1' fill='%238E8E8E'/%3E%3Crect x='4' y='3' width='2' height='1' fill='%23636363'/%3E%3Crect x='0' y='4' width='3' height='1' fill='%236B6B6B'/%3E%3Crect x='3' y='4' width='2' height='1' fill='%23929292'/%3E%3Crect x='1' y='5' width='2' height='1' fill='%238A8A8A'/%3E%3Crect x='4' y='5' width='3' height='1' fill='%236E6E6E'/%3E%3Crect x='0' y='6' width='2' height='1' fill='%23949494'/%3E%3Crect x='3' y='6' width='2' height='1' fill='%23646464'/%3E%3C/svg%3E\")";
      return (
        <span className="flex gap-1.5" aria-hidden>
          {[
            { ch: 'W', bg: grassSvg, col: '#62A338', fg: '#FFFFFF', shadow: '#1F3D10' },
            { ch: 'M', bg: dirtSvg, col: '#866043', fg: '#FFF5C2', shadow: '#2E1A0C' },
            { ch: 'S', bg: stoneSvg, col: '#7D7D7D', fg: '#F0F0F0', shadow: '#2B2B2B' },
          ].map((b) => (
            <span
              key={b.ch}
              className="grid h-8 w-8 place-items-center border-2 border-[#000000] font-display text-xs font-black"
              style={{
                backgroundColor: b.col,
                backgroundImage: b.bg,
                backgroundSize: '100% 100%',
                imageRendering: 'pixelated',
                color: b.fg,
                textShadow: `1.5px 1.5px 0 ${b.shadow}`,
                boxShadow: 'inset 2px 2px 0 rgba(255,255,255,0.3), inset -2px -2px 0 rgba(0,0,0,0.38)',
              }}
            >
              {b.ch}
            </span>
          ))}
        </span>
      );
    }
    if (item.key === 'cat') {
      const pawMark =
        "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cg fill='%23FFFFFF' opacity='0.22'%3E%3Cellipse cx='16.5' cy='18.2' rx='3.1' ry='2.3'/%3E%3Ccircle cx='13.2' cy='15.2' r='1.15'/%3E%3Ccircle cx='15.6' cy='14.1' r='1.15'/%3E%3Ccircle cx='18.2' cy='14.3' r='1.15'/%3E%3Ccircle cx='20' cy='15.8' r='1.1'/%3E%3C/g%3E%3C/svg%3E\")";
      return (
        <span className="flex items-center gap-1.5" aria-hidden>
          {[
            { ch: 'M', bg: '#2AA36B', fg: '#FFFFFF', edge: '#13472E' },
            { ch: 'E', bg: '#F0A82E', fg: '#2B1B06', edge: '#6B3C06' },
            { ch: 'W', bg: '#7D748A', fg: '#FFFFFF', edge: '#2B1D24' },
          ].map((k) => (
            <span
              key={k.ch}
              className="grid h-8 w-8 place-items-center rounded-[0.55rem] border-2 font-display text-xs font-black"
              style={{
                backgroundColor: k.bg,
                backgroundImage: pawMark,
                backgroundSize: '100% 100%',
                color: k.fg,
                borderColor: k.edge,
                boxShadow: `inset 0 2px 0 rgba(255,255,255,0.42), 0 2px 0 ${k.edge}`,
              }}
            >
              {k.ch}
            </span>
          ))}
        </span>
      );
    }
    return (
      <span className={cn('flex gap-1', `tiles-preview-${item.key}`)}>
        {item.swatch.slice(0, 3).map((c, i) => (
          <span
            key={i}
            className="grid h-7 w-7 place-items-center border-2 border-ink font-display text-xs font-black"
            style={{ background: c, color: contrastInkForHex(c), borderRadius: item.key === 'typewriter' ? 999 : item.key === 'candy' || item.key === 'christmas' ? '30%' : item.key === 'stencil' || item.key === 'letterpress' ? 2 : 5 }}
          >
            {'WMS'[i]}
          </span>
        ))}
      </span>
    );
  }
  if (item.slot === 'keys') {
    const customVars = colors
      ? ({
          '--wm-key-c1': colors.primary,
          '--wm-key-c2': colors.secondary,
          '--wm-key-fg': contrastInkForHex(colors.primary),
          '--wm-key-wide-fg': contrastInkForHex(colors.secondary),
        } as CSSProperties)
      : undefined;
    return (
      <span
        className={cn('flex items-center gap-1', `keys-preview-${item.key}`, colors && 'keys-custom-scope')}
        style={customVars}
      >
        {['Q', 'W', 'E'].map((k, i) => (
          <span
            key={k}
            className={cn(
              'key-sample grid h-8 w-7 place-items-center text-[0.72rem] font-extrabold',
              i === 2 && 'key-sample-wide'
            )}
          >
            {k}
          </span>
        ))}
      </span>
    );
  }
  // Theme: a little page, light half and night half.
  const [paper, ink, accent, night] = item.swatch;
  return (
    <span className="flex h-16 w-full overflow-hidden rounded-md border-2 border-ink" aria-hidden>
      <span className="flex flex-1 flex-col justify-between p-1.5" style={{ background: paper, color: ink }}>
        <span className="font-display text-lg font-black leading-none">Aa</span>
        <span className="h-2 w-8 rounded-sm" style={{ background: accent }} />
      </span>
      {night && (
        <span className="flex w-[38%] flex-col justify-between p-1.5" style={{ background: night, color: paper }}>
          <span className="font-display text-lg font-black leading-none">Aa</span>
          <span className="h-2 w-5 rounded-sm" style={{ background: accent }} />
        </span>
      )}
    </span>
  );
}
