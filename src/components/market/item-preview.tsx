'use client';

import { ProfileFrame } from '@/components/profile-frame';
import type { CatalogItem } from '@/lib/rewards/catalog';
import type { PatternColors } from '@/lib/rewards/palettes';
import { cn } from '@/lib/utils';
import { Banner, NameInk, TitleLine } from '@/components/cosmetics/looks';
import { ACHIEVEMENT_BY_ID } from '@/lib/rewards/achievements';

export function requirement(item: CatalogItem) {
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
    return (
      <span className={cn('flex gap-1', `tiles-preview-${item.key}`)}>
        {item.swatch.slice(0, 3).map((c, i) => (
          <span
            key={i}
            className="grid h-7 w-7 place-items-center border-2 border-ink font-display text-xs font-black text-white"
            style={{ background: c, borderRadius: item.key === 'typewriter' ? 999 : item.key === 'candy' ? '30%' : item.key === 'stencil' || item.key === 'letterpress' ? 2 : 5 }}
          >
            {'WMS'[i]}
          </span>
        ))}
      </span>
    );
  }
  if (item.slot === 'keys') {
    const hasCssPreview = !['classic', 'typewriter', 'linotype', 'neon', 'teamo'].includes(item.key);
    if (hasCssPreview) {
      return (
        <span className={cn('flex items-center gap-1', `keys-preview-${item.key}`)}>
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
    return (
      <span className="flex gap-1">
        {['Q', 'W', 'E'].map((k, i) => (
          <span
            key={k}
            className="grid h-8 w-6 place-items-center border-[1.5px] text-[0.7rem] font-bold"
            style={{
              background: item.swatch[0],
              color: item.swatch[1] ?? '#1B2140',
              borderColor: item.swatch[1] ?? '#1B2140',
              borderRadius: item.key === 'typewriter' ? 999 : item.key === 'teamo' ? 10 : 4,
              boxShadow: item.key === 'neon' ? `0 0 6px ${item.swatch[1]}` : `0 2px 0 ${item.swatch[1] ?? '#1B2140'}`,
              opacity: 1 - i * 0.08,
            }}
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
