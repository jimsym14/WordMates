'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  Inbox,
  MessageSquare,
  Monitor,
  Moon,
  RefreshCw,
  RotateCcw,
  Send,
  Smartphone,
  Sun,
} from 'lucide-react';
import { useTheme } from 'next-themes';

import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import {
  FEEDBACK_STYLE_PARTS,
  FEEDBACK_VISIBILITY_ISSUES,
  STYLE_PART_LABEL,
  VISIBILITY_ISSUE_LABEL,
  type FeedbackEntry,
  type FeedbackKind,
  type FeedbackLayout,
  type FeedbackStylePart,
  type FeedbackVisibilityIssue,
} from '@/lib/feedback';
import { CATALOG_BY_ID, DEFAULT_EQUIPPED, type Slot } from '@/lib/rewards/catalog';
import { SocialClientError, socialGet, socialPost, socialRequest } from '@/lib/social-client';
import { cn } from '@/lib/utils';

const DETECT_MOBILE_BREAKPOINT = 640;

function detectCurrentLayout(): { layout: FeedbackLayout; width: number; height: number } {
  if (typeof window === 'undefined') return { layout: 'desktop', width: 0, height: 0 };
  const width = Math.round(window.innerWidth);
  const height = Math.round(window.innerHeight);
  const layout: FeedbackLayout = width < DETECT_MOBILE_BREAKPOINT ? 'mobile' : 'desktop';
  return { layout, width, height };
}

function itemName(slot: Slot, key: string): string {
  return CATALOG_BY_ID.get(`${slot}:${key}`)?.name ?? key;
}

/**
 * Simple, straightforward feedback form for Settings:
 *  - "Styles & visibility" mode captures every active style selection, colour mode,
 *    detected + user-confirmed mobile/desktop layout, affected parts and issue type.
 *  - "General" mode captures quick notes with layout context.
 *  - Developer accounts also get an inline Feedback Pool viewer to review & resolve items.
 */
