'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { LogOut, Moon, Settings, Sun, Users, Volume2, VolumeX } from 'lucide-react';

import { useFriendsModal } from '@/components/friends-modal-provider';
import { LobbyInviteToast } from '@/components/lobby-invite-toast';
import { MobileTabBar } from '@/components/mobile-tab-bar';
import { useSound } from '@/components/sound-provider';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

/**
 * Corner dock: sound, friends and settings, the same three buttons on every page.
 * While a game is on screen, the page registers a game context and the settings
 * button opens that game's sheet (rules, sound, leave) instead of the full settings page.
 */

export interface GameDockContext {
  /** e.g. "Trail · vs bot" */
  title: string;
  rules?: string[];
  /** Extra game-specific controls rendered in the sheet. */
  controls?: ReactNode;
  leaveLabel?: string;
  onLeave?: () => void;
}

const Ctx = createContext<{ set: (c: GameDockContext | null) => void } | null>(null);

/** Call from a game screen to make the settings button game-specific while it is mounted. */
export function useGameDock(context: GameDockContext | null) {
  const ctx = useContext(Ctx);
  useEffect(() => {
    if (!ctx) return;
    ctx.set(context);
    return () => ctx.set(null);
  }, [ctx, context]);
}

const HIDDEN_ON = ['/login', '/dev/paper'];

export function DockProvider({ children }: { children: ReactNode }) {
  const [game, setGame] = useState<GameDockContext | null>(null);
  const value = useMemo(() => ({ set: setGame }), []);
  return (
    <Ctx.Provider value={value}>
      {children}
      <CornerDock game={game} />
      <MobileTabBar />
      <LobbyInviteToast />
    </Ctx.Provider>
  );
}

function CornerDock({ game }: { game: GameDockContext | null }) {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const { isMuted, setIsMuted, playSound } = useSound();
  const { openFriendsModal, pendingRequestCount, unreadChatCount } = useFriendsModal();
  const [sheet, setSheet] = useState(false);
  const unread = pendingRequestCount + unreadChatCount;

  if (HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;

  const onSettings = () => {
    playSound('pop_tap');
    if (game) setSheet(true);
    else if (pathname !== '/settings') router.push('/settings');
  };

  return (
    <>
      <nav
        aria-label="Quick controls"
        className="fixed right-3 z-40 flex items-center gap-1.5 sm:right-4"
        style={{ top: 'max(env(safe-area-inset-top), 0.6rem)' }}
      >
        <DockButton
          label={isMuted ? 'Sound off. Turn sound on' : 'Sound on. Turn sound off'}
          pressed={!isMuted}
          onClick={() => {
            const next = !isMuted;
            setIsMuted(next);
            if (!next) playSound('pop_tap');
          }}
        >
          {isMuted ? <VolumeX className="h-[1.1rem] w-[1.1rem]" /> : <Volume2 className="h-[1.1rem] w-[1.1rem]" />}
        </DockButton>
        <DockButton
          label={unread ? `Friends and chats, ${unread} unread` : 'Friends and chats'}
          onClick={() => {
            playSound('pop_tap');
            openFriendsModal();
          }}
        >
          <Users className="h-[1.1rem] w-[1.1rem]" />
          {unread > 0 && (
            <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-ink bg-pink px-1 text-[0.62rem] font-bold text-on-pink animate-bump">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </DockButton>
        <DockButton label={game ? 'Game settings' : 'Settings'} onClick={onSettings} current={!game && pathname === '/settings'}>
          <Settings className="h-[1.1rem] w-[1.1rem]" />
        </DockButton>
      </nav>
      {game && <GameSheet open={sheet} onOpenChange={setSheet} game={game} />}
    </>
  );
}

function DockButton({
  label,
  onClick,
  children,
  pressed,
  current,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  pressed?: boolean;
  current?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      aria-current={current ? 'page' : undefined}
      className={cn('btn-press relative h-10 w-10 bg-card px-0 [--press:3px]', current && 'bg-ink text-paper')}
    >
      {children}
    </button>
  );
}

function GameSheet({ open, onOpenChange, game }: { open: boolean; onOpenChange: (o: boolean) => void; game: GameDockContext }) {
  const router = useRouter();
  const { volume, setVolume, isMuted, setIsMuted, hapticsEnabled, setHapticsEnabled, playSound } = useSound();
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === 'dark';

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-[min(24rem,92vw)] flex-col gap-0 overflow-y-auto border-l-2 border-ink bg-paper p-0">
        <SheetHeader className="space-y-0 px-5 pb-3 pt-6 text-left">
          <SheetTitle className="font-display text-[1.7rem] font-extrabold leading-tight">{game.title}</SheetTitle>
          <SheetDescription className="sr-only">Settings for this game</SheetDescription>
        </SheetHeader>
        <div className="mx-5 rule-thick" />

        <div className="flex-1 space-y-6 px-5 py-5">
          {game.rules && game.rules.length > 0 && (
            <section>
              <h3 className="font-display text-lg font-bold">How it works</h3>
              <ul className="mt-2 space-y-1.5 text-[0.95rem]">
                {game.rules.map((r) => (
                  <li key={r} className="flex gap-2">
                    <span className="mt-[0.55rem] h-1.5 w-1.5 shrink-0 rounded-full bg-ink" aria-hidden />
                    {r}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {game.controls}

          <section className="space-y-4">
            <h3 className="font-display text-lg font-bold">Sound and screen</h3>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                aria-pressed={!isMuted}
                aria-label={isMuted ? 'Turn sound on' : 'Turn sound off'}
                className="btn-press h-10 w-10 shrink-0 bg-card px-0 [--press:3px]"
              >
                {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <Slider
                value={[Math.round(volume * 100)]}
                max={100}
                step={5}
                onValueChange={([v]) => setVolume(v / 100)}
                onValueCommit={() => playSound('click_pallo')}
                disabled={isMuted}
                aria-label="Volume"
                className="flex-1"
              />
            </div>
            <label className="flex items-center justify-between gap-3">
              <span className="font-medium">Vibration</span>
              <Switch checked={hapticsEnabled} onCheckedChange={setHapticsEnabled} />
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 font-medium">
                {dark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />} Dark mode
              </span>
              <Switch checked={dark} onCheckedChange={(on) => setTheme(on ? 'dark' : 'light')} />
            </label>
          </section>
        </div>

        <div className="space-y-2 border-t-2 border-ink px-5 py-4 pb-safe">
          {game.onLeave && (
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                game.onLeave?.();
              }}
              className="btn-press h-12 w-full bg-tomato text-on-tomato [--press:4px]"
            >
              <LogOut className="h-4 w-4" /> {game.leaveLabel ?? 'Leave game'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              router.push('/settings');
            }}
            className="h-10 w-full text-sm font-semibold underline decoration-ink/30 underline-offset-4 hover:decoration-pink"
          >
            All settings
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
