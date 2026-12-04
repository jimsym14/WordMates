'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Compass, Drama, Globe, Lock, Users } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SettingsSegmentedControl } from '@/components/settings-segmented-control';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { socialPost } from '@/lib/social-client';
import { IMPOSTER_CATEGORIES, type ImposterCategory } from '@/lib/play/imposter';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import { cn } from '@/lib/utils';

import { ACCENT, ModeHeader, ModeInfoPanel } from './mode-kit';
import { howToSteps } from './how-to';

/** Setup popup for hosting a new Imposter table (or jumping straight to open tables in Lobbies). */
export function ImposterModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { userId } = useFirebase();
  const { playSound } = useSound();
  const seed = useQuipSeed(open);

  const [category, setCategory] = useState<ImposterCategory>('All mixed');
  const [clueRounds, setClueRounds] = useState(2);
  const [imposterCount, setImposterCount] = useState(1);
  const [imposterHint, setImposterHint] = useState(true);
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErr(null);
    setInfo(false);
    setPasscode('');
  }, [open]);

  const ready = Boolean(userId) && (visibility === 'public' || passcode.trim().length >= 2);

  const createTable = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const { id } = await socialPost<{ id: string }>('/api/play', {
        game: 'imposter',
        style: 'party',
        imposterConfig: {
          category,
          clueRounds,
          imposterCount,
          imposterHint,
          maxPlayers,
          visibility,
        },
        passcode: visibility === 'private' ? passcode.trim() : undefined,
      });
      onClose();
      router.push(`/play/${id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t open the table');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,46rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden p-0 [&>button:last-child]:z-20 [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
        <ModeHeader
          accent="tomato"
          icon={<Drama className="h-6 w-6" />}
          title="Imposter"
          blurb={pickQuip('imposter', seed)}
          onInfo={() => {
            playSound('pop_tap');
            setInfo(true);
          }}
          titleSlot={(c, cls) => <DialogTitle className={cls}>{c}</DialogTitle>}
          descSlot={(c, cls) => <DialogDescription className={cn(cls, 'text-current')}>{c}</DialogDescription>}
        />

        <PrintScroll contentClassName="space-y-4 px-4 py-4 sm:space-y-5 sm:px-5 sm:py-5">
          {/* Quick jump to live open Imposter tables */}
          <button
            type="button"
            onClick={() => {
              playSound('pop_tap');
              onClose();
              router.push('/lobbies?section=imposter');
            }}
            className="flex w-full min-w-0 items-center justify-between gap-2.5 rounded-lg border-2 border-ink bg-sun/25 px-3 py-2.5 text-left transition-transform hover:-translate-y-px sm:gap-3 sm:px-3.5"
          >
            <span className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border-2 border-ink bg-sun text-on-sun">
                <Compass className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-display text-sm font-black leading-tight">Join an open table</span>
                <span className="block truncate text-xs text-ink-soft">Browse live Imposter rooms in Lobbies</span>
              </span>
            </span>
            <span className="stamp shrink-0 text-xs text-ink">Browse</span>
          </button>

          {/* Deck / category */}
          <div className="space-y-2">
            <p className="text-[0.95rem] font-semibold">Word deck</p>
            <div className="flex flex-wrap gap-1.5">
              {IMPOSTER_CATEGORIES.map((cat) => {
                const on = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setCategory(cat);
                    }}
                    className={cn(
                      'rounded-full border-[1.5px] border-ink px-2.5 py-1 text-xs font-bold transition-colors',
                      on ? 'bg-tomato text-on-tomato shadow-print-sm' : 'bg-card hover:bg-ink/[0.05]'
                    )}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Clue laps & Max seats (compact numeric options stay crisp side-by-side) */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <div className="min-w-0 space-y-1.5">
              <p className="text-sm font-semibold">Clue laps</p>
              <SettingsSegmentedControl
                aria-label="Clue laps"
                accent="tomato"
                compact
                value={String(clueRounds)}
                onChange={(v) => setClueRounds(Number(v))}
                options={[
                  { value: '1', label: '1' },
                  { value: '2', label: '2' },
                  { value: '3', label: '3' },
                ]}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <Users className="h-4 w-4 shrink-0 text-ink-soft" /> Max seats
              </p>
              <SettingsSegmentedControl
                aria-label="Max seats"
                accent="tomato"
                compact
                value={String(maxPlayers)}
                onChange={(v) => setMaxPlayers(Number(v))}
                options={[
                  { value: '5', label: '5' },
                  { value: '8', label: '8' },
                  { value: '10', label: '10' },
                ]}
              />
            </div>
          </div>

          {/* Imposters & Hint (stack on narrow phones so labels never overflow) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <p className="text-sm font-semibold">Imposters</p>
              <SettingsSegmentedControl
                aria-label="Imposters"
                accent="tomato"
                compact
                value={String(imposterCount)}
                onChange={(v) => setImposterCount(Number(v))}
                options={[
                  { value: '1', label: '1' },
                  { value: '2', label: '2 (6+)' },
                ]}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <p className="text-sm font-semibold">Imposter sees</p>
              <SettingsSegmentedControl
                aria-label="Imposter hint"
                accent="tomato"
                compact
                value={imposterHint ? 'cat' : 'none'}
                onChange={(v) => setImposterHint(v === 'cat')}
                options={[
                  { value: 'cat', label: 'Category' },
                  { value: 'none', label: 'Nothing' },
                ]}
              />
            </div>
          </div>

          {/* Visibility */}
          <div className="min-w-0 space-y-2">
            <p className="text-sm font-semibold">Who can sit down</p>
            <SettingsSegmentedControl
              aria-label="Table visibility"
              accent="tomato"
              compact
              value={visibility}
              onChange={(v) => setVisibility(v as 'public' | 'private')}
              options={[
                {
                  value: 'public',
                  label: (
                    <>
                      <Globe className="h-4 w-4 shrink-0" /> Open table
                    </>
                  ),
                },
                {
                  value: 'private',
                  label: (
                    <>
                      <Lock className="h-4 w-4 shrink-0" /> Passcode
                    </>
                  ),
                },
              ]}
            />
            {visibility === 'private' ? (
              <input
                value={passcode}
                onChange={(e) => setPasscode(e.target.value.slice(0, 20))}
                placeholder="Pick a quick passcode"
                className="h-11 w-full rounded-md border-2 border-ink bg-card px-3 font-display text-base font-bold"
                autoComplete="off"
              />
            ) : (
              <p className="text-xs text-ink-soft">Shows up in the Imposter section on Lobbies, plus a shareable code.</p>
            )}
          </div>

          {err && <p className="text-sm font-bold text-tomato">{err}</p>}
        </PrintScroll>

        <div className="shrink-0 border-t-2 border-ink px-4 py-3.5 pb-safe sm:px-5 sm:py-4">
          <button
            type="button"
            onClick={() => void createTable()}
            disabled={!ready || busy}
            className={cn('btn-press h-12 w-full text-base [--press:4px]', ACCENT.tomato.bg, ACCENT.tomato.on)}
          >
            {!userId ? 'Connecting…' : busy ? 'Setting the table…' : 'Open a table (3–10 players)'}
          </button>
        </div>

        <ModeInfoPanel open={info} onClose={() => setInfo(false)} accent="tomato" title="Imposter" steps={howToSteps('imposter')} />
      </DialogContent>
    </Dialog>
  );
}
