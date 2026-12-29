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
import { BubbleChoice, BubbleCta, BubblePillGroup, WizardFrame, type WizardChip } from './setup-wizard';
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
  /** When true, solving a word adds NO bonus seconds (strict countdown clock). */
  noBonus: boolean;
}

const SETTINGS_KEY = 'wm-speed-settings';
const SETTINGS_EVENT = 'wm-speed-settings';
const DEFAULT_SETTINGS = '{"difficulty":"normal","letters":5,"noBonus":false}';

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
    return { difficulty, letters, min: speedMinutes(letters, difficulty), noBonus: Boolean(v.noBonus) };
  } catch {
    return { difficulty: 'normal', letters: 5, min: speedMinutes(5, 'normal'), noBonus: false };
  }
}

function readSettingsRaw(): string {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    return window.localStorage.getItem(SETTINGS_KEY) ?? DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** The difficulty and letters picked last, shared by the front-page popup and the Speed page. */
export function useSpeedSettings(): [SpeedSettings, (next: Partial<Pick<SpeedSettings, 'difficulty' | 'letters' | 'noBonus'>>) => void] {
  const raw = useSyncExternalStore(subscribeSettings, readSettingsRaw, () => DEFAULT_SETTINGS);
  const settings = useMemo(() => parseSettings(raw), [raw]);
  const set = useCallback(
    (next: Partial<Pick<SpeedSettings, 'difficulty' | 'letters' | 'noBonus'>>) => {
      const difficulty = next.difficulty ?? settings.difficulty;
      const letters = next.letters ?? settings.letters;
      const noBonus = next.noBonus ?? settings.noBonus;
      try {
        window.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ difficulty, letters, noBonus }));
        window.dispatchEvent(new Event(SETTINGS_EVENT));
      } catch {
        /* storage blocked */
      }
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

function readBestNumber(key: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    return Number(window.localStorage.getItem(key) ?? 0) || 0;
  } catch {
    return 0;
  }
}

/** Your best Speed score on this device, for these settings. */
export function useSpeedBest(s: SpeedSettings) {
  const key = bestKey(s);
  return useSyncExternalStore(subscribeBest, () => readBestNumber(key), () => 0);
}

export function readSpeedBest(s: SpeedSettings) {
  return readBestNumber(bestKey(s));
}

export function saveSpeedBest(s: SpeedSettings, n: number) {
  try {
    window.localStorage.setItem(bestKey(s), String(n));
    window.dispatchEvent(new Event(BEST_EVENT));
  } catch {
    /* storage blocked */
  }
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
        ['Per solve', settings.noBonus ? '+0s' : '+5–16s', settings.noBonus ? 'bg-card -rotate-1' : 'bg-kelly text-on-kelly -rotate-1'],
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

/** Visual preview of the selected Speed letter length (3-6 tiles or cycling Mix). */
function SpeedLengthPreview({ letters }: { letters: SpeedLetters }) {
  const [mixIdx, setMixIdx] = useState(0);
  useEffect(() => {
    if (letters !== 'mix') return;
    const t = window.setInterval(() => setMixIdx((n) => (n + 1) % 4), 1100);
    return () => window.clearInterval(t);
  }, [letters]);

  const samples: Record<number, string> = { 3: 'CAT', 4: 'FAST', 5: 'SPEED', 6: 'SPRINT' };
  const len = letters === 'mix' ? ([3, 4, 5, 6] as const)[mixIdx] : letters;
  const word = samples[len] ?? 'SPEED';

  return (
    <div className="flex flex-col items-center gap-1.5 rounded-2xl border-2 border-ink/20 bg-paper px-3 py-2.5" aria-hidden>
      <div key={`${letters}-${len}`} className="flex gap-1">
        {word.split('').map((ch, i) => (
          <span
            key={i}
            className="tile h-8 w-8 rounded-[6px] border-2 text-sm animate-[tile-boing_220ms_ease-out]"
            data-state={i === 0 ? 'correct' : i === word.length - 1 ? 'present' : 'absent'}
            data-filled="true"
          >
            {ch}
          </span>
        ))}
      </div>
      <span className="text-[0.68rem] font-extrabold text-ink-soft">
        {letters === 'mix' ? `Mixed lengths · now ${len} letters` : `${len}-letter speed words`}
      </span>
    </div>
  );
}

/** Letters per word: a fixed length, or a different one each word, with live tile visualizations. */
export function SpeedLettersPicker({ value, onChange, className }: { value: SpeedLetters; onChange: (l: SpeedLetters) => void; className?: string }) {
  const { playSound, triggerHaptic } = useSound();
  const options: { v: SpeedLetters; count: number | null; label: ReactNode }[] = [
    { v: 3, count: 3, label: '3' },
    { v: 4, count: 4, label: '4' },
    { v: 5, count: 5, label: '5' },
    { v: 6, count: 6, label: '6' },
    { v: 'mix', count: null, label: <Shuffle className="h-3.5 w-3.5" strokeWidth={2.75} aria-label="Mixed" /> },
  ];
  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold">Letters</span>
        <span className="text-xs font-extrabold text-ink-soft">{speedLettersLabel(value)}</span>
      </div>
      <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Letters per word">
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
                'flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-ink py-2 transition-[transform,box-shadow,background-color] duration-150',
                on ? 'bg-tomato text-on-tomato shadow-print-sm -translate-y-0.5' : 'bg-card text-ink hover:-translate-y-px'
              )}
            >
              <span className="flex h-3 items-center gap-[1.5px]" aria-hidden>
                {o.count ? (
                  Array.from({ length: o.count }, (_, k) => (
                    <span
                      key={k}
                      className={cn(
                        'h-2 w-1.5 rounded-[1.5px] border border-current/70',
                        k === 0 ? 'bg-kelly' : on ? 'bg-paper/90' : 'bg-paper-sunk'
                      )}
                    />
                  ))
                ) : (
                  <span className="flex items-end gap-[1.5px]">
                    <span className="h-1.5 w-1.5 rounded-[1px] bg-current opacity-60" />
                    <span className="h-2.5 w-1.5 rounded-[1px] bg-current" />
                    <span className="h-2 w-1.5 rounded-[1px] bg-current opacity-80" />
                  </span>
                )}
              </span>
              <span className="numeral text-sm font-black leading-none">{o.label}</span>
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

