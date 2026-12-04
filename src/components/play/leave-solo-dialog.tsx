'use client';

import { useEffect, useState } from 'react';
import { Clock, Flag, LogOut } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';

export const ABSENCE_GRACE_MINUTES = 2;

/**
 * Compact, accessible two-tap "Give up" pill for the game banner so solo/bot
 * players can concede right from the top bar without hunting through menus.
 */
export function GiveUpButton({
  onGiveUp,
  disabled = false,
  className,
}: {
  onGiveUp: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const { playSound, triggerHaptic } = useSound();
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const t = window.setTimeout(() => setConfirming(false), 3200);
    return () => window.clearTimeout(t);
  }, [confirming]);

  return (
    <button
      type="button"
      disabled={disabled}
      onBlur={() => setConfirming(false)}
      onClick={() => {
        if (!confirming) {
          playSound('click_pallo');
          triggerHaptic('light');
          setConfirming(true);
          return;
        }
        playSound('quick_pop');
        triggerHaptic('medium');
        setConfirming(false);
        onGiveUp();
      }}
      className={cn(
        'inline-flex h-7 shrink-0 items-center gap-1 rounded-full border-[1.5px] px-2.5 text-xs font-extrabold transition-all disabled:opacity-45',
        confirming
          ? 'border-ink bg-tomato text-on-tomato shadow-[2px_2px_0_var(--shadow-ink)]'
          : 'border-ink/30 bg-card text-ink-soft hover:border-tomato hover:text-tomato',
        className
      )}
      aria-label={confirming ? 'Tap again to confirm giving up' : 'Give up'}
    >
      <Flag className="h-3 w-3 shrink-0" />
      <span>{confirming ? 'Sure?' : 'Give up'}</span>
    </button>
  );
}

/**
 * Shown when leaving an in-progress solo or bot game via the back arrow:
 * lets the player step away briefly (keeping the board warm until the short
 * absence timer closes it) or give up right now.
 */
export function LeaveSoloDialog({
  open,
  onOpenChange,
  onComeBack,
  onGiveUp,
  busy = false,
  hasClock = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComeBack: () => void;
  onGiveUp: () => void;
  busy?: boolean;
  /** True when the game has an active countdown clock that keeps ticking while away. */
  hasClock?: boolean;
}) {
  const { playSound, triggerHaptic } = useSound();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] max-w-sm border-2 border-ink bg-paper p-5 shadow-print">
        <DialogHeader className="text-left">
          <div className="mb-1 flex items-center gap-2.5">
            <span className="grid h-10 w-10 shrink-0 -rotate-3 place-items-center rounded-lg border-2 border-ink bg-sun text-on-sun shadow-print-sm">
              <Clock className="h-5 w-5" />
            </span>
            <DialogTitle className="font-display text-2xl font-extrabold leading-tight">
              Will you be back?
            </DialogTitle>
          </div>
          <DialogDescription className="pt-1 text-sm leading-snug text-ink-soft">
            We’ll hold your board for{' '}
            <span className="font-bold text-ink">{ABSENCE_GRACE_MINUTES} minutes</span> if you step away. If you don’t
            return in time, the game closes automatically.
            {hasClock && (
              <span className="mt-1.5 block text-xs font-semibold text-ink">
                Your round clock keeps running while you’re away.
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 grid gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              playSound('click_pallo');
              triggerHaptic('light');
              onComeBack();
            }}
            className="btn-press h-11 w-full bg-cobalt text-sm text-on-cobalt [--press:3px] disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
            I’ll be back
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => {
              playSound('quick_pop');
              triggerHaptic('medium');
              onGiveUp();
            }}
            className="btn-press h-11 w-full bg-tomato text-sm text-on-tomato [--press:3px] disabled:opacity-50"
          >
            <Flag className="h-4 w-4" />
            Give up
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => {
              playSound('click_pallo');
              onOpenChange(false);
            }}
            className="mt-0.5 h-9 w-full rounded-md text-xs font-bold text-ink-soft transition-colors hover:bg-ink/[0.05] hover:text-ink"
          >
            Keep playing
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
