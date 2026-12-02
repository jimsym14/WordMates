'use client';

import { ArrowRight, Laptop, Smartphone, Tablet } from 'lucide-react';

import { describeThisDevice, getDeviceId, type DeviceKind } from '@/lib/device';
import type { SessionLockDoc } from '@/lib/session-lock';
import { cn } from '@/lib/utils';

export type SessionScreenMode = 'conflict' | 'replaced' | 'error';

const KIND_ICON: Record<DeviceKind, typeof Laptop> = { phone: Smartphone, tablet: Tablet, desktop: Laptop };

/** Old locks stored the raw user agent; anything that long isn't a name. */
const otherLabel = (lock: SessionLockDoc | null) => {
  const label = lock?.deviceLabel;
  if (!label || label.length > 40) return null;
  return label;
};

function DeviceTile({ kind, label, live }: { kind: DeviceKind; label: string; live: boolean }) {
  const Icon = KIND_ICON[kind];
  return (
    <div className="flex w-28 flex-col items-center gap-2">
      <span
        className={cn(
          'relative grid h-16 w-16 place-items-center rounded-2xl border-2 border-ink shadow-print-sm',
          live ? 'bg-kelly text-on-kelly' : 'bg-paper-sunk text-ink-soft'
        )}
      >
        <Icon className="h-8 w-8" strokeWidth={2} />
        {live && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4" aria-hidden>
            <span className="absolute inset-0 animate-ping rounded-full bg-kelly opacity-60" />
            <span className="relative h-4 w-4 rounded-full border-2 border-ink bg-kelly" />
          </span>
        )}
      </span>
      <span className={cn('text-center text-xs font-bold leading-tight', live ? 'text-ink' : 'text-ink-soft')}>{label}</span>
    </div>
  );
}

/**
 * Shown when the account is in use somewhere else. One device plays at a
 * time, so games, chat and presence never fight over the same account.
 */
export function SessionScreen({
  mode,
  lock,
  onUseHere,
  onSignOut,
  busy,
}: {
  mode: SessionScreenMode;
  lock: SessionLockDoc | null;
  onUseHere: () => void;
  onSignOut?: () => void;
  busy?: boolean;
}) {
  const here = describeThisDevice();
  const sameBrowser = mode !== 'error' && Boolean(lock?.deviceId) && lock?.deviceId === getDeviceId();
  const there = otherLabel(lock) ?? 'another device';
  const thereKind: DeviceKind = sameBrowser ? here.kind : lock?.deviceKind ?? 'desktop';

  const title =
    mode === 'error'
      ? 'Can’t reach WordMates'
      : sameBrowser
        ? 'Open in another tab'
        : mode === 'replaced'
          ? `Now playing on ${there}`
          : `You’re playing on ${there}`;
  const body =
    mode === 'error'
      ? 'Check your connection and try again.'
      : sameBrowser
        ? 'Use one tab at a time.'
        : mode === 'replaced'
          ? 'This one is paused. Your games and chats are safe.'
          : 'Play here and that one pauses.';
  const cta = mode === 'error' ? 'Try again' : sameBrowser ? 'Use this tab' : 'Play here';

  return (
    <div className="no-pan grid min-h-[100dvh] place-items-center px-6 pb-safe pt-safe">
      <div className="w-full max-w-sm text-center">
        <p className="masthead text-4xl">WordMates</p>
        <div className="rule-double mx-auto mt-2 w-40" />

        {mode !== 'error' && (
          <div className="mt-8 flex items-start justify-center gap-1">
            <DeviceTile kind={thereKind} label={sameBrowser ? 'Other tab' : there} live />
            <ArrowRight className="mt-5 h-6 w-6 shrink-0 text-ink-soft" aria-hidden />
            <DeviceTile kind={here.kind} label={sameBrowser ? 'This tab' : 'This device'} live={false} />
          </div>
        )}

        <h2 className="mt-7 font-display text-[1.7rem] font-extrabold leading-tight" role="status">
          {title}
        </h2>
        <p className="mt-2 leading-relaxed text-ink-soft">{body}</p>

        <div className="mt-8 flex flex-col gap-2">
          <button
            type="button"
            className="btn-press h-12 w-full bg-pink text-base text-on-pink [--press:4px]"
            onClick={onUseHere}
            disabled={busy}
            autoFocus
          >
            {busy ? 'Switching…' : cta}
          </button>
          {onSignOut && (
            <button type="button" className="h-11 text-sm font-semibold text-ink-soft underline underline-offset-4" onClick={onSignOut}>
              Sign out
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
