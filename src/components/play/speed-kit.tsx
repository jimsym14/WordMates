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
import type { SpeedLetters } from '@/lib/play/speed';

import { howToSteps } from './how-to';
import { DemoGuess, ModeHeader, ModeInfoPanel, OptionCard, type HowStep } from './mode-kit';
import { FriendPicker, type PickedFriend } from './friend-picker';

/** Shared bits of the Speed intro: the front-page setup popup and the page's own intro. */

export const SPEED_BEST_KEY = 'wm-speed-best';

/* ── Settings: clock length (= difficulty) and letters per word ─────────── */

export const SPEED_CLOCKS = [
  { min: 1, label: 'Extreme' },
  { min: 2, label: 'Hard' },
  { min: 3, label: 'Normal' },
  { min: 4, label: 'Easy' },
] as const;

/** 4, 5 or 6 letters every word, or 'mix': each word picks one of them. */
export type { SpeedLetters };
export interface SpeedSettings {
  min: number;
  letters: SpeedLetters;
}

const SETTINGS_KEY = 'wm-speed-settings';
const SETTINGS_EVENT = 'wm-speed-settings';
const DEFAULT_SETTINGS = '{"min":3,"letters":5}';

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
    const min = SPEED_CLOCKS.some((c) => c.min === v.min) ? (v.min as number) : 3;
    const letters: SpeedLetters = v.letters === 4 || v.letters === 5 || v.letters === 6 || v.letters === 'mix' ? v.letters : 5;
    return { min, letters };
  } catch {
    return { min: 3, letters: 5 };
  }
}

/** The clock and letters picked last, shared by the front-page popup and the Speed page. */
export function useSpeedSettings(): [SpeedSettings, (next: Partial<SpeedSettings>) => void] {
  const raw = useSyncExternalStore(subscribeSettings, () => localStorage.getItem(SETTINGS_KEY) ?? DEFAULT_SETTINGS, () => DEFAULT_SETTINGS);
  const settings = useMemo(() => parseSettings(raw), [raw]);
  const set = useCallback(
    (next: Partial<SpeedSettings>) => {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...settings, ...next }));
      window.dispatchEvent(new Event(SETTINGS_EVENT));
    },
    [settings]
  );
  return [settings, set];
}

export const speedClockLabel = (min: number) => SPEED_CLOCKS.find((c) => c.min === min)?.label ?? '';
export const speedLettersLabel = (l: SpeedLetters) => (l === 'mix' ? '4–6 letters' : `${l} letters`);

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
  const i = SPEED_CLOCKS.findIndex((c) => c.min === settings.min);
  const step = (d: -1 | 1) => {
    const next = SPEED_CLOCKS[i + d];
    if (!next || !onChange) return;
    playSound('click_pallo');
    triggerHaptic('light');
    onChange({ min: next.min });
  };
  const tile = 'rounded-lg border-2 border-ink px-1 py-2.5 shadow-print-sm';
  return (
    <dl className={cn('grid grid-cols-2 gap-2.5 text-center', className)}>
      {/* The clock, wound with two round stopwatch buttons. */}
      <div className="col-span-2 flex items-center justify-between gap-3 rounded-2xl border-2 border-ink bg-sun px-3 py-3 text-on-sun shadow-print-sm">
        {onChange && <Wind dir={-1} onClick={() => step(-1)} disabled={i <= 0} />}
        <div className="flex min-w-0 flex-1 flex-col items-center">
          <dd key={settings.min} className="numeral animate-bump text-[2.6rem] font-black leading-none" aria-live="polite">
            {settings.min}:00
          </dd>
          <dt className="mt-1 text-sm font-bold">{speedClockLabel(settings.min)}</dt>
          <span className="mt-1.5 flex gap-1" aria-hidden>
            {SPEED_CLOCKS.map((c, k) => (
              <span key={c.min} className={cn('h-1.5 w-5 rounded-full transition-colors', k <= i ? 'bg-current' : 'bg-current opacity-25')} />
            ))}
          </span>
        </div>
        {onChange && <Wind dir={1} onClick={() => step(1)} disabled={i >= SPEED_CLOCKS.length - 1} />}
      </div>
      {[
        ['Per solve', '+5–16s', 'bg-kelly text-on-kelly -rotate-1'],
        ...(hideBest ? [['Words for both', 'Same', 'bg-pink text-on-pink rotate-1']] : [['Your best', String(best), 'bg-pink text-on-pink rotate-1']]),
      ].map(([k, v, tone]) => (
        <div key={k} className={cn(tile, 'flex flex-col justify-center', tone)}>
          <dd className="numeral text-xl font-black leading-none">{v}</dd>
          <dt className="mt-1 text-[0.7rem] font-bold opacity-90">{k}</dt>
        </div>
      ))}
    </dl>
  );
}

