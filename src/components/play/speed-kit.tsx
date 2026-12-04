'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Link2, Minus, Plus, Shuffle, Swords, User, UserPlus, Zap } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { SettingsSegmentedControl } from '@/components/settings-segmented-control';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import { socialPost } from '@/lib/social-client';
import { isGuestProfile } from '@/types/user';
import { cn } from '@/lib/utils';

import { PrintScroll } from '@/components/print-scroll';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import {
  SPEED_DIFFICULTIES,
  formatSpeedClock,
  isSpeedDifficulty,
  isSpeedLetters,
  speedDifficultyFor,
  speedDifficultyLabel,
  speedMinutes,
  type SpeedDifficulty,
  type SpeedLetters,
  type SpeedSetup,
} from '@/lib/play/speed';

import { howToSteps } from './how-to';
import { DemoGuess, ModeHeader, ModeInfoPanel, type HowStep } from './mode-kit';
import { FriendPicker, type PickedFriend } from './friend-picker';

/** Shared bits of the Speed intro: the front-page setup popup and the page's own intro. */

export const SPEED_BEST_KEY = 'wm-speed-best';

/* ── Settings: difficulty (= clock offset from 1 min/letter) and letters ── */

const LEGACY_MIN_TO_DIFFICULTY: Record<number, SpeedDifficulty> = {
  1: 'extreme',
  2: 'hard',
  3: 'normal',
  4: 'easy',
};

/** 3, 4, 5 or 6 letters every word, or 'mix': each word picks one of them. */
export type { SpeedDifficulty, SpeedLetters };
export interface SpeedSettings {
  difficulty: SpeedDifficulty;
  letters: SpeedLetters;
  /** Starting clock in minutes, derived from `letters` and `difficulty`. */
  min: number;
}

const SETTINGS_KEY = 'wm-speed-settings';
const SETTINGS_EVENT = 'wm-speed-settings';
const DEFAULT_SETTINGS = '{"difficulty":"normal","letters":5}';

const subscribeSettings = (cb: () => void) => {
  window.addEventListener('storage', cb);
  window.addEventListener(SETTINGS_EVENT, cb);
  return () => {
    window.removeEventListener('storage', cb);
    window.removeEventListener(SETTINGS_EVENT, cb);
  };
};

function parseSettings(raw: string): SpeedSettings {
  try {
    const v = JSON.parse(raw) as Partial<SpeedSettings>;
    const letters: SpeedLetters = isSpeedLetters(v.letters) ? v.letters : 5;
    const difficulty: SpeedDifficulty = isSpeedDifficulty(v.difficulty)
      ? v.difficulty
      : typeof v.min === 'number' && v.min in LEGACY_MIN_TO_DIFFICULTY
        ? LEGACY_MIN_TO_DIFFICULTY[v.min]
        : 'normal';
    return { difficulty, letters, min: speedMinutes(letters, difficulty) };
  } catch {
    return { difficulty: 'normal', letters: 5, min: speedMinutes(5, 'normal') };
  }
}

/** The difficulty and letters picked last, shared by the front-page popup and the Speed page. */
export function useSpeedSettings(): [SpeedSettings, (next: Partial<Pick<SpeedSettings, 'difficulty' | 'letters'>>) => void] {
  const raw = useSyncExternalStore(subscribeSettings, () => localStorage.getItem(SETTINGS_KEY) ?? DEFAULT_SETTINGS, () => DEFAULT_SETTINGS);
  const settings = useMemo(() => parseSettings(raw), [raw]);
  const set = useCallback(
    (next: Partial<Pick<SpeedSettings, 'difficulty' | 'letters'>>) => {
      const difficulty = next.difficulty ?? settings.difficulty;
      const letters = next.letters ?? settings.letters;
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ difficulty, letters }));
      window.dispatchEvent(new Event(SETTINGS_EVENT));
    },
    [settings]
  );
  return [settings, set];
}

