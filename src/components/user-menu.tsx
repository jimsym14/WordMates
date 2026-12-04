'use client';

import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Globe,
  Loader2,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Settings,
  Sun,
  UserPlus,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ProfileFrame } from '@/components/profile-frame';
import { Banner, NameInk, TitleLine } from '@/components/cosmetics/looks';
import { RandomStylesControl } from '@/components/cosmetics/random-styles-control';
import { useRewards } from '@/components/rewards-provider';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { useFirebase } from '@/components/firebase-provider';
import { useLocalStorage } from '@/hooks/use-local-storage';
import { levelProgress } from '@/lib/rewards/catalog';
import { isGuestProfile, type UserLanguage } from '@/types/user';
import { cn } from '@/lib/utils';
import { useFriendsModal } from '@/components/friends-modal-provider';
import { useSound } from '@/components/sound-provider';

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
  variant?: 'chip' | 'icon' | 'custom';
  onOpen?: () => void;
  /** Optional content rendered right next to the icon avatar inside the same trigger button. */
  afterAvatar?: ReactNode;
  children?: ReactNode;
};

export function UserMenu({ className, variant = 'chip', onOpen, afterAvatar, children }: UserMenuProps) {
  const router = useRouter();
  const { user, profile, signOut, savePreferences } = useFirebase();
  const rewards = useRewards();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [language, setLanguage] = useLocalStorage<UserLanguage>('wordmates-lang', 'EN');
  const { openFriendsModal } = useFriendsModal();
  const {
    volume,
    isMuted,
    hapticsEnabled,
    setVolume,
    setIsMuted,
    setHapticsEnabled,
    playSound,
    triggerHaptic,
  } = useSound();
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const preferred = profile?.preferences?.language;
    if (!preferred || preferred === language) return;
    setLanguage(preferred);
  }, [language, profile?.preferences?.language, setLanguage]);

  const guest = isGuestProfile(profile);

  const handleLanguageChange = (next: UserLanguage) => {
    if (next === language) return;
    setLanguage(next);
    playSound('click_pallo');
    triggerHaptic('light');
    if (profile && !guest) void savePreferences({ language: next }).catch(() => {});
  };

  const go = (path: string) => {
    playSound('click');
    setIsOpen(false);
    router.push(path);
  };

  const handleLogOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    playSound('quick_pop');
    triggerHaptic('medium');
    try {
      await signOut();
      setIsOpen(false);
      router.replace('/login');
    } finally {
      setSigningOut(false);
    }
  };

  if (!user) {
    return (
      <button
        type="button"
        className={cn(
          'btn-press h-10 bg-card px-3 text-sm [--press:3px]',
          variant === 'icon' && 'w-10 px-0',
          className
        )}
        onClick={() => router.push('/login')}
        aria-label="Log in"
      >
        <LogIn className="h-4 w-4" />
        {variant === 'chip' && 'Log in'}
      </button>
    );
  }

  const username = profile?.username ?? user.displayName ?? 'Player';
  const statusLabel = guest ? 'Guest' : 'Signed in';
  const hasFrame = Boolean(rewards.equipped?.frame && rewards.equipped.frame !== 'none');
  const st = rewards.state;
  const prog = levelProgress(st?.xp ?? 0);
  const activeTheme = mounted ? theme ?? 'system' : 'system';
  const resolvedLabel = mounted && resolvedTheme ? (resolvedTheme === 'dark' ? 'Dark' : 'Light') : null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          playSound('pop_tap');
          triggerHaptic('light');
          onOpen?.();
          setIsOpen(true);
        }}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className={cn(
          variant === 'custom'
            ? 'group flex min-w-0 items-center gap-2.5 rounded-lg text-left transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt'
            : variant === 'icon' && afterAvatar
              ? 'group flex min-w-0 items-center gap-2.5 rounded-lg p-0 text-left transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt'
              : variant === 'icon'
                ? cn(
                    'grid place-items-center rounded-full p-0 transition-transform active:scale-95',
                    !hasFrame && 'border-2 border-ink'
                  )
                : 'flex items-center gap-3 rounded-md border-2 border-ink px-3 py-2 text-left',
          className
        )}
      >
        {variant === 'custom' && children ? (
          children
        ) : (
          <>
            {variant === 'icon' && hasFrame ? (
              <span className="shrink-0">
                <ProfileFrame
                  name={username}
                  src={profile?.photoURL}
                  frame={rewards.equipped?.frame}
                  colors={rewards.frameColors}
                  size={44}
                  tone="card"
                />
              </span>
            ) : (
              <Avatar
                className={cn(
                  variant === 'icon' ? 'h-11 w-11 shrink-0' : 'h-9 w-9 shrink-0',
                  variant === 'icon' && afterAvatar && 'border-2 border-ink'
                )}
              >
                <AvatarImage src={profile?.photoURL || undefined} alt={username} referrerPolicy="no-referrer" />
                <AvatarFallback className="bg-sun font-display font-bold text-on-sun">
                  {initials(username)}
                </AvatarFallback>
              </Avatar>
            )}
            {afterAvatar ? (
              afterAvatar
            ) : variant === 'chip' ? (
              <span className="leading-tight">
                <span className="kicker block text-xs">{statusLabel}</span>
                <span className="block font-semibold">{username}</span>
              </span>
            ) : (
              <span className="sr-only">{`${statusLabel} as ${username}, open profile menu`}</span>
            )}
          </>
        )}
      </button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-[26rem] gap-0 overflow-hidden p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>{username}</DialogTitle>
            <DialogDescription>Personal profile, appearance, sound, and account controls.</DialogDescription>
          </DialogHeader>

          {/* Identity Masthead */}
          <Banner
            banner={rewards.equipped?.banner}
            colors={rewards.bannerColors}
            className="relative border-b-2 border-ink px-4 pb-4 pt-4 pr-14"
          >
            <div className="relative flex items-center gap-3.5">
              <div className="shrink-0">
                <ProfileFrame
                  name={username}
                  src={profile?.photoURL}
                  frame={rewards.equipped?.frame}
                  colors={rewards.frameColors}
                  size={66}
                  tone="card"
                />
              </div>
              <div className="min-w-0 flex-1 rounded-xl border-2 border-ink bg-paper/95 px-3 py-2 shadow-print-sm backdrop-blur-[2px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[0.65rem] font-extrabold uppercase tracking-[0.12em] text-ink-soft">
                    {guest ? 'Guest Pass' : `Level ${prog.level}`}
                  </span>
                  {st?.isDev && (
                    <span className="rounded-full border border-ink bg-cobalt px-1.5 py-px text-[0.6rem] font-extrabold uppercase tracking-wider text-on-cobalt">
                      Dev
                    </span>
                  )}
                  {!guest && st && (
                    <span className="ml-auto inline-flex items-center rounded-md border-[1.5px] border-ink bg-sun px-1.5 py-px font-display text-xs font-extrabold text-on-sun">
                      <span className="numeral">{st.coins}</span>&nbsp;¢
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate font-display text-xl font-extrabold leading-tight">
                  <NameInk ink={rewards.equipped?.ink}>{username}</NameInk>
                </p>
                <TitleLine title={rewards.equipped?.title} />
              </div>
            </div>

            {!guest && st && (
              <div className="relative mt-3 rounded-lg border-[1.5px] border-ink bg-paper/95 px-2.5 py-1.5 shadow-print-sm">
                <div className="flex items-center justify-between text-[0.7rem] font-bold">
                  <span className="text-ink">Next level</span>
                  <span className="numeral text-ink-soft">
                    {prog.into} / {prog.span} XP
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full border-[1.5px] border-ink bg-card">
                  <div
                    className="h-full bg-pink transition-[width] duration-500"
                    style={{ width: `${Math.max(4, Math.round(prog.pct * 100))}%` }}
                  />
                </div>
              </div>
            )}
          </Banner>

          {/* Controls & Navigation */}
          <div className="space-y-4 bg-paper p-4">
            {/* Appearance / Dark Mode Toggle */}
            <section aria-label="Appearance">
              <div className="mb-1.5 flex items-baseline justify-between px-0.5">
                <span className="text-[0.68rem] font-extrabold uppercase tracking-[0.14em] text-ink-soft">
                  Appearance
                </span>
                {activeTheme === 'system' && resolvedLabel && (
                  <span className="text-[0.7rem] font-semibold text-ink-soft">
                    System ({resolvedLabel})
                  </span>
                )}
              </div>
              <div
                role="radiogroup"
                aria-label="Color theme"
                className="grid grid-cols-3 gap-1.5 rounded-xl border-2 border-ink bg-paper-sunk p-1 shadow-print-sm"
              >
                {(
                  [
                    ['light', 'Light', Sun],
                    ['dark', 'Dark', Moon],
                    ['system', 'Auto', Monitor],
                  ] as const
                ).map(([value, label, Icon]) => {
                  const selected = activeTheme === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        playSound('click_pallo');
                        triggerHaptic('light');
                        setTheme(value);
                      }}
                      className={cn(
                        'flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-extrabold transition-all',
                        selected
                          ? 'border-[1.5px] border-ink bg-ink text-paper shadow-print-sm'
                          : 'border-[1.5px] border-transparent text-ink-soft hover:bg-card/70 hover:text-ink'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  );
                })}
              </div>
              <RandomStylesControl variant="compact" className="mt-2.5" />
            </section>

            {/* Sound, Haptics & Language */}
            <section
              aria-label="Sound and feel"
              className="space-y-3 rounded-xl border-2 border-ink bg-card p-3 shadow-print-sm"
            >
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const nextMuted = !isMuted;
                    setIsMuted(nextMuted);
                    if (!nextMuted) playSound('click_pallo');
                    triggerHaptic('light');
                  }}
                  className={cn(
                    'grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-ink transition-colors',
                    isMuted ? 'bg-paper-sunk text-ink-soft' : 'bg-sun text-on-sun'
                  )}
                  aria-label={isMuted ? 'Unmute sounds' : 'Mute sounds'}
                >
                  {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <Slider
                  value={[isMuted ? 0 : Math.round(volume * 100)]}
                  max={100}
                  step={1}
                  onValueChange={(vals) => {
                    const next = vals[0];
                    setVolume(next / 100);
                    if (isMuted && next > 0) setIsMuted(false);
                  }}
                  onValueCommit={() => playSound('click_pallo')}
                  className={cn('w-full', isMuted && 'opacity-50')}
                  aria-label="Volume"
                />
                <span className="numeral w-9 text-right text-xs font-extrabold text-ink">
                  {isMuted ? 0 : Math.round(volume * 100)}%
                </span>
              </div>

              <div className="h-px bg-ink/12" />

              <div className="flex items-center justify-between gap-3">
                <label htmlFor="wm-menu-haptics" className="flex flex-1 cursor-pointer items-center gap-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-ink bg-paper text-ink">
                    <Zap className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-bold text-ink">Haptics</span>
                </label>
                <Switch
                  id="wm-menu-haptics"
                  checked={hapticsEnabled}
                  onCheckedChange={(checked) => {
                    setHapticsEnabled(checked);
                    if (checked) {
                      playSound('click_pallo');
                      window.setTimeout(() => triggerHaptic('medium'), 40);
                    } else {
                      playSound('cancel');
                    }
                  }}
                />
              </div>

              <div className="h-px bg-ink/12" />

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-ink bg-paper text-ink">
                    <Globe className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-bold text-ink">Dictionary</span>
                </div>
                <div
                  role="radiogroup"
                  aria-label="Dictionary language"
                  className="inline-flex rounded-lg border-2 border-ink bg-paper-sunk p-0.5"
                >
                  {(
                    [
                      ['EN', 'EN'],
                      ['EL', 'ΕΛ'],
                    ] as const
                  ).map(([code, label]) => {
                    const active = language === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => handleLanguageChange(code)}
                        className={cn(
                          'rounded-md px-2.5 py-1 text-xs font-extrabold transition-colors',
                          active ? 'bg-pink text-on-pink shadow-print-sm' : 'text-ink-soft hover:text-ink'
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Quick Destinations */}
            <nav aria-label="Account destinations" className="grid grid-cols-2 gap-2">
              <NavTile
                icon={Palette}
                label="Styles"
                hint="Packs & locker"
                accent="bg-pink text-on-pink"
                onClick={() => go('/styles')}
              />
              <NavTile
                icon={UserPlus}
                label="Friends"
                hint="Chats & invites"
                accent="bg-cobalt text-on-cobalt"
                onClick={() => {
                  playSound('click');
                  setIsOpen(false);
                  window.setTimeout(() => openFriendsModal(), 0);
                }}
              />
              {!guest ? (
                <>
                  <NavTile
                    icon={BarChart3}
                    label="Statistics"
                    hint="Streaks & rank"
                    accent="bg-kelly text-on-kelly"
                    onClick={() => go('/statistics')}
                  />
                  <NavTile
                    icon={Settings}
                    label="Settings"
                    hint="Profile & codes"
                    accent="bg-sun text-on-sun"
                    onClick={() => go('/settings')}
                  />
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleLogOut()}
                  disabled={signingOut}
                  className="col-span-2 flex items-center justify-between gap-3 rounded-xl border-2 border-ink bg-sun/25 px-3 py-2.5 text-left transition-transform hover:-translate-y-0.5 active:translate-y-0"
                >
                  <span className="flex items-center gap-2.5">
                    <span className="grid h-8 w-8 place-items-center rounded-lg border-2 border-ink bg-sun text-on-sun">
                      <LogIn className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-sm font-extrabold text-ink">Sign in or create account</span>
                      <span className="block text-[0.7rem] text-ink-soft">Save stats, coins, and styles</span>
                    </span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-soft" />
                </button>
              )}
            </nav>

            {/* Sign out footer */}
            <div className="flex items-center justify-between gap-3 border-t-2 border-ink/15 pt-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-ink-soft">
                  {guest ? 'Guest session on this device' : profile?.email ?? user.email ?? username}
                </p>
              </div>
              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleLogOut()}
                className="btn-press inline-flex h-10 shrink-0 items-center justify-center gap-1.5 bg-tomato px-4 text-xs font-extrabold text-on-tomato [--press:3px] disabled:opacity-60"
              >
                {signingOut ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
                {signingOut ? 'Signing out…' : 'Log out'}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function NavTile({
  icon: Icon,
  label,
  hint,
  accent,
  onClick,
}: {
  icon: typeof Palette;
  label: string;
  hint: string;
  accent: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex items-center gap-2.5 rounded-xl border-2 border-ink bg-card p-2.5 text-left shadow-print-sm transition-transform hover:-translate-y-0.5 active:translate-y-0"
    >
      <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg border-2 border-ink', accent)}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-sm font-extrabold leading-tight text-ink">{label}</span>
        <span className="block truncate text-[0.68rem] font-medium text-ink-soft">{hint}</span>
      </span>
      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-ink-soft transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
    </button>
  );
}
