'use client';

import { useEffect, useRef, useState } from 'react';
import { BarChart3, Globe, LogIn, LogOut, Settings, UserPlus, Volume2, VolumeX, Zap } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ProfileFrame } from '@/components/profile-frame';
import { useRewards } from '@/components/rewards-provider';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { useFirebase } from '@/components/firebase-provider';
import { useLocalStorage } from '@/hooks/use-local-storage';
import { isGuestProfile, type UserLanguage } from '@/types/user';
import { cn } from '@/lib/utils';
import { useFriendsModal } from '@/components/friends-modal-provider';
import { useSound } from '@/components/sound-provider';
import { useOnClickOutside } from '@/hooks/use-onclick-outside';

const initials = (value?: string | null) => {
  if (!value) return 'WM';
  return value
    .split(/\s+/)
    .map((segment) => segment[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
};

type UserMenuProps = {
  className?: string;
  variant?: 'chip' | 'icon';
  onOpen?: () => void;
};

export function UserMenu({ className, variant = 'chip', onOpen }: UserMenuProps) {
  const router = useRouter();
  const { user, profile, signOut, savePreferences } = useFirebase();
  const rewards = useRewards();
  const [language, setLanguage] = useLocalStorage<UserLanguage>('wordmates-lang', 'EN');
  const { openFriendsModal } = useFriendsModal();
  const { volume, isMuted, hapticsEnabled, setVolume, setIsMuted, setHapticsEnabled, playSound, triggerHaptic } = useSound();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useOnClickOutside(menuRef, () => setIsOpen(false));

  useEffect(() => {
    const preferred = profile?.preferences?.language;
    if (!preferred || preferred === language) return;
    setLanguage(preferred);
  }, [language, profile?.preferences?.language, setLanguage]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setIsOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const guest = isGuestProfile(profile);

  const handleLanguageChange = (next: UserLanguage) => {
    setLanguage(next);
    if (profile && !guest) void savePreferences({ language: next }).catch(() => {});
  };

  const go = (path: string) => {
    playSound('click');
    setIsOpen(false);
    router.push(path);
  };

  if (!user) {
    return (
      <button
        type="button"
        className={cn('btn-press h-10 bg-card px-3 text-sm [--press:3px]', variant === 'icon' && 'w-10 px-0', className)}
        onClick={() => router.push('/login')}
        aria-label="Log in"
      >
        <LogIn className="h-4 w-4" />
        {variant === 'chip' && 'Log in'}
      </button>
    );
  }

  const username = profile?.username ?? 'Player';
  const statusLabel = guest ? 'Guest' : 'Signed in';
  const hasFrame = Boolean(rewards.equipped?.frame && rewards.equipped.frame !== 'none');

  const itemClass =
    'flex w-full items-center gap-3 rounded-md px-2.5 py-2.5 text-[0.95rem] font-semibold transition-colors hover:bg-ink/[0.06] active:bg-ink/[0.1]';

  return (
    <div className="relative inline-block" ref={menuRef}>
      <button
        type="button"
        onClick={() => {
          if (!isOpen) {
            playSound('pop_tap');
            onOpen?.();
          }
          setIsOpen((v) => !v);
        }}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className={cn(
          variant === 'icon'
            ? cn('grid place-items-center rounded-full p-0 transition-transform active:scale-95', !hasFrame && 'border-2 border-ink')
            : 'flex items-center gap-3 rounded-md border-2 border-ink px-3 py-2 text-left',
          className
        )}
      >
        {variant === 'icon' && hasFrame ? (
          <ProfileFrame name={username} src={profile?.photoURL} frame={rewards.equipped?.frame} colors={rewards.frameColors} size={44} tone="card" />
        ) : (
          <Avatar className={variant === 'icon' ? 'h-full w-full' : 'h-9 w-9'}>
            <AvatarImage src={profile?.photoURL || undefined} alt={username} referrerPolicy="no-referrer" />
            <AvatarFallback className="bg-sun font-display font-bold text-on-sun">{initials(username)}</AvatarFallback>
          </Avatar>
        )}
        {variant === 'chip' ? (
          <span className="leading-tight">
            <span className="kicker block text-xs">{statusLabel}</span>
            <span className="block font-semibold">{username}</span>
          </span>
        ) : (
          <span className="sr-only">{`${statusLabel} as ${username}, open menu`}</span>
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          className="sheet animate-press-in absolute left-0 top-full z-[100] mt-2 w-[min(18.5rem,calc(100vw-2rem))] origin-top-left p-3"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="px-1 pb-2">
            <p className="kicker text-sm">{statusLabel}</p>
            <p className="truncate font-display text-2xl font-extrabold leading-tight">{username}</p>
          </div>
          <div className="rule" />

          <div className="space-y-3 py-3">
            <div className="flex items-center gap-3 px-1">
              <button
                type="button"
                onClick={() => {
                  setIsMuted(!isMuted);
                  playSound('click_pallo');
                }}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-md border-2 border-ink"
                aria-label={isMuted ? 'Unmute sounds' : 'Mute sounds'}
              >
                {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <Slider
                value={[isMuted ? 0 : volume * 100]}
                max={100}
                step={1}
                onValueChange={(vals) => {
                  setVolume(vals[0] / 100);
                  if (isMuted) setIsMuted(false);
                }}
                className={cn('w-full', isMuted && 'opacity-50')}
                aria-label="Volume"
              />
              <span className="numeral w-8 text-right text-sm">{isMuted ? 0 : Math.round(volume * 100)}</span>
            </div>
            <label className="flex items-center gap-3 px-1">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border-2 border-ink">
                <Zap className="h-4 w-4" />
              </span>
              <span className="flex-1 text-[0.95rem] font-semibold">Haptics</span>
              <Switch
                checked={hapticsEnabled}
                onCheckedChange={(checked) => {
                  setHapticsEnabled(checked);
                  if (checked) {
                    playSound('click_pallo');
                    window.setTimeout(() => triggerHaptic('medium'), 50);
                  } else {
                    playSound('cancel');
                  }
                }}
              />
            </label>
          </div>
          <div className="rule" />

          <div className="pt-2">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                handleLanguageChange(language === 'EN' ? 'EL' : 'EN');
                playSound('click');
              }}
              className={itemClass}
            >
              <Globe className="h-4 w-4" />
              <span className="flex-1 text-left">Language</span>
              <span className="text-sm font-bold text-pink">{language === 'EN' ? 'English' : 'Ελληνικά'}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                playSound('click');
                setIsOpen(false);
                openFriendsModal();
              }}
              className={itemClass}
            >
              <UserPlus className="h-4 w-4" />
              Friends & chats
            </button>
            {!guest && (
              <>
                <button type="button" role="menuitem" onClick={() => go('/statistics')} className={itemClass}>
                  <BarChart3 className="h-4 w-4" />
                  Statistics
                </button>
                <button type="button" role="menuitem" onClick={() => go('/settings')} className={itemClass}>
                  <Settings className="h-4 w-4" />
                  Profile settings
                </button>
              </>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                playSound('quick_pop');
                setIsOpen(false);
                void signOut();
              }}
              className={cn(itemClass, 'text-tomato hover:bg-tomato/10')}
            >
              <LogOut className="h-4 w-4" />
              Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
