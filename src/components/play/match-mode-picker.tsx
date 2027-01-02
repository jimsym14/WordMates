'use client';

import { Handshake, Swords, User, Users } from 'lucide-react';
import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';

const modes = {
  pvp: { label: '1v1', Icon: Swords, hint: 'Invite a friend or choose a bot in the lobby.' },
  solo: { label: 'Solo', Icon: User, hint: 'Play a casual round on your own.' },
  coop: { label: 'Co-op', Icon: Handshake, hint: 'Solve together with a friend.' },
  party: { label: 'Party', Icon: Users, hint: 'Open a room for the whole group.' },
};

export function MatchModePicker<T extends keyof typeof modes>({
  value, options, onChange, hint, disabled, activeClassName,
}: {
  value: T;
  options: readonly T[];
  onChange: (mode: T) => void;
  hint?: string;
  disabled?: boolean;
  activeClassName?: string;
}) {
  const { playSound } = useSound();
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-2">
      <legend className="text-xs font-black uppercase tracking-wider text-ink-soft">Mode</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-2xl border-2 border-ink bg-paper p-1">
        {options.map((id) => {
          const { Icon, label } = modes[id];
          return (
            <button
              key={id}
              type="button"
              aria-pressed={value === id}
              onClick={() => {
                playSound('click_pallo');
                onChange(id);
              }}
              className={cn(
                'flex h-11 items-center justify-center gap-1 rounded-xl text-xs font-black transition-colors',
                value === id
                  ? (activeClassName ?? 'bg-ink text-paper shadow-print-sm')
                  : 'text-ink-soft hover:bg-card hover:text-ink'
              )}
            >
              <Icon className="h-4 w-4" aria-hidden /> {label}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="text-center text-xs font-semibold leading-snug text-ink-soft">
        {hint ?? modes[value].hint}
      </p>
    </fieldset>
  );
}
