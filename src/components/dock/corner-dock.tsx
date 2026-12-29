'use client';

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { BookOpen, HelpCircle, LogOut, Moon, Settings, Sun, Users, Volume2, VolumeX } from 'lucide-react';

import { useFriendsModal } from '@/components/friends-modal-provider';
import { LobbyInviteToast } from '@/components/lobby-invite-toast';
import { MobileTabBar } from '@/components/mobile-tab-bar';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { useNotifications } from '@/components/notifications-provider';
import { GameHelpModal } from '@/components/play/game-help-modal';
import type { HowToId } from '@/components/play/how-to';
import { useSound } from '@/components/sound-provider';
import type { InGameNotifMode } from '@/lib/notifications/prefs';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { PrintScroll } from '@/components/print-scroll';
import { cn } from '@/lib/utils';

/**
 * Corner dock: sound, friends and settings, the same three buttons on every page.
 * While a game is on screen, the page registers a game context and the settings
 * button opens that game's sheet (rules, sound, leave) instead of the full settings page.
 */

export interface GameDockContext {
  /** e.g. "Trail · vs bot" */
  title: string;
  /** Interactive visual tutorial guide ID — adds a `?` Help button in the game top bar & drawer. */
  helpId?: HowToId;
  rules?: string[];
  /** Extra game-specific controls rendered in the sheet. */
  controls?: ReactNode;
  leaveLabel?: string;
  onLeave?: () => void;
}

type DockCtx = {
  set: (c: GameDockContext | null) => void;
  game: GameDockContext | null;
  openGameSheet: () => void;
  openGameHelp: () => void;
  /** A page header that shows the buttons itself; the fixed corner copy hides meanwhile. */
  claim: () => () => void;
};
const Ctx = createContext<DockCtx | null>(null);

/** Call from a game screen to make the settings button game-specific while it is mounted. */
export function useGameDock(context: GameDockContext | null) {
  const ctx = useContext(Ctx);
  const set = ctx?.set;
  useEffect(() => {
    if (!set) return;
    set(context);
    return () => set(null);
  }, [set, context]);
}

const HIDDEN_ON = ['/login', '/dev/paper'];
const noopSubscribe = () => () => {};

export function DockProvider({ children }: { children: ReactNode }) {
  const [game, setGame] = useState<GameDockContext | null>(null);
  const [sheet, setSheet] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [claims, setClaims] = useState(0);
  const claim = useCallback(() => {
    setClaims((n) => n + 1);
    return () => setClaims((n) => n - 1);
  }, []);
  const openGameSheet = useCallback(() => setSheet(true), []);
  const openGameHelp = useCallback(() => setHelpOpen(true), []);

  useEffect(() => {
    if (!game?.helpId) setHelpOpen(false);
  }, [game?.helpId]);

  const value = useMemo(
    () => ({ set: setGame, game, openGameSheet, openGameHelp, claim }),
    [game, openGameSheet, openGameHelp, claim]
  );
  return (
    <Ctx.Provider value={value}>
      {children}
      <CornerDock hidden={claims > 0} />
      {game && (
        <GameSheet
          open={sheet}
          onOpenChange={setSheet}
          game={game}
          onOpenHelp={
            game.helpId
              ? () => {
                  setSheet(false);
                  setHelpOpen(true);
                }
              : undefined
          }
        />
      )}
      {game?.helpId && (
        <GameHelpModal
          open={helpOpen}
          onClose={() => setHelpOpen(false)}
          id={game.helpId}
          fixed
        />
      )}
      <MobileTabBar />
      <LobbyInviteToast />
    </Ctx.Provider>
  );
}