/** A chunky domed push button: ink cap, hard shadow it sinks into when pressed. */
function Wind({ dir, onClick, disabled }: { dir: -1 | 1; onClick: () => void; disabled: boolean }) {
  const Icon = dir < 0 ? Minus : Plus;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir < 0 ? 'Less time' : 'More time'}
      className="group grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[hsl(232_45%_11%)] text-sun shadow-[0_5px_0_hsl(232_45%_11%/0.35),inset_0_0_0_3px_hsl(232_45%_11%),inset_0_0_0_5px_hsl(var(--sun)/0.55)] transition-[transform,box-shadow,opacity] duration-100 hover:-translate-y-0.5 hover:shadow-[0_7px_0_hsl(232_45%_11%/0.35),inset_0_0_0_3px_hsl(232_45%_11%),inset_0_0_0_5px_hsl(var(--sun))] active:translate-y-[5px] active:shadow-[0_0_0_hsl(232_45%_11%/0.35),inset_0_0_0_3px_hsl(232_45%_11%),inset_0_0_0_5px_hsl(var(--sun))] disabled:pointer-events-none disabled:opacity-30 disabled:shadow-none"
    >
      <Icon className="h-6 w-6 transition-transform group-active:scale-75" strokeWidth={3.5} />
    </button>
  );
}

/** Letters per word: a fixed length, or a different one each word. */
export function SpeedLettersPicker({ value, onChange, className }: { value: SpeedLetters; onChange: (l: SpeedLetters) => void; className?: string }) {
  const { playSound, triggerHaptic } = useSound();
  const options: { v: SpeedLetters; label: ReactNode }[] = [
    { v: 4, label: '4' },
    { v: 5, label: '5' },
    { v: 6, label: '6' },
    { v: 'mix', label: <Shuffle className="h-4 w-4" strokeWidth={2.75} aria-label="Mixed" /> },
  ];
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <span className="text-sm font-bold">Letters</span>
      <div className="grid flex-1 grid-cols-4 gap-1.5" role="radiogroup" aria-label="Letters per word">
        {options.map((o) => {
          const on = value === o.v;
          return (
            <button
              key={String(o.v)}
              type="button"
              role="radio"
              aria-checked={on}
              title={o.v === 'mix' ? 'Mixed: 4 to 6, a new length each word' : `${o.v} letters`}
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
        speed: { min: settings.min, letters: settings.letters },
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
          blurb={pickQuip(versus ? 'versus' : 'speed', seed)}
          onInfo={() => {
            playSound('pop_tap');
            setInfo(true);
          }}
          titleSlot={(c, cls) => <DialogTitle className={cls}>{c}</DialogTitle>}
          descSlot={(c, cls) => <DialogDescription className={cn(cls, 'text-current')}>{c}</DialogDescription>}
        />
        <PrintScroll contentClassName="space-y-5 px-5 py-5">
          <div className="space-y-2">
            <p className="text-[0.95rem] font-semibold">Play</p>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="How to play">
              {(
                [
                  { id: 'solo', Icon: User, title: 'Solo', body: pickQuip('style-solo', seed) },
                  { id: 'pvp', Icon: Swords, title: 'Vs friend', body: 'Same words, one clock each' },
                ] as const
              ).map(({ id, Icon, title, body }) => (
                <OptionCard
                  key={id}
                  on={style === id}
                  accent="tomato"
                  icon={<Icon className="h-4 w-4" />}
                  title={title}
                  body={body}
                  onClick={() => {
                    if (style === id) return;
                    playSound('click_pallo');
                    setStyle(id);
                  }}
                />
              ))}
            </div>
          </div>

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
