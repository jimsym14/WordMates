'use client';

import { useEffect, useState } from 'react';
import { MatchModePicker } from './match-mode-picker';
import { useRouter } from 'next/navigation';
import { FileText, Headphones, Languages, Play } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { setCachedPlayView } from '@/lib/play/client-cache';
import type { LanguagePresentation } from '@/lib/play/language';
import { LANGUAGE_TIERS, type LanguageTierId } from '@/lib/play/options';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import type { PlayView } from '@/lib/play/server';
import { socialPost } from '@/lib/social-client';
import { cn } from '@/lib/utils';

import { DailyFeatureBanner } from './daily-feature-banner';
import type { PickedFriend } from './friend-picker';
import { howToSteps } from './how-to';
import { ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleCta } from './setup-wizard';

export function LanguageModal({
  open,
  invitee,
  onClose,
}: {
  open: boolean;
  invitee?: PickedFriend | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const { userId } = useFirebase();
  const { playSound } = useSound();
  const seed = useQuipSeed(open);

  const [tier, setTier] = useState<LanguageTierId>('global');
  const [presentation, setPresentation] = useState<LanguagePresentation>('radio');
  const [format, setFormat] = useState<'sentences' | 'words'>('sentences');
  const [count, setCount] = useState<5 | 10>(5);
  const [style, setStyle] = useState<'pvp' | 'solo'>('pvp');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStyle('pvp');
    setErr(null);
    setInfo(false);
    setBusy(false);
    router.prefetch('/foreign-press');
  }, [open, router]);

  const launchPlay = async () => {
    if (busy || !userId) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const res = await socialPost<{ id: string; view?: PlayView }>('/api/play', {
        game: 'language',
        style,
        invitee: style === 'pvp' ? invitee?.uid : undefined,
        language: { tier, format, presentation, inputMode: 'type', count },
      });
      if (res.view) setCachedPlayView(userId, res.id, res.view);
      onClose();
      router.push(`/play/${res.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t start Foreign Press');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) return;
        if (info) {
          setInfo(false);
          return;
        }
        onClose();
      }}
    >
      <DialogContent
        topLayerOpen={info}
        onCloseTopLayer={() => setInfo(false)}
        className="flex max-h-[min(92dvh,48rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink"
      >
        <ModeHeader
          accent="pink"
          icon={<Languages className="h-6 w-6" />}
          title="Foreign Press"
          blurb={pickQuip('language', seed)}
          onInfo={() => {
            playSound('pop_tap');
            setInfo(true);
          }}
          titleSlot={(c, cls) => <DialogTitle className={cls}>{c}</DialogTitle>}
          descSlot={(c, cls) => <DialogDescription className={cn(cls, 'text-current')}>{c}</DialogDescription>}
        />

        <PrintScroll contentClassName="space-y-3.5 px-5 py-4">
          <MatchModePicker value={style} options={['pvp', 'solo']} onChange={setStyle} disabled={busy} />
          <DailyFeatureBanner
            game="language"
            label="Daily 5 Dispatches"
            subtitle="Hear 5 real native broadcasts from around the globe"
            accent="pink"
            onOpen={() => {
              onClose();
              router.push(`/foreign-press?tab=daily&mode=${presentation}`);
            }}
          />

          {/* Radio (Audio-First) vs Print (Casual / Muted) */}
          <div className="space-y-1.5">
            <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Desk Format</span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'radio' as const, label: 'Radio', sub: 'Audio first · +100 Ear', Icon: Headphones },
                  { id: 'print' as const, label: 'Print', sub: 'Casual · Text visible', Icon: FileText },
                ] as const
              ).map(({ id, label, sub, Icon }) => {
                const active = presentation === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setPresentation(id);
                    }}
                    className={cn(
                      'flex min-w-0 items-center gap-2.5 overflow-hidden rounded-xl border-2 border-ink px-3 py-2 text-left transition-colors',
                      active ? 'bg-pink text-on-pink shadow-print-sm' : 'bg-card text-ink hover:bg-paper'
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="min-w-0 leading-tight">
                      <span className="block truncate text-xs font-black">{label}</span>
                      <span className="block truncate text-[0.62rem] font-semibold opacity-80">{sub}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-black uppercase tracking-wider text-ink-soft">Difficulty tier</p>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {LANGUAGE_TIERS.map((t) => {
                const active = tier === t.id;
                const isHard = t.id === 'deep';
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setTier(t.id);
                    }}
                    className={cn(
                      'flex min-w-0 flex-col items-start overflow-hidden rounded-xl border-2 border-ink px-2.5 py-2 text-left leading-tight transition-colors',
                      active ? 'bg-pink text-on-pink shadow-print-sm' : 'bg-card text-ink hover:bg-paper'
                    )}
                  >
                    <span className="flex w-full items-center justify-between gap-1">
                      <span className="truncate text-xs font-black">{t.label}</span>
                      <span
                        className={cn(
                          'shrink-0 rounded-full border border-ink px-1.5 py-0.2 text-[0.55rem] font-black uppercase',
                          active ? 'bg-paper text-ink' : isHard ? 'bg-sun text-on-sun' : 'bg-paper text-ink-soft'
                        )}
                      >
                        {t.badge}
                      </span>
                    </span>
                    <span className="mt-0.5 truncate text-[0.6rem] font-semibold opacity-80">{t.blurb}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-ink-soft">Content</p>
              <div className="mt-1 grid grid-cols-2 gap-1 rounded-xl border-2 border-ink bg-paper p-0.5">
                {(['sentences', 'words'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setFormat(fmt);
                    }}
                    className={cn(
                      'h-8 rounded-lg px-2 text-xs font-black',
                      format === fmt ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink'
                    )}
                  >
                    {fmt === 'sentences' ? 'Phrases' : 'Trios'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-ink-soft">Cards</p>
              <div className="mt-1 flex gap-1">
                {([5, 10] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setCount(n);
                    }}
                    className={cn(
                      'h-9 w-11 rounded-xl border-2 border-ink text-xs font-black',
                      count === n ? 'bg-pink text-on-pink' : 'bg-card'
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {err && <p className="text-center text-xs font-bold text-tomato">{err}</p>}

          <BubbleCta
            accent="pink"
            loading={busy}
            disabled={!userId}
            icon={<Play className="h-4 w-4 fill-current" />}
            onClick={() => void launchPlay()}
          >
            {style === 'solo' ? 'Play Solo' : invitee ? `Challenge ${invitee.name}` : 'Open 1v1 Lobby'}
          </BubbleCta>
        </PrintScroll>

        <ModeInfoPanel open={info} onClose={() => setInfo(false)} accent="pink" title="Foreign Press" steps={howToSteps('language')} />
      </DialogContent>
    </Dialog>
  );
}
