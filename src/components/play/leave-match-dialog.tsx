'use client';

import { Clock, Flag, LogOut } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useSound } from '@/components/sound-provider';

export type LeaveMatchMode = 'step-away-or-forfeit' | 'leave-party' | 'end-solo';

/**
 * Unified, calm exit confirmation for live games (PvP, Co-op, Duel, Imposter,
 * Classic, Speed Solo/Versus) so players never accidentally nuke a match or
 * lose their seat.
 */
export function LeaveMatchDialog({
  open,
  onOpenChange,
  mode,
  title,
  description,
  stepAwayLabel = 'Step away (keep seat)',
  forfeitLabel,
  stayLabel = 'Keep playing',
  busy = false,
  onStepAway,
  onForfeit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: LeaveMatchMode;
  title?: string;
  description?: string;
  stepAwayLabel?: string;
  forfeitLabel?: string;
  stayLabel?: string;
  busy?: boolean;
  onStepAway?: () => void;
  onForfeit: () => void;
}) {
  const { playSound, triggerHaptic } = useSound();

  const heading =
    title ??
    (mode === 'leave-party'
      ? 'Leave this round?'
      : mode === 'end-solo'
        ? 'End your run?'
        : 'Leaving the match?');

  const body =
    description ??
    (mode === 'leave-party'
      ? 'A round is running right now. Leaving gives up your seat at the table.'
      : mode === 'end-solo'
        ? 'Your clock is paused while this is open. Ending now finishes the run.'
        : 'You can step away briefly and jump back in, or forfeit right now.');

  const dangerLabel =
    forfeitLabel ?? (mode === 'leave-party' ? 'Leave table' : mode === 'end-solo' ? 'End run' : 'Forfeit & leave');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] max-w-sm border-2 border-ink bg-paper p-5 shadow-print">
        <DialogHeader className="text-left">
          <div className="mb-1 flex items-center gap-2.5">
            <span className="grid h-10 w-10 shrink-0 -rotate-3 place-items-center rounded-lg border-2 border-ink bg-sun text-on-sun shadow-print-sm">
              {mode === 'step-away-or-forfeit' ? <Clock className="h-5 w-5" /> : <Flag className="h-5 w-5" />}
            </span>
            <DialogTitle className="font-display text-2xl font-extrabold leading-tight">{heading}</DialogTitle>
          </div>
          <DialogDescription className="pt-1 text-sm leading-snug text-ink-soft">{body}</DialogDescription>
        </DialogHeader>

        <div className="mt-2 grid gap-2.5">
          {mode === 'step-away-or-forfeit' && onStepAway && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                playSound('click_pallo');
                triggerHaptic('light');
                onStepAway();
              }}
              className="btn-press h-11 w-full bg-cobalt text-sm text-on-cobalt [--press:3px] disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              {stepAwayLabel}
            </button>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => {
              playSound('quick_pop');
              triggerHaptic('medium');
              onForfeit();
            }}
            className="btn-press h-11 w-full bg-tomato text-sm text-on-tomato [--press:3px] disabled:opacity-50"
          >
            <Flag className="h-4 w-4" />
            {dangerLabel}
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
            {stayLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