export function FeedbackSection() {
  const { state, equipped, randomStyles, frameColors, bannerColors } = useRewards();
  const { theme, resolvedTheme } = useTheme();
  const { playSound, triggerHaptic } = useSound();
  const { toast } = useToast();

  const [kind, setKind] = useState<FeedbackKind>('styles');
  const [detected, setDetected] = useState<{ layout: FeedbackLayout; width: number; height: number }>({
    layout: 'desktop',
    width: 0,
    height: 0,
  });
  const [reportedLayout, setReportedLayout] = useState<FeedbackLayout>('desktop');
  const [layoutTouched, setLayoutTouched] = useState(false);

  const [colorMode, setColorMode] = useState<'light' | 'dark'>('dark');
  const [colorModeTouched, setColorModeTouched] = useState(false);
  const [parts, setParts] = useState<FeedbackStylePart[]>(['keyboard']);
  const [issue, setIssue] = useState<FeedbackVisibilityIssue>('too-dark');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentOnce, setSentOnce] = useState(false);

  // Sync detected layout and viewport on mount + resize.
  useEffect(() => {
    const sync = () => {
      const next = detectCurrentLayout();
      setDetected(next);
      if (!layoutTouched) setReportedLayout(next.layout);
    };
    sync();
    window.addEventListener('resize', sync, { passive: true });
    return () => window.removeEventListener('resize', sync);
  }, [layoutTouched]);

  // Keep colour mode synced with current resolvedTheme until the user explicitly overrides it.
  useEffect(() => {
    if (colorModeTouched) return;
    if (resolvedTheme === 'light' || resolvedTheme === 'dark') {
      setColorMode(resolvedTheme);
    }
  }, [resolvedTheme, colorModeTouched]);

  const activeEquipped = useMemo<Record<Slot, string>>(
    () => ({ ...DEFAULT_EQUIPPED, ...(equipped ?? {}) }),
    [equipped]
  );

  const equippedNames = useMemo<Record<Slot, string>>(
    () => ({
      theme: itemName('theme', activeEquipped.theme),
      tiles: itemName('tiles', activeEquipped.tiles),
      keys: itemName('keys', activeEquipped.keys),
      paper: itemName('paper', activeEquipped.paper),
      frame: itemName('frame', activeEquipped.frame),
      banner: itemName('banner', activeEquipped.banner),
      ink: itemName('ink', activeEquipped.ink),
      title: itemName('title', activeEquipped.title),
    }),
    [activeEquipped]
  );

  const togglePart = (part: FeedbackStylePart) => {
    playSound('click_pallo');
    triggerHaptic('light');
    setParts((prev) =>
      prev.includes(part)
        ? prev.length > 1
          ? prev.filter((p) => p !== part)
          : prev
        : [...prev, part]
    );
  };

  const canSubmit =
    !busy &&
    (kind === 'styles' ? parts.length > 0 : message.trim().length >= 3);

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    try {
      const themeSetting =
        theme === 'light' || theme === 'dark' || theme === 'system' ? theme : undefined;
      await socialPost('/api/feedback', {
        kind,
        reportedLayout,
        detectedLayout: detected.layout,
        viewport: detected.width > 0 ? { width: detected.width, height: detected.height } : undefined,
        message: message.trim(),
        ...(kind === 'styles'
          ? {
              styles: {
                colorMode,
                themeSetting,
                affectedParts: parts,
                issue,
                equipped: activeEquipped,
                equippedNames,
                customColors: {
                  frame: frameColors,
                  banner: bannerColors,
                },
                randomEnabled: randomStyles.enabled,
              },
            }
          : {}),
      });
      playSound('success_green');
      triggerHaptic('medium');
      setMessage('');
      setSentOnce(true);
      toast({ title: 'Feedback sent', description: 'Saved to the feedback pool. Thank you!' });
    } catch (e) {
      toast({
        variant: 'destructive',
        title: 'Couldn’t send feedback',
        description: e instanceof SocialClientError ? e.message : 'Try again in a moment.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="sheet p-4 sm:p-5">
        {/* Kind picker: Styles & visibility vs General */}
        <div
          role="radiogroup"
          aria-label="Feedback topic"
          className="grid grid-cols-2 gap-2"
        >
          {(
            [
              ['styles', 'Styles & visibility', Eye],
              ['general', 'General', MessageSquare],
            ] as const
          ).map(([id, label, Icon]) => {
            const on = kind === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  playSound('click_pallo');
                  triggerHaptic('light');
                  setKind(id);
                  setSentOnce(false);
                }}
                className={cn(
                  'btn-press h-11 gap-1.5 px-3 text-xs sm:text-sm [--press:3px]',
                  on ? 'bg-cobalt text-on-cobalt' : 'bg-paper text-ink'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Layout confirmation: auto-detected + asks user */}
        <div className="mt-4 space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-[0.1em] text-ink-soft">
              Which layout?
            </span>
            <span className="text-xs text-ink-soft">
              Current: <b className="text-ink">{detected.layout === 'mobile' ? 'Mobile' : 'Desktop'}</b>
            </span>
          </div>
          <div role="radiogroup" aria-label="Layout" className="grid grid-cols-2 gap-2">
            {(
              [
                ['mobile', 'Mobile', Smartphone],
                ['desktop', 'Desktop', Monitor],
              ] as const
            ).map(([id, label, Icon]) => {
              const on = reportedLayout === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    playSound('click_pallo');
                    triggerHaptic('light');
                    setLayoutTouched(true);
                    setReportedLayout(id);
                  }}
                  className={cn(
                    'flex h-10 items-center justify-center gap-1.5 rounded-md border-2 text-xs font-extrabold transition-all sm:text-sm',
                    on
                      ? 'border-ink bg-ink text-paper shadow-print-sm -translate-y-px'
                      : 'border-ink/30 bg-paper text-ink hover:border-ink'
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                  {detected.layout === id && (
                    <span className={cn('text-[0.65rem] font-semibold', on ? 'opacity-80' : 'text-ink-soft')}>
                      (now)
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {kind === 'styles' && (
          <div className="mt-4 space-y-4">
            {/* Light / Dark mode */}
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-[0.1em] text-ink-soft">
                  Mode
                </span>
                <span className="text-xs text-ink-soft">
                  Current: <b className="text-ink">{resolvedTheme === 'dark' ? 'Dark' : 'Light'}</b>
                </span>
              </div>
              <div role="radiogroup" aria-label="Light or dark mode" className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['dark', 'Dark mode', Moon],
                    ['light', 'Light mode', Sun],
                  ] as const
                ).map(([id, label, Icon]) => {
                  const on = colorMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        playSound('click_pallo');
                        triggerHaptic('light');
                        setColorModeTouched(true);
                        setColorMode(id);
                      }}
                      className={cn(
                        'flex h-9 items-center justify-center gap-1.5 rounded-md border-2 text-xs font-extrabold transition-all sm:text-sm',
                        on
                          ? 'border-ink bg-ink text-paper shadow-print-sm -translate-y-px'
                          : 'border-ink/30 bg-paper text-ink hover:border-ink'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Affected parts (multi-select) */}
            <div className="space-y-1.5">
              <span className="block text-xs font-extrabold uppercase tracking-[0.1em] text-ink-soft">
                What’s affected? <span className="font-medium normal-case tracking-normal">(pick any)</span>
              </span>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Affected style parts">
                {FEEDBACK_STYLE_PARTS.map((p) => {
                  const on = parts.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => togglePart(p.id)}
                      className={cn(
                        'inline-flex h-8 items-center gap-1 rounded-full border-2 px-3 text-xs font-extrabold transition-all',
                        on
                          ? 'border-ink bg-pink text-on-pink shadow-[2px_2px_0_var(--shadow-ink)] -translate-y-px'
                          : 'border-ink/30 bg-paper text-ink hover:border-ink'
                      )}
                    >
                      {on && <Check className="h-3 w-3 shrink-0" strokeWidth={3} />}
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick issue tag */}
            <div className="space-y-1.5">
              <span className="block text-xs font-extrabold uppercase tracking-[0.1em] text-ink-soft">
                What looks off?
              </span>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Visibility issue">
                {FEEDBACK_VISIBILITY_ISSUES.map((opt) => {
                  const on = issue === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        playSound('click_pallo');
                        triggerHaptic('light');
                        setIssue(opt.id);
                      }}
                      className={cn(
                        'inline-flex h-8 items-center rounded-full border-2 px-3 text-xs font-extrabold transition-all',
                        on
                          ? 'border-ink bg-sun text-on-sun shadow-[2px_2px_0_var(--shadow-ink)] -translate-y-px'
                          : 'border-ink/30 bg-paper text-ink hover:border-ink'
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Auto-captured active styles snapshot */}
            <div className="rounded-md border border-dashed border-ink/30 bg-paper-sunk/60 px-3 py-2">
              <p className="text-[0.68rem] font-extrabold uppercase tracking-[0.1em] text-ink-soft">
                Auto-attached from your current look
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1 text-[0.72rem] font-semibold text-ink">
                <span className="rounded border border-ink/20 bg-card px-1.5 py-0.5">
                  Theme: <b>{equippedNames.theme}</b>
                </span>
                <span className="rounded border border-ink/20 bg-card px-1.5 py-0.5">
                  Keyboard: <b>{equippedNames.keys}</b>
                </span>
                <span className="rounded border border-ink/20 bg-card px-1.5 py-0.5">
                  Tiles: <b>{equippedNames.tiles}</b>
                </span>
                <span className="rounded border border-ink/20 bg-card px-1.5 py-0.5">
                  Board: <b>{equippedNames.paper}</b>
                </span>
                {activeEquipped.banner !== 'none' && (
                  <span className="rounded border border-ink/20 bg-card px-1.5 py-0.5">
                    Banner: <b>{equippedNames.banner}</b>
                  </span>
                )}
                {activeEquipped.frame !== 'none' && (
                  <span className="rounded border border-ink/20 bg-card px-1.5 py-0.5">
                    Frame: <b>{equippedNames.frame}</b>
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Short note */}
        <div className="mt-4 space-y-1.5">
          <label
            htmlFor="wm-feedback-note"
            className="block text-xs font-extrabold uppercase tracking-[0.1em] text-ink-soft"
          >
            Note {kind === 'styles' && <span className="font-medium normal-case tracking-normal">(optional)</span>}
          </label>
          <textarea
            id="wm-feedback-note"
            rows={3}
            maxLength={1000}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (sentOnce) setSentOnce(false);
            }}
            placeholder={
              kind === 'styles'
                ? 'e.g. Dark mode Luna XP keyboard letters are too dark to read'
                : 'Tell us what felt off or what you’d like to see…'
            }
            className="w-full resize-y rounded-md border-2 border-ink bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-soft/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {sentOnce ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-kelly">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> Saved to feedback pool
            </span>
          ) : (
            <span className="text-xs text-ink-soft">
              {kind === 'styles'
                ? 'Your current style setup is included automatically.'
                : 'Sent straight to the feedback pool.'}
            </span>
          )}
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => void submit()}
            className="btn-press ml-auto h-10 bg-pink px-4 text-sm text-on-pink [--press:3px] disabled:opacity-45"
          >
            <Send className="h-3.5 w-3.5" />
            {busy ? 'Sending…' : 'Send feedback'}
          </button>
        </div>
      </div>

      {/* Dev-only inline Feedback Pool viewer */}
      {state?.isDev && <DevFeedbackPool />}
    </div>
  );
}

function DevFeedbackPool() {
  const { playSound } = useSound();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<'open' | 'resolved' | 'all'>('open');
  const [items, setItems] = useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await socialGet<{ items: FeedbackEntry[] }>('/api/feedback?status=all');
      setItems(res.items ?? []);
    } catch (e) {
      toast({
        variant: 'destructive',
        title: 'Couldn’t load feedback pool',
        description: e instanceof SocialClientError ? e.message : 'Try again.',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  const setStatus = async (id: string, status: 'open' | 'resolved') => {
    setBusyId(id);
    try {
      const res = await socialRequest<{ ok: boolean }>('/api/feedback', {
        method: 'PATCH',
        body: JSON.stringify({ id, status }),
      });
      if (res.ok) {
        setItems((prev) => prev.map((it) => (it.id === id ? { ...it, status } : it)));
        playSound(status === 'resolved' ? 'success_green' : 'click_pallo');
      }
    } catch {
      toast({ variant: 'destructive', title: 'Couldn’t update item' });
    } finally {
      setBusyId(null);
    }
  };

  const openCount = items.filter((i) => i.status === 'open').length;
  const shown = items.filter((i) => filter === 'all' || i.status === filter);

  return (
    <div className="rounded-md border-2 border-ink bg-card shadow-print-sm">
      <button
        type="button"
        onClick={() => {
          playSound('click_pallo');
          setOpen((v) => !v);
        }}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          <Inbox className="h-4 w-4 text-cobalt" />
          <span className="font-display text-base font-extrabold">Feedback pool</span>
          <span className="rounded-full border border-ink bg-cobalt px-1.5 py-px text-[0.62rem] font-extrabold uppercase tracking-wider text-on-cobalt">
            Dev
          </span>
          {items.length > 0 && (
            <span className="numeral rounded-full bg-pink px-1.5 text-xs font-black text-on-pink">
              {openCount} open
            </span>
          )}
        </span>
        <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="border-t-2 border-ink/20 px-4 pb-4 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1" role="tablist" aria-label="Filter feedback pool">
              {(['open', 'resolved', 'all'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  role="tab"
                  aria-selected={filter === f}
                  onClick={() => setFilter(f)}
                  className={cn(
                    'h-7 rounded-full border-[1.5px] px-2.5 text-xs font-bold capitalize',
                    filter === f ? 'border-ink bg-ink text-paper' : 'border-ink/25 bg-paper text-ink-soft hover:text-ink'
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex h-7 items-center gap-1 rounded-md border-[1.5px] border-ink bg-paper px-2 text-xs font-bold hover:bg-ink/5 disabled:opacity-50"
            >
              <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} />
              Refresh
            </button>
          </div>

          {loading && items.length === 0 ? (
            <p className="py-6 text-center text-xs text-ink-soft">Loading feedback pool…</p>
          ) : shown.length === 0 ? (
            <p className="py-6 text-center text-xs text-ink-soft">
              {filter === 'open' ? 'No open feedback right now.' : 'No feedback entries yet.'}
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {shown.map((entry) => (
                <li
                  key={entry.id}
                  className={cn(
                    'rounded-md border-[1.5px] border-ink bg-paper p-3 text-xs',
                    entry.status === 'resolved' && 'opacity-65'
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'rounded-full border border-ink px-2 py-0.5 text-[0.65rem] font-extrabold uppercase',
                          entry.kind === 'styles' ? 'bg-cobalt text-on-cobalt' : 'bg-paper-sunk text-ink'
                        )}
                      >
                        {entry.kind === 'styles' ? 'Styles' : 'General'}
                      </span>
                      <span className="rounded border border-ink/25 bg-card px-1.5 py-0.5 font-bold">
                        {entry.layout.reported === 'mobile' ? 'Mobile' : 'Desktop'}
                        {entry.layout.viewport ? ` · ${entry.layout.viewport.width}×${entry.layout.viewport.height}` : ''}
                      </span>
                      {entry.styles && (
                        <>
                          <span className="rounded border border-ink/25 bg-card px-1.5 py-0.5 font-bold capitalize">
                            {entry.styles.colorMode}
                          </span>
                          <span className="rounded border border-ink bg-sun px-1.5 py-0.5 font-extrabold text-on-sun">
                            {VISIBILITY_ISSUE_LABEL[entry.styles.issue] ?? entry.styles.issue}
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() => void setStatus(entry.id, entry.status === 'open' ? 'resolved' : 'open')}
                      className={cn(
                        'inline-flex h-7 items-center gap-1 rounded border-[1.5px] border-ink px-2 text-[0.7rem] font-extrabold',
                        entry.status === 'open' ? 'bg-kelly text-on-kelly' : 'bg-card text-ink'
                      )}
                    >
                      {entry.status === 'open' ? (
                        <>
                          <Check className="h-3 w-3" /> Done
                        </>
                      ) : (
                        <>
                          <RotateCcw className="h-3 w-3" /> Reopen
                        </>
                      )}
                    </button>
                  </div>

                  {entry.styles && (
                    <div className="mt-2 space-y-1">
                      <div className="flex flex-wrap gap-1">
                        {entry.styles.affectedParts.map((part) => (
                          <span key={part} className="rounded-full bg-pink/15 px-2 py-0.5 text-[0.68rem] font-bold text-ink">
                            {STYLE_PART_LABEL[part] ?? part}
                          </span>
                        ))}
                      </div>
                      <p className="text-[0.7rem] text-ink-soft">
                        Theme: <b className="text-ink">{entry.styles.equippedNames?.theme ?? entry.styles.equipped.theme}</b> ·
                        Keys: <b className="text-ink">{entry.styles.equippedNames?.keys ?? entry.styles.equipped.keys}</b> ·
                        Tiles: <b className="text-ink">{entry.styles.equippedNames?.tiles ?? entry.styles.equipped.tiles}</b> ·
                        Board: <b className="text-ink">{entry.styles.equippedNames?.paper ?? entry.styles.equipped.paper}</b>
                      </p>
                    </div>
                  )}

                  {entry.message && (
                    <p className="mt-2 whitespace-pre-wrap rounded border border-ink/15 bg-card px-2.5 py-1.5 text-sm font-medium text-ink">
                      {entry.message}
                    </p>
                  )}

                  <p className="mt-1.5 text-[0.68rem] text-ink-soft">
                    {entry.user.username} · {new Date(entry.createdAtIso).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
