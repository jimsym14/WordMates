'use client';

import { useState } from 'react';
import { Bot, Coins, Lock, Play } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useSound } from '@/components/sound-provider';
import { BOT_LEVELS, type BotLevel } from '@/lib/play/modes';
import { cn } from '@/lib/utils';

const BOT_HINTS: Record<BotLevel, string> = {
  easy: 'Relaxed pace',
  steady: 'Fair match',
  sharp: 'Tough rival',
};

export function LobbyBotSwitch({
  onConfirm,
  variant = 'embedded',
  settled = false,
  className,
}: {
  /** Called with the chosen difficulty when the host confirms closing the lobby and playing a bot. */
  onConfirm: (bot: BotLevel) => Promise<unknown>;
  /** Embedded footer inside LobbyInviteBar, or standalone card on waiting screens. */
  variant?: 'embedded' | 'card';
  /** True when the host already finished their run while waiting for a rival. */
  settled?: boolean;
  className?: string;
}) {
  const { playSound } = useSound();
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState<BotLevel>('steady');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const picked = BOT_LEVELS.find((b) => b.id === level) ?? BOT_LEVELS[1];

  const handleOpen = () => {
    playSound('pop_tap');
    setErr(null);
    setOpen(true);
  };

  const handleConfirm = async () => {
    if (busy) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      await onConfirm(level);
      setOpen(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t switch to a bot match');
    } finally {
      setBusy(false);
    }
  };

  const trigger =
    variant === 'embedded' ? (
      <div
        className={cn(
          'flex items-center justify-between gap-2 border-t-2 border-dashed border-ink/15 bg-paper/40 px-3 py-2',
          className
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border-[1.5px] border-ink bg-sun text-on-sun">
            <Bot className="h-4 w-4" strokeWidth={2.5} />
          </span>
          <div className="min-w-0 text-left leading-tight">
            <p className="truncate text-xs font-extrabold text-ink">Nobody joining?</p>
            <p className="truncate text-[0.65rem] font-semibold text-ink-soft">Closes lobby · half XP &amp; coins</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleOpen}
          className="btn-press h-8 shrink-0 bg-sun px-3 text-xs font-black text-on-sun [--press:2px]"
        >
          Play vs Bot
        </button>
      </div>
    ) : (
      <div
        className={cn(
          'flex items-center justify-between gap-3 rounded-2xl border-2 border-ink bg-card px-3.5 py-2.5 shadow-print-sm',
          className
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5 text-left">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border-2 border-ink bg-sun text-on-sun">
            <Bot className="h-4.5 w-4.5" strokeWidth={2.5} />
          </span>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-xs font-black text-ink">
              {settled ? 'Still no opponent?' : 'Nobody joining?'}
            </p>
            <p className="truncate text-[0.68rem] font-semibold text-ink-soft">
              {settled ? 'Close lobby & score vs a bot (half XP & coins)' : 'Close lobby & play a bot (half XP & coins)'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleOpen}
          className="btn-press h-9 shrink-0 bg-sun px-3 text-xs font-black text-on-sun [--press:2px]"
        >
          {settled ? 'Score vs Bot' : 'Play vs Bot'}
        </button>
      </div>
    );

  return (
    <>
      {trigger}

      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent className="w-[calc(100vw-1.5rem)] max-w-sm gap-0 overflow-hidden rounded-3xl border-2 border-ink p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
          <div className="bg-sun px-5 py-4 text-on-sun">
            <div className="flex items-center gap-3 pr-8">
              <span className="grid h-11 w-11 shrink-0 -rotate-3 place-items-center rounded-2xl border-2 border-ink bg-paper text-ink shadow-print-sm">
                <Bot className="h-6 w-6" strokeWidth={2.5} />
              </span>
              <div className="min-w-0 text-left">
                <DialogTitle className="font-display text-xl font-black leading-tight text-current">
                  {settled ? 'Score vs a bot?' : 'Play vs a bot instead?'}
                </DialogTitle>
                <DialogDescription className="mt-0.5 text-xs font-bold text-current/85">
                  {settled ? 'Finish this match right now against a bot.' : 'Pick a bot level and jump straight in.'}
                </DialogDescription>
              </div>
            </div>
          </div>

          <div className="space-y-3.5 px-5 py-4">
            <div className="space-y-1.5">
              <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Bot difficulty</span>
              <div className="grid grid-cols-3 gap-1.5">
                {BOT_LEVELS.map((b) => {
                  const active = level === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        playSound('click_pallo');
                        setLevel(b.id);
                      }}
                      className={cn(
                        'flex flex-col items-center justify-center rounded-xl border-2 border-ink px-2 py-2 text-center transition-colors',
                        active
                          ? 'bg-sun text-on-sun shadow-print-sm'
                          : 'bg-card text-ink hover:bg-paper-sunk'
                      )}
                    >
                      <span className="text-xs font-black">{b.name}</span>
                      <span className={cn('mt-0.5 text-[0.6rem] font-semibold leading-tight', active ? 'opacity-85' : 'text-ink-soft')}>
                        {BOT_HINTS[b.id]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <ul className="space-y-2 rounded-2xl border-2 border-ink/20 bg-paper-sunk p-3 text-left text-xs font-semibold text-ink">
              <li className="flex items-start gap-2">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-tomato" strokeWidth={2.5} />
                <span>
                  <strong>Closes this lobby</strong> — invite links expire and nobody else can join.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Coins className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cobalt" strokeWidth={2.5} />
                <span>
                  <strong>Half XP &amp; coins (50%)</strong> — bot games earn reduced rewards and don&apos;t count as PvP wins.
                </span>
              </li>
            </ul>

            {err && (
              <p className="rounded-xl border-2 border-tomato bg-tomato/15 px-3 py-2 text-center text-xs font-bold text-tomato">
                {err}
              </p>
            )}

            <div className="space-y-2 pt-0.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirm()}
                className="btn-press h-12 w-full bg-sun text-sm font-black text-on-sun [--press:3px] disabled:opacity-60"
              >
                <Play className="h-4 w-4 fill-current" />
                {busy
                  ? 'Closing lobby…'
                  : settled
                    ? `Close lobby & score vs ${picked.name}`
                    : `Close lobby & play ${picked.name} bot`}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setOpen(false)}
                className="inline-flex h-10 w-full items-center justify-center rounded-xl border-2 border-ink/25 bg-card text-xs font-extrabold text-ink-soft transition-colors hover:border-ink hover:text-ink"
              >
                Keep waiting for a player
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
