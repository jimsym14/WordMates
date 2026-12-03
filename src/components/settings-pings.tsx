'use client';

import { useEffect, useState } from 'react';

import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { disablePush, enablePush, readPushState, type PushState } from '@/lib/push/client';

const LINES: Record<PushState, string> = {
  on: 'Invites and friend news, hot off the press.',
  off: 'Let your mates tap you on the shoulder.',
  blocked: 'Muzzled. Unblock WordMates in your device settings.',
  'needs-install': 'Share, then Add to Home Screen. Open it from there.',
  unavailable: 'This browser can’t do pings.',
};

export function PingsSection() {
  const { toast } = useToast();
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

  const toggle = async (on: boolean) => {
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

  return (
    <section id="s-pings" className="mt-8 scroll-mt-6">
      <div className="rule-thick" />
      <h2 className="py-2 font-display text-xl font-bold italic">Pings</h2>
      <div className="rule mb-4" />
      <label className="flex items-center justify-between gap-3">
        <span>
          <span className="block font-medium">Notifications</span>
          <span className="block text-sm text-ink-soft">{state ? LINES[state] : '…'}</span>
        </span>
        <Switch checked={state === 'on'} disabled={busy || (state !== 'on' && state !== 'off')} onCheckedChange={toggle} />
      </label>
    </section>
  );
}