/** Front-page setup popup for Speed: animated bubbly steps for solo rush or 1v1 race. */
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
  const [step, setStep] = useState<'mode' | 'pace' | 'who' | 'friend'>('mode');
  const [dir, setDir] = useState(1);
  const [style, setStyle] = useState<'solo' | 'pvp'>('solo');
  const [how, setHow] = useState<'friend' | 'link'>('friend');
  const [friend, setFriend] = useState<PickedFriend | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    void Promise.resolve().then(() => {
      setDir(1);
      setStyle(invitee ? 'pvp' : 'solo');
      setFriend(invitee ?? null);
      setHow(guest && !invitee ? 'link' : 'friend');
      setStep(invitee ? 'pace' : 'mode');
      setErr(null);
      setBusy(false);
    });
  }, [open, invitee, guest]);

  const go = (next: 'mode' | 'pace' | 'who' | 'friend', d: number) => {
    setErr(null);
    setDir(d);
    setStep(next);
  };

  const versus = style === 'pvp';

  const start = async (overrides?: { how?: 'friend' | 'link'; friend?: PickedFriend | null }) => {
    if (!versus) {
      onClose();
      router.push('/speed?go=1');
      return;
    }
    const effHow = overrides?.how ?? how;
    const effFriend = overrides?.friend !== undefined ? overrides.friend : friend;
    if (!userId || (effHow === 'friend' && !effFriend) || busy) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const { id } = await socialPost<{ id: string }>('/api/play', {
        game: 'speed',
        style: 'pvp',
        speed: { min: settings.min, letters: settings.letters, difficulty: settings.difficulty, noBonus: settings.noBonus },
        invitee: effHow === 'friend' ? effFriend?.uid : undefined,
      });
      if (effHow === 'friend' && effFriend) {
        void socialPost<{ chat?: { chatId?: string } }>('/api/chats/open', { context: 'friend', userId: effFriend.uid })
          .then((r) =>
            r.chat?.chatId
              ? socialPost('/api/chats/message', { chatId: r.chat.chatId, text: `Speed, vs friend: ${window.location.origin}/play/${id}` })
              : null
          )
          .catch(() => undefined);
        toast({ title: `Invite sent to ${effFriend.name}` });
      }
      onClose();
      router.push(`/play/${id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t set up the race');
    } finally {
      setBusy(false);
    }
  };

  const totalSteps = versus && !invitee ? 3 : 2;
  const stepIndex = step === 'mode' ? 0 : step === 'pace' ? 1 : 2;
  const chips: WizardChip[] = [];
  if (step !== 'mode') {
    chips.push({ label: versus ? 'Vs friend' : 'Solo rush', accent: versus ? 'pink' : 'tomato', onClick: () => go('mode', -1) });
  }
  if (step === 'who' || step === 'friend') {
    chips.push({ label: `${speedDifficultyLabel(settings.difficulty)} · ${speedLettersLabel(settings.letters)}`, accent: 'sun', onClick: () => go('pace', -1) });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) return;
        setInfo(false);
        onClose();
      }}
    >
      <DialogContent className="flex max-h-[min(92dvh,46rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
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
        <PrintScroll contentClassName="px-5 py-4">
          <WizardFrame
            stepKey={step}
            direction={dir}
            stepIndex={Math.min(stepIndex, totalSteps - 1)}
            totalSteps={totalSteps}
            accent="tomato"
            chips={chips}
            onBack={
              step === 'mode'
                ? undefined
                : () => {
                    if (step === 'pace') go('mode', -1);
                    else if (step === 'who') go('pace', -1);
                    else go('who', -1);
                  }
            }
            title={
              step === 'mode'
                ? 'Solo or 1v1?'
                : step === 'pace'
                  ? 'Set pace & letters'
                  : step === 'who'
                    ? 'Who are you racing?'
                    : 'Pick a friend'
            }
            subtitle={
              step === 'mode'
                ? 'Beat the clock alone or race a friend word for word.'
                : step === 'pace'
                  ? 'Every solve buys extra seconds on the clock.'
                  : step === 'who'
                    ? 'Send an invite or create a shareable link.'
                    : 'We’ll drop the race link in their chat.'
            }
          >
            {step === 'mode' && (
              <div className="space-y-2.5 pt-0.5">
                <BubbleChoice
                  icon={<User className="h-5 w-5" />}
                  title="Solo rush"
                  description="Chase your personal best against the clock."
                  accent="tomato"
                  onClick={() => {
                    setStyle('solo');
                    go('pace', 1);
                  }}
                />
                <BubbleChoice
                  icon={<Swords className="h-5 w-5" />}
                  title="Vs friend"
                  badge="1v1"
                  description="Same word list, live race, one winner."
                  accent="pink"
                  onClick={() => {
                    setStyle('pvp');
                    go('pace', 1);
                  }}
                />
              </div>
            )}

            {step === 'pace' && (
              <div className="space-y-3.5 pt-0.5">
                <SpeedLengthPreview letters={settings.letters} />
                <SpeedStats best={best} settings={settings} onChange={setSettings} hideBest={versus} />
                <div className="space-y-1.5">
                  <span className="text-sm font-bold">Clock mode</span>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl border-2 border-ink bg-paper p-1">
                    {(
                      [
                        { v: false, label: '+Bonus time', sub: 'Earn +5–16s/solve' },
                        { v: true, label: 'No bonus', sub: 'Strict clock' },
                      ] as const
                    ).map((opt) => {
                      const on = settings.noBonus === opt.v;
                      return (
                        <button
                          key={String(opt.v)}
                          type="button"
                          onClick={() => {
                            playSound('click_pallo');
                            setSettings({ noBonus: opt.v });
                          }}
                          className={cn(
                            'rounded-lg border-[1.5px] px-2 py-1.5 text-center transition-colors',
                            on
                              ? 'border-ink bg-tomato text-on-tomato shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                              : 'border-transparent text-ink-soft hover:bg-card hover:text-ink'
                          )}
                        >
                          <span className="block font-display text-xs font-black leading-tight">{opt.label}</span>
                          <span className="block text-[0.65rem] font-semibold opacity-85">{opt.sub}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <SpeedLettersPicker value={settings.letters} onChange={(letters) => setSettings({ letters })} />
                <BubbleCta
                  accent="tomato"
                  loading={busy}
                  disabled={versus && !userId}
                  icon={<Zap className="h-4 w-4 fill-current" />}
                  onClick={() => {
                    if (!versus) void start();
                    else if (invitee) void start({ how: 'friend', friend: invitee });
                    else go('who', 1);
                  }}
                >
                  {!versus ? 'Start rush' : invitee ? `Race ${invitee.name}` : 'Pick opponent'}
                </BubbleCta>
              </div>
            )}

            {step === 'who' && (
              <div className="space-y-2.5 pt-0.5">
                {!guest && (
                  <BubbleChoice
                    icon={<UserPlus className="h-5 w-5" />}
                    title="Invite a friend"
                    description="Challenge someone straight from your list."
                    accent="pink"
                    onClick={() => {
                      setHow('friend');
                      go('friend', 1);
                    }}
                  />
                )}
                <BubbleChoice
                  icon={<Link2 className="h-5 w-5" />}
                  title="Create invite link"
                  description="First friend to open it races you."
                  accent="kelly"
                  disabled={!userId || busy}
                  onClick={() => {
                    setHow('link');
                    setFriend(null);
                    void start({ how: 'link', friend: null });
                  }}
                />
              </div>
            )}

            {step === 'friend' && (
              <div className="space-y-3 pt-0.5">
                <FriendPicker value={friend} onChange={setFriend} disabled={guest} accent="tomato" />
                {friend && (
                  <BubbleCta
                    accent="tomato"
                    loading={busy}
                    disabled={!userId}
                    icon={<Swords className="h-4 w-4" />}
                    onClick={() => void start({ how: 'friend', friend })}
                  >
                    {busy ? 'Setting up…' : `Race ${friend.name}`}
                  </BubbleCta>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setHow('link');
                    setFriend(null);
                    void start({ how: 'link', friend: null });
                  }}
                  className="btn-bubble h-10 w-full rounded-2xl bg-card text-xs text-ink"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Create a shareable link instead
                </button>
              </div>
            )}

            {err && <p className="rounded-xl border-2 border-tomato bg-tomato/15 px-3 py-2 text-sm font-bold text-tomato">{err}</p>}
          </WizardFrame>
        </PrintScroll>
        <ModeInfoPanel open={info} onClose={() => setInfo(false)} accent="tomato" title="Speed" steps={howToSteps('speed')} />
      </DialogContent>
    </Dialog>
  );
}
