'use client';

import { useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { Zap } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';

import { howToSteps } from './how-to';
import { DemoGuess, ModeHeader, ModeInfoPanel, type HowStep } from './mode-kit';

/** Shared bits of the Speed intro: the front-page setup popup and the page's own intro. */

export const SPEED_BEST_KEY = 'wm-speed-best';

const BEST_EVENT = 'wm-speed-best';
const subscribeBest = (cb: () => void) => {
  window.addEventListener('storage', cb);
  window.addEventListener(BEST_EVENT, cb);
  return () => {
    window.removeEventListener('storage', cb);
    window.removeEventListener(BEST_EVENT, cb);
  };
};

/** Your best Speed score on this device. */
export function useSpeedBest() {
  return useSyncExternalStore(subscribeBest, () => Number(localStorage.getItem(SPEED_BEST_KEY) ?? 0) || 0, () => 0);
}

export function saveSpeedBest(n: number) {
  localStorage.setItem(SPEED_BEST_KEY, String(n));
  window.dispatchEvent(new Event(BEST_EVENT));
}

export function SpeedStats({ best, className }: { best: number; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-3 gap-2 text-center', className)}>
      {[
        ['Clock', '2:00', 'bg-sun text-on-sun'],
        ['Per solve', '+5–16s', 'bg-kelly text-on-kelly'],
        ['Your best', String(best), 'bg-pink text-on-pink'],
      ].map(([k, v, tone], i) => (
        <div key={k} className={cn('rounded-lg border-2 border-ink px-1 py-2.5 shadow-print-sm', tone, i === 1 ? 'rotate-1' : '-rotate-1')}>
          <dd className="numeral text-xl font-black leading-none">{v}</dd>
          <dt className="mt-1 text-[0.7rem] font-bold opacity-90">{k}</dt>
        </div>
      ))}
    </dl>
  );
}

/** The three how-to steps laid out inline (desktop intro), same pieces as the popup. */
export function HowToList({ steps, className }: { steps: HowStep[]; className?: string }) {
  return (
    <ol className={cn('space-y-3', className)}>
      {steps.map((s, i) => (
        <li key={i} className="flex items-center gap-3">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-ink bg-tomato font-display text-sm font-black text-on-tomato">{i + 1}</span>
          <div className="flex min-h-[4.5rem] flex-1 items-center gap-4 rounded-lg border-2 border-ink bg-card p-3">
            <div className="grid w-[7.5rem] shrink-0 place-items-center overflow-hidden py-1">{s.visual}</div>
            <p className="min-w-0 flex-1 text-[0.95rem] font-semibold leading-snug">{s.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Front-page setup popup for Speed, matching Solo and Multiplayer. Start goes straight to the countdown. */
export function SpeedModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { playSound } = useSound();
  const [info, setInfo] = useState(false);
  const best = useSpeedBest();

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) return;
        setInfo(false);
        onClose();
      }}
    >
      <DialogContent className="flex max-h-[min(92dvh,46rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden p-0 [&>button:last-child]:z-20 [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
        <ModeHeader
          accent="tomato"
          icon={<Zap className="h-6 w-6 fill-current" />}
          title="Speed"
          blurb="Two minutes, as many words as you can"
          onInfo={() => {
            playSound('pop_tap');
            setInfo(true);
          }}
          titleSlot={(c, cls) => <DialogTitle className={cls}>{c}</DialogTitle>}
          descSlot={(c, cls) => <DialogDescription className={cn(cls, 'text-current')}>{c}</DialogDescription>}
        />
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <div className="flex justify-center">
            <DemoGuess size={36} />
          </div>
          <SpeedStats best={best} />
          <p className="text-center text-sm text-ink-soft">Five letters, six tries a word. Solves in a row build a streak.</p>
        </div>
        <div className="shrink-0 border-t-2 border-ink px-5 py-4 pb-safe">
          <button
            type="button"
            onClick={() => {
              onClose();
              router.push('/speed?go=1');
            }}
            className="btn-press h-12 w-full bg-tomato text-base text-on-tomato [--press:4px]"
          >
            Start
          </button>
        </div>
        <ModeInfoPanel open={info} onClose={() => setInfo(false)} accent="tomato" title="Speed" steps={howToSteps('speed')} />
      </DialogContent>
    </Dialog>
  );
}