function CornerDock({ hidden }: { hidden: boolean }) {
  const pathname = usePathname() ?? '/';
  // Wait for the page to say whether its header carries the buttons, so they never show twice.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);

  if (!mounted || hidden || HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;
  return <DockControls className="fixed right-3 z-40 sm:right-4" style={{ top: 'max(env(safe-area-inset-top), 0.6rem)' }} />;
}

/** Sound, friends and settings inside a page's own header (home banner, page bar). */
export function InlineDock({
  className,
  settingsOnly = false,
  compact = false,
}: {
  className?: string;
  settingsOnly?: boolean;
  compact?: boolean;
}) {
  const ctx = useContext(Ctx);
  const claim = ctx?.claim;
  useLayoutEffect(() => claim?.(), [claim]);
  return <DockControls className={className} settingsOnly={settingsOnly} compact={compact} />;
}

/** Sound, friends and settings (or settings only on focused pages like Styles). */
function DockControls({
  className,
  style,
  settingsOnly = false,
  compact = false,
}: {
  className?: string;
  style?: CSSProperties;
  settingsOnly?: boolean;
  compact?: boolean;
}) {
  const ctx = useContext(Ctx);
  const game = ctx?.game ?? null;
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const { isMuted, setIsMuted, playSound } = useSound();
  const { openFriendsModal, pendingRequestCount, unreadChatCount } = useFriendsModal();
  const unread = pendingRequestCount + unreadChatCount;

  const onSettings = () => {
    playSound('pop_tap');
    if (game) ctx?.openGameSheet();
    else if (pathname !== '/settings') router.push('/settings');
  };

  return (
    <nav aria-label="Quick controls" className={cn('flex items-center gap-1.5', className)} style={style}>
      {!settingsOnly && !game && (
        <DockButton
          label={isMuted ? 'Sound off. Turn sound on' : 'Sound on. Turn sound off'}
          pressed={!isMuted}
          compact={compact}
          onClick={() => {
            const next = !isMuted;
            setIsMuted(next);
            if (!next) playSound('pop_tap');
          }}
        >
          {isMuted ? <VolumeX className="h-[1.05rem] w-[1.05rem]" /> : <Volume2 className="h-[1.05rem] w-[1.05rem]" />}
        </DockButton>
      )}
      {!settingsOnly && (
        <>
          <DockButton
            label={unread ? `Friends and chats, ${unread} unread` : 'Friends and chats'}
            compact={compact}
            onClick={() => {
              playSound('pop_tap');
              openFriendsModal();
            }}
          >
            <Users className="h-[1.05rem] w-[1.05rem]" />
            {unread > 0 && (
              <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-ink bg-pink px-1 text-[0.62rem] font-bold text-on-pink animate-bump">
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </DockButton>
          <NotificationBell compact={compact} />
        </>
      )}
      <DockButton label={game ? 'Game settings' : 'Settings'} onClick={onSettings} current={!game && pathname === '/settings'} compact={compact}>
        <Settings className="h-[1.05rem] w-[1.05rem]" />
      </DockButton>
    </nav>
  );
}

function DockButton({
  label,
  onClick,
  children,
  pressed,
  current,
  accent,
  compact,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  pressed?: boolean;
  current?: boolean;
  accent?: boolean;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      aria-current={current ? 'page' : undefined}
      title={label}
      className={cn(
        'btn-press relative px-0 [--press:3px]',
        accent ? 'bg-sun text-on-sun' : 'bg-card',
        compact ? 'h-9 w-9' : 'h-10 w-10',
        current && 'bg-ink text-paper'
      )}
    >
      {children}
    </button>
  );
}

function GameSheet({
  open,
  onOpenChange,
  game,
  onOpenHelp,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  game: GameDockContext;
  onOpenHelp?: () => void;
}) {
  const router = useRouter();
  const { volume, setVolume, isMuted, setIsMuted, hapticsEnabled, setHapticsEnabled, playSound } = useSound();
  const { prefs, updatePrefs } = useNotifications();
  const { resolvedTheme, setTheme } = useTheme();
  const [confirmSettings, setConfirmSettings] = useState(false);
  const dark = resolvedTheme === 'dark';

  useEffect(() => {
    if (!open) setConfirmSettings(false);
  }, [open]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-[min(24rem,92vw)] flex-col gap-0 overflow-hidden border-l-2 border-ink bg-paper p-0">
        <SheetHeader className="space-y-0 px-5 pb-3 pt-6 text-left">
          <SheetTitle className="font-display text-[1.7rem] font-extrabold leading-tight">{game.title}</SheetTitle>
          <SheetDescription className="sr-only">Settings for this game</SheetDescription>
        </SheetHeader>
        <div className="mx-5 rule-thick" />

        <PrintScroll contentClassName="space-y-6 px-5 py-5">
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
            <div className="pt-1">
              <p className="mb-1.5 text-sm font-medium">In-game alerts</p>
              <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="In-game notification style">
                {(
                  [
                    { id: 'quiet', label: 'Quiet pill' },
                    { id: 'standard', label: 'Full card' },
                    { id: 'off', label: 'Muted' },
                  ] as { id: InGameNotifMode; label: string }[]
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
                        updatePrefs((prev) => ({ ...prev, inGameMode: opt.id }));
                      }}
                      className={cn(
                        'h-8 rounded-full border-[1.5px] text-xs font-extrabold transition-colors',
                        on
                          ? 'border-ink bg-cobalt text-on-cobalt shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                          : 'border-ink/25 bg-card text-ink-soft hover:border-ink hover:text-ink'
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {(onOpenHelp || (game.rules && game.rules.length > 0)) && (
            <section className="space-y-3 border-t-2 border-dashed border-ink/20 pt-5">
              <h3 className="flex items-center gap-1.5 font-display text-lg font-bold">
                <HelpCircle className="h-4 w-4 text-ink-soft" />
                Help &amp; tutorial
              </h3>
              {onOpenHelp && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('pop_tap');
                    onOpenHelp();
                  }}
                  className="btn-press h-12 w-full gap-2 bg-sun text-sm font-black text-on-sun [--press:3px]"
                >
                  <BookOpen className="h-4 w-4" strokeWidth={2.5} />
                  Visual Tutorial &amp; How to Play
                </button>
              )}
              {game.rules && game.rules.length > 0 && (
                <ul className="space-y-1.5 text-[0.92rem]">
                  {game.rules.map((r) => (
                    <li key={r} className="flex gap-2">
                      <span className="mt-[0.55rem] h-1.5 w-1.5 shrink-0 rounded-full bg-ink" aria-hidden />
                      {r}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </PrintScroll>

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
          {confirmSettings ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmSettings(false)}
                className="btn-press h-10 flex-1 bg-card text-xs [--press:2px]"
              >
                Keep playing
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmSettings(false);
                  onOpenChange(false);
                  router.push('/settings');
                }}
                className="btn-press h-10 flex-1 bg-ink text-xs text-paper [--press:2px]"
              >
                Leave to Settings
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (game.onLeave) {
                  setConfirmSettings(true);
                  return;
                }
                onOpenChange(false);
                router.push('/settings');
              }}
              className="h-10 w-full text-sm font-semibold underline decoration-ink/30 underline-offset-4 hover:decoration-pink"
            >
              All settings
            </button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
