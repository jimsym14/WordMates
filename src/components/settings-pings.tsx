'use client';

import { useEffect, useState } from 'react';
import { BellRing, MoonStar } from 'lucide-react';

import { Switch } from '@/components/ui/switch';
import { useNotifications } from '@/components/notifications-provider';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import {
  NOTIFICATION_CATEGORY_META,
  type InGameNotifMode,
  type NotificationCategoryKey,
} from '@/lib/notifications/prefs';
import { disablePush, enablePush, readPushState, type PushState } from '@/lib/push/client';
import { cn } from '@/lib/utils';

const LINES: Record<PushState, string> = {
  on: 'Invites, turns, and friend news, hot off the press.',
  off: 'Let your mates tap you on the shoulder when you’re away.',
  blocked: 'Muzzled. Unblock WordMates in your device settings.',
  'needs-install': 'Share, then Add to Home Screen. Open it from there.',
  unavailable: 'This browser can’t do push pings.',
};

const HOURS = Array.from({ length: 24 }, (_, h) => ({
  value: h,
  label: `${String(h).padStart(2, '0')}:00`,
}));

export function PingsSection() {
  const { toast } = useToast();
  const { prefs, updatePrefs } = useNotifications();
  const { playSound, triggerHaptic } = useSound();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    readPushState()
      .catch(() => 'unavailable' as const)
      .then((next) => live && setState(next));
    return () => {
      live = false;
    };
  }, []);

  const togglePush = async (on: boolean) => {
    setBusy(true);
    try {
      if (on) {
        setState(await enablePush());
      } else {
        await disablePush();
        setState('off');
      }
    } catch (error) {
      console.error('Failed to change push setting', error);
      setState(await readPushState().catch(() => 'unavailable' as const));
      toast({ variant: 'destructive', title: 'Pings didn’t budge', description: 'Try again in a bit.' });
    } finally {
      setBusy(false);
    }
  };

  const toggleCat = (key: NotificationCategoryKey, channel: 'inApp' | 'push', checked: boolean) => {
    playSound('click_pallo');
    updatePrefs((prev) => ({
      ...prev,
      categories: {
        ...prev.categories,
        [key]: { ...prev.categories[key], [channel]: checked },
      },
    }));
  };

  const previewAlert = () => {
    if (prefs.sound) playSound('notif_default');
    if (prefs.vibrate) triggerHaptic('light');
    toast({
      title: 'Sample WordMates alert',
      description:
        prefs.inGameMode === 'quiet'
          ? 'During games this shows as a slim corner pill.'
          : prefs.inGameMode === 'off'
            ? 'During games alerts wait silently in your Inbox.'
            : 'Full alert cards appear at the top.',
    });
  };

  return (
    <section id="s-pings" className="mt-8 scroll-mt-6 space-y-5">
      <div>
        <div className="rule-thick" />
        <div className="flex items-center justify-between gap-2 py-2">
          <h2 className="font-display text-xl font-bold italic">Notifications &amp; focus</h2>
          <button
            type="button"
            onClick={previewAlert}
            className="btn-press h-8 bg-card px-3 text-xs [--press:2px]"
          >
            <BellRing className="h-3.5 w-3.5" /> Test alert
          </button>
        </div>
        <div className="rule" />
      </div>

      {/* Out-of-app Web Push */}
      <div className="space-y-3 rounded-xl border-2 border-ink bg-card p-4 shadow-print-sm">
        <label className="flex items-center justify-between gap-3">
          <span>
            <span className="block font-display text-base font-extrabold">Out-of-app push pings</span>
            <span className="block text-xs text-ink-soft">{state ? LINES[state] : '…'}</span>
          </span>
          <Switch checked={state === 'on'} disabled={busy || (state !== 'on' && state !== 'off')} onCheckedChange={togglePush} />
        </label>
        <label className="flex items-center justify-between gap-3 border-t border-ink/15 pt-3">
          <span>
            <span className="block text-sm font-bold">Pause push while I’m in WordMates</span>
            <span className="block text-xs text-ink-soft">No double buzzing when the app is already open.</span>
          </span>
          <Switch
            checked={prefs.suppressPushWhenActive}
            onCheckedChange={(checked) => updatePrefs((p) => ({ ...p, suppressPushWhenActive: checked }))}
          />
        </label>
      </div>

      {/* In-app & In-game style */}
      <div className="space-y-4 rounded-xl border-2 border-ink bg-card p-4 shadow-print-sm">
        <label className="flex items-center justify-between gap-3">
          <span>
            <span className="block font-display text-base font-extrabold">In-app banners</span>
            <span className="block text-xs text-ink-soft">Turn off to keep everything quietly inside the Inbox bell.</span>
          </span>
          <Switch
            checked={prefs.inAppEnabled}
            onCheckedChange={(checked) => updatePrefs((p) => ({ ...p, inAppEnabled: checked }))}
          />
        </label>

        <div className="space-y-2 border-t border-ink/15 pt-3">
          <p className="text-sm font-bold">During a live game</p>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="During a live game">
            {(
              [
                { id: 'quiet', label: 'Quiet pill', sub: 'Corner, auto-hides' },
                { id: 'standard', label: 'Full card', sub: 'Top banner' },
                { id: 'off', label: 'Mute', sub: 'Inbox only' },
              ] as { id: InGameNotifMode; label: string; sub: string }[]
            ).map((opt) => {
              const on = prefs.inGameMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    playSound('click_pallo');
                    updatePrefs((p) => ({ ...p, inGameMode: opt.id }));
                  }}
                  className={cn(
                    'flex flex-col items-center justify-center rounded-xl border-2 px-2 py-2 text-center transition-colors',
                    on
                      ? 'border-ink bg-cobalt text-on-cobalt shadow-[2px_2px_0_var(--shadow-ink)]'
                      : 'border-ink/25 bg-paper text-ink hover:border-ink'
                  )}
                >
                  <span className="text-xs font-extrabold leading-tight">{opt.label}</span>
                  <span className={cn('mt-0.5 text-[0.65rem] leading-tight', on ? 'opacity-90' : 'text-ink-soft')}>
                    {opt.sub}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-3 border-t border-ink/15 pt-3 sm:grid-cols-2">
          <label className="flex items-center justify-between gap-2">
            <span>
              <span className="block text-sm font-bold">Alert sound</span>
              <span className="block text-[0.7rem] text-ink-soft">Separate from game SFX</span>
            </span>
            <Switch
              checked={prefs.sound}
              onCheckedChange={(checked) => updatePrefs((p) => ({ ...p, sound: checked }))}
            />
          </label>
          <label className="flex items-center justify-between gap-2">
            <span>
              <span className="block text-sm font-bold">Alert vibration</span>
              <span className="block text-[0.7rem] text-ink-soft">Haptic tap on invites</span>
            </span>
            <Switch
              checked={prefs.vibrate}
              onCheckedChange={(checked) => updatePrefs((p) => ({ ...p, vibrate: checked }))}
            />
          </label>
        </div>
      </div>

      {/* Category Matrix */}
      <div className="overflow-hidden rounded-xl border-2 border-ink bg-card shadow-print-sm">
        <div className="grid grid-cols-[minmax(0,1fr)_4rem_4rem] items-center border-b-2 border-ink bg-paper-sunk/70 px-4 py-2 text-[0.7rem] font-black uppercase tracking-wider text-ink-soft">
          <span>Category</span>
          <span className="text-center">In-app</span>
          <span className="text-center">Push</span>
        </div>
        <ul className="divide-y divide-ink/15">
          {NOTIFICATION_CATEGORY_META.map((cat) => (
            <li
              key={cat.key}
              className="grid grid-cols-[minmax(0,1fr)_4rem_4rem] items-center gap-2 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight">{cat.label}</p>
                <p className="text-xs leading-snug text-ink-soft">{cat.description}</p>
              </div>
              <div className="flex justify-center">
                <Switch
                  aria-label={`${cat.label} in-app notifications`}
                  checked={prefs.categories[cat.key].inApp}
                  onCheckedChange={(c) => toggleCat(cat.key, 'inApp', c)}
                />
              </div>
              <div className="flex justify-center">
                <Switch
                  aria-label={`${cat.label} push notifications`}
                  checked={prefs.categories[cat.key].push}
                  onCheckedChange={(c) => toggleCat(cat.key, 'push', c)}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Quiet hours */}
      <div className="rounded-xl border-2 border-ink bg-card p-4 shadow-print-sm">
        <label className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2.5">
            <MoonStar className="h-4 w-4 shrink-0 text-cobalt" />
            <span>
              <span className="block text-sm font-bold">Quiet hours</span>
              <span className="block text-xs text-ink-soft">Silence banners &amp; chimes overnight (still saved in Inbox).</span>
            </span>
          </span>
          <Switch
            checked={prefs.quietHours.enabled}
            onCheckedChange={(enabled) =>
              updatePrefs((p) => ({ ...p, quietHours: { ...p.quietHours, enabled } }))
            }
          />
        </label>
        {prefs.quietHours.enabled && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ink/15 pt-3 text-xs font-bold">
            <span>From</span>
            <select
              value={prefs.quietHours.startHour}
              onChange={(e) =>
                updatePrefs((p) => ({
                  ...p,
                  quietHours: { ...p.quietHours, startHour: Number(e.target.value) },
                }))
              }
              className="h-8 rounded-md border-2 border-ink bg-paper px-2 font-bold"
            >
              {HOURS.map((h) => (
                <option key={h.value} value={h.value}>
                  {h.label}
                </option>
              ))}
            </select>
            <span>until</span>
            <select
              value={prefs.quietHours.endHour}
              onChange={(e) =>
                updatePrefs((p) => ({
                  ...p,
                  quietHours: { ...p.quietHours, endHour: Number(e.target.value) },
                }))
              }
              className="h-8 rounded-md border-2 border-ink bg-paper px-2 font-bold"
            >
              {HOURS.map((h) => (
                <option key={h.value} value={h.value}>
                  {h.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </section>
  );
}
