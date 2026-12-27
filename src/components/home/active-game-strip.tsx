'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Play, X } from 'lucide-react';

import { useVerifiedActiveGame } from '@/hooks/use-verified-active-game';
import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';

function formatCountdown(closesAt: number | null, now: number) {
  if (!closesAt) return null;
  const diff = Math.max(0, closesAt - now);
  if (diff <= 0) return null;
  const s = Math.ceil(diff / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Persistent resume bar on the Front Page / Arcade hub whenever the player
 * has an active game or lobby — stays visible even after snoozing the toast.
 */
export function ActiveGameStrip({ className }: { className?: string }) {
  const router = useRouter();
  const { playSound } = useSound();
  const { activeGame, dismiss } = useVerifiedActiveGame();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!activeGame?.closesAt) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [activeGame?.closesAt]);

  if (!activeGame) return null;
  const countdown = formatCountdown(activeGame.closesAt, now);

  return (
    <div
      className={cn(
        'sheet-flat flex items-center gap-2.5 rounded-xl border-2 border-ink bg-kelly px-3 py-2 text-on-kelly shadow-print-sm animate-press-in sm:px-4',
        className
      )}
      role="region"
      aria-label="Match in progress"
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-ink bg-paper text-ink">
        <Play className="h-4 w-4 fill-current" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-sm font-black leading-tight sm:text-base">
          Back to {activeGame.label}
        </p>
        <p className="truncate text-[0.72rem] font-bold opacity-90">
          {countdown ? `Seat held for ${countdown}` : 'Match in progress — jump right back in'}
        </p>
      </div>
      <button
        type="button"
        onClick={() => {
          playSound('ready');
          router.push(activeGame.href);
        }}
        className="btn-press h-8 shrink-0 bg-paper px-3 text-xs font-black text-ink [--press:2px]"
      >
        Resume
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => {
          playSound('click_pallo');
          dismiss(activeGame.id);
        }}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-black/15"
        aria-label="Dismiss active match banner"
        title="Hide banner"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