export const speedClockLabel = (setup: Pick<SpeedSetup, 'min' | 'letters' | 'difficulty'>) => {
  const d = speedDifficultyFor(setup);
  if (d) return speedDifficultyLabel(d);
  const legacy = LEGACY_MIN_TO_DIFFICULTY[setup.min];
  return legacy ? speedDifficultyLabel(legacy) : formatSpeedClock(setup.min);
};
export const speedLettersLabel = (l: SpeedLetters) => (l === 'mix' ? '3–6 letters' : `${l} letters`);

/** Bests are kept per clock and word length: a four-minute run isn't a two-minute one. */
const bestKey = (s: SpeedSettings) => (s.min === 2 && s.letters === 5 ? SPEED_BEST_KEY : `${SPEED_BEST_KEY}:${s.min}:${s.letters}`);

const BEST_EVENT = 'wm-speed-best';
const subscribeBest = (cb: () => void) => {
  window.addEventListener('storage', cb);
  window.addEventListener(BEST_EVENT, cb);
  return () => {
    window.removeEventListener('storage', cb);
    window.removeEventListener(BEST_EVENT, cb);
  };
};

/** Your best Speed score on this device, for these settings. */
export function useSpeedBest(s: SpeedSettings) {
  const key = bestKey(s);
  return useSyncExternalStore(subscribeBest, () => Number(localStorage.getItem(key) ?? 0) || 0, () => 0);
}

export function readSpeedBest(s: SpeedSettings) {
  return Number(localStorage.getItem(bestKey(s)) ?? 0) || 0;
}

export function saveSpeedBest(s: SpeedSettings, n: number) {
  localStorage.setItem(bestKey(s), String(n));
  window.dispatchEvent(new Event(BEST_EVENT));
}

export function SpeedStats({
  best,
  settings,
  onChange,
  className,
  hideBest,
}: {
  best: number;
  settings: SpeedSettings;
  /** Leave out to show the numbers without controls. */
  onChange?: (next: Partial<SpeedSettings>) => void;
  className?: string;
  /** Versus: a solo best means nothing here, so just the time bonus. */
  hideBest?: boolean;
}) {
  const { playSound, triggerHaptic } = useSound();
  const i = SPEED_DIFFICULTIES.findIndex((c) => c.id === settings.difficulty);
  const step = (d: -1 | 1) => {
    const next = SPEED_DIFFICULTIES[i + d];
    if (!next || !onChange) return;
    playSound('click_pallo');
    triggerHaptic('light');
    onChange({ difficulty: next.id });
  };
  const tile = 'rounded-lg border-2 border-ink px-1 py-1.5 shadow-print-sm';
  return (
    <dl className={cn('grid grid-cols-2 gap-2.5 text-center', className)}>
      {/* The clock, wound with two round stopwatch buttons. */}
      <div className="col-span-2 flex items-center justify-between gap-3 rounded-full border-2 border-ink bg-sun px-1.5 py-1 text-on-sun shadow-print-sm">
        {onChange && <Wind dir={-1} onClick={() => step(-1)} disabled={i <= 0} />}
        <div className="flex min-w-0 flex-1 items-center justify-center gap-2.5 py-1">
          <dd key={`${settings.difficulty}:${settings.letters}`} className="numeral animate-bump text-2xl font-black leading-none" aria-live="polite">
            {formatSpeedClock(settings.min)}
          </dd>
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-bold leading-none">{speedDifficultyLabel(settings.difficulty)}</dt>
            <span className="flex gap-0.5" aria-hidden>
              {SPEED_DIFFICULTIES.map((c, k) => (
                <span key={c.id} className={cn('h-1 w-3 rounded-full transition-colors', k <= i ? 'bg-current' : 'bg-current opacity-25')} />
              ))}
            </span>
          </div>
        </div>
        {onChange && <Wind dir={1} onClick={() => step(1)} disabled={i >= SPEED_DIFFICULTIES.length - 1} />}
      </div>
      {[
        ['Per solve', '+5–16s', 'bg-kelly text-on-kelly -rotate-1'],
        ...(hideBest ? [['Words for both', 'Same', 'bg-pink text-on-pink rotate-1']] : [['Your best', String(best), 'bg-pink text-on-pink rotate-1']]),
      ].map(([k, v, tone]) => (
        <div key={k} className={cn(tile, 'flex flex-col justify-center', tone)}>
          <dd className="numeral text-lg font-black leading-none">{v}</dd>
          <dt className="mt-1 text-[0.7rem] font-bold opacity-90">{k}</dt>
        </div>
      ))}
    </dl>
  );
}

/** A small round push button: ink cap, hard shadow it sinks into when pressed. */
function Wind({ dir, onClick, disabled }: { dir: -1 | 1; onClick: () => void; disabled: boolean }) {
  const Icon = dir < 0 ? Minus : Plus;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir < 0 ? 'Less time' : 'More time'}
      className="group grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[hsl(232_45%_11%)] text-sun shadow-[0_3px_0_hsl(232_45%_11%/0.35)] transition-[transform,box-shadow,opacity] duration-100 hover:-translate-y-px active:translate-y-[3px] active:shadow-none disabled:pointer-events-none disabled:opacity-30 disabled:shadow-none"
    >
      <Icon className="h-4 w-4 transition-transform group-active:scale-75" strokeWidth={3.5} />
    </button>
  );
}

/** Letters per word: a fixed length, or a different one each word. */
export function SpeedLettersPicker({ value, onChange, className }: { value: SpeedLetters; onChange: (l: SpeedLetters) => void; className?: string }) {
  const { playSound, triggerHaptic } = useSound();
  const options: { v: SpeedLetters; label: ReactNode }[] = [
    { v: 3, label: '3' },
    { v: 4, label: '4' },
    { v: 5, label: '5' },
    { v: 6, label: '6' },
    { v: 'mix', label: <Shuffle className="h-4 w-4" strokeWidth={2.75} aria-label="Mixed" /> },
  ];
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <span className="text-sm font-bold">Letters</span>
      <div className="grid flex-1 grid-cols-5 gap-1.5" role="radiogroup" aria-label="Letters per word">
        {options.map((o) => {
          const on = value === o.v;
          return (
            <button
              key={String(o.v)}
              type="button"
              role="radio"
              aria-checked={on}
              title={o.v === 'mix' ? 'Mixed: 3 to 6, a new length each word' : `${o.v} letters`}
              onClick={() => {
                if (on) return;
                playSound('click_pallo');
                triggerHaptic('light');
                onChange(o.v);
              }}
              className={cn(
                'numeral grid h-9 place-items-center rounded-md border-2 border-ink text-base font-black transition-[transform,box-shadow,background-color] duration-150',
                on ? 'bg-tomato text-on-tomato shadow-print-sm -translate-y-0.5' : 'bg-card hover:-translate-y-px'
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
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

/** Front-page setup popup for Speed: solo goes straight to the countdown; versus sets up a race and invites a friend. */
export function SpeedModal({ open, onClose, invitee }: { open: boolean; onClose: () => void; invitee?: PickedFriend | null }) {
  const router = useRouter();
  const { toast } = useToast();
  const { profile, userId } = useFirebase();
  const { playSound } = useSound();
  const guest = isGuestProfile(profile);
  const [info, setInfo] = useState(false);
  const [settings, setSettings] = useSpeedSettings();
  const best = useSpeedBest(settings);
  const seed = useQuipSeed(open);
  const [style, setStyle] = useState<'solo' | 'pvp'>('solo');
  const [how, setHow] = useState<'friend' | 'link'>('friend');
  const [friend, setFriend] = useState<PickedFriend | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Fresh choices each time it opens; a friend handed in (chat, profile) means versus.
  useEffect(() => {
    if (!open) return;
    void Promise.resolve().then(() => {
      setStyle(invitee ? 'pvp' : 'solo');
      setFriend(invitee ?? null);
      setHow(guest ? 'link' : 'friend');
      setErr(null);
      setBusy(false);
    });
  }, [open, invitee, guest]);

  const versus = style === 'pvp';
  const ready = !versus || (Boolean(userId) && (how === 'link' || Boolean(friend)));

  const start = async () => {
    if (!versus) {
      onClose();
      router.push('/speed?go=1');
      return;
    }
    if (!ready) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const { id } = await socialPost<{ id: string }>('/api/play', {
        game: 'speed',
        style: 'pvp',
        speed: { min: settings.min, letters: settings.letters, difficulty: settings.difficulty },
        invitee: how === 'friend' ? friend?.uid : undefined,
      });
      if (how === 'friend' && friend) {
        // Drop the link in your chat with them too.
        void socialPost<{ chat?: { chatId?: string } }>('/api/chats/open', { context: 'friend', userId: friend.uid })
          .then((r) =>
            r.chat?.chatId
              ? socialPost('/api/chats/message', { chatId: r.chat.chatId, text: `Speed, vs friend: ${window.location.origin}/play/${id}` })
              : null
          )
          .catch(() => undefined);
        toast({ title: `Invite sent to ${friend.name}` });
      }
      onClose();
      router.push(`/play/${id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t set up the race');
    } finally {
      setBusy(false);
    }
  };

  const cta = !versus
    ? 'Start'
    : !userId
      ? 'Connecting…'
      : busy
        ? 'Setting up…'
        : how === 'friend'
          ? friend
            ? `Race ${friend.name}`
            : 'Pick a friend'
          : 'Create link';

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
          blurb={pickQuip(versus ? 'style-pvp' : 'style-solo', seed)}
          onInfo={() => {
            playSound('pop_tap');
            setInfo(true);
          }}
          titleSlot={(c, cls) => <DialogTitle className={cls}>{c}</DialogTitle>}
          descSlot={(c, cls) => (
            <DialogDescription key={style} className={cn(cls, 'animate-press-in text-current')}>
              {c}
            </DialogDescription>
          )}
        />
        <PrintScroll contentClassName="space-y-5 px-5 py-5">
          <SettingsSegmentedControl
            aria-label="How to play"
            accent="tomato"
            value={style}
            onChange={setStyle}
            options={[
              {
                value: 'solo',
                label: (
                  <>
                    <User className="h-4 w-4" /> Solo
                  </>
                ),
              },
              {
                value: 'pvp',
                label: (
                  <>
                    <Swords className="h-4 w-4" /> Vs friend
                  </>
                ),
              },
            ]}
          />

          {!versus && (
            <div className="flex justify-center">
              <DemoGuess size={36} />
            </div>
          )}
          <SpeedStats best={best} settings={settings} onChange={setSettings} hideBest={versus} />
          <SpeedLettersPicker value={settings.letters} onChange={(letters) => setSettings({ letters })} />

          {versus && (
            <div className="space-y-3 animate-press-in">
              <SettingsSegmentedControl
                aria-label="Invite how"
                accent="tomato"
                value={how}
                onChange={setHow}
                options={[
                  {
                    value: 'friend',
                    label: (
                      <>
                        <UserPlus className="h-4 w-4" /> A friend
                      </>
                    ),
                  },
                  {
                    value: 'link',
                    label: (
                      <>
                        <Link2 className="h-4 w-4" /> Any link
                      </>
                    ),
                  },
                ]}
              />
              {how === 'friend' ? (
                <FriendPicker value={friend} onChange={setFriend} disabled={guest} accent="tomato" />
              ) : (
                <p className="text-sm text-ink-soft">First tap takes the seat.</p>
              )}
            </div>
          )}
          {err && <p className="text-sm text-tomato">{err}</p>}
        </PrintScroll>
        <div className="shrink-0 border-t-2 border-ink px-5 py-4 pb-safe">
          <button
            type="button"
            onClick={() => void start()}
            disabled={!ready || busy}
            className="btn-press h-12 w-full bg-tomato text-base text-on-tomato [--press:4px]"
          >
            {cta}
          </button>
        </div>
        <ModeInfoPanel open={info} onClose={() => setInfo(false)} accent="tomato" title="Speed" steps={howToSteps('speed')} />
      </DialogContent>
    </Dialog>
  );
}
