'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpenText, Play, Star } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { setCachedPlayView } from '@/lib/play/client-cache';
import {
  PHRASEBOOK_FOCUS_OPTIONS,
  PHRASEBOOK_LANGUAGES,
  PHRASEBOOK_TIERS,
  type PhrasebookFocusOption,
  type PhrasebookLangOption,
  type PhrasebookTierOption,
} from '@/lib/play/options';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import type { PlayView } from '@/lib/play/server';
import { socialPost } from '@/lib/social-client';
import { cn } from '@/lib/utils';

import { DailyFeatureBanner } from './daily-feature-banner';
import type { PickedFriend } from './friend-picker';
import { howToSteps } from './how-to';
import { MatchModePicker } from './match-mode-picker';
import { ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleCta } from './setup-wizard';

const TIER_ACTIVE_CLS: Record<PhrasebookTierOption, string> = {
  starter: 'bg-kelly text-on-kelly shadow-print-sm',
  everyday: 'bg-cobalt text-on-cobalt shadow-print-sm',
  fluent: 'bg-pink text-on-pink shadow-print-sm',
};

export function PhrasebookModal({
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

  const [lang, setLang] = useState<PhrasebookLangOption>('both');
  const [tier, setTier] = useState<PhrasebookTierOption>('starter');
  const [focus, setFocus] = useState<PhrasebookFocusOption>('all');
  const [count, setCount] = useState<6 | 10>(6);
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
    router.prefetch('/phrasebook');
  }, [open, router]);

  const launchPlay = async () => {
    if (busy || !userId) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const res = await socialPost<{ id: string; view?: PlayView }>('/api/play', {
        game: 'phrasebook',
        style,
        invitee: style === 'pvp' ? invitee?.uid : undefined,
        phrasebook: { lang, tier, focus, count },
      });
      if (res.view) setCachedPlayView(userId, res.id, res.view);
      onClose();
      router.push(`/play/${res.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t start Phrasebook');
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
          accent="kelly"
          icon={<BookOpenText className="h-6 w-6" />}
          title="Phrasebook"
          blurb={pickQuip('phrasebook', seed)}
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
            game="phrasebook"
            label="Daily 6 Lesson"
            subtitle="Greek & Spanish drills escalating from A1 to C1"
            accent="kelly"
            onOpen={() => {
              onClose();
              router.push(`/phrasebook?tab=daily&lang=${lang}`);
            }}
          />

          {/* Language Selection */}
          <div className="space-y-1.5">
            <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Language</span>
            <div className="grid grid-cols-3 gap-1.5">
              {PHRASEBOOK_LANGUAGES.map((l) => {
                const active = lang === l.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setLang(l.id);
                    }}
                    className={cn(
                      'flex min-w-0 flex-col items-start overflow-hidden rounded-xl border-2 border-ink px-2.5 py-2 text-left leading-tight transition-colors',
                      active ? 'bg-kelly text-on-kelly shadow-print-sm' : 'bg-card text-ink hover:bg-paper'
                    )}
                  >
                    <span className="rounded border border-ink bg-paper px-1 text-[0.58rem] font-black text-ink">
                      {l.badge}
                    </span>
                    <span className="mt-1 block w-full truncate text-xs font-black">{l.label}</span>
                    <span className="block w-full truncate text-[0.58rem] font-semibold opacity-80">
                      {l.native}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* CEFR Difficulty Ladder */}
          <div className="space-y-1.5">
            <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Difficulty crest</span>
            <div className="grid grid-cols-3 gap-1.5">
              {PHRASEBOOK_TIERS.map((t) => {
                const active = tier === t.id;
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
                      active ? TIER_ACTIVE_CLS[t.id] : 'bg-card text-ink hover:bg-paper'
                    )}
                  >
                    <span className="inline-flex items-center gap-[1px]">
                      {[0, 1, 2].map((s) => (
                        <Star
                          key={s}
                          className={cn('h-2.5 w-2.5', s < t.stars ? 'fill-current' : 'opacity-30')}
                          strokeWidth={2.5}
                        />
                      ))}
                    </span>
                    <span className="mt-1 block w-full truncate text-xs font-black">{t.label}</span>
                    <span className="block w-full truncate text-[0.58rem] font-bold opacity-80">
                      {t.cefr}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Exercise Style & Length */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Exercise mix</span>
              <div className="flex gap-1">
                {([6, 10] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setCount(n);
                    }}
                    className={cn(
                      'h-6 rounded-full border-[1.5px] border-ink px-2.5 text-[0.66rem] font-black',
                      count === n ? 'bg-ink text-paper' : 'bg-card text-ink'
                    )}
                  >
                    {n} cards
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PHRASEBOOK_FOCUS_OPTIONS.map((f) => {
                const active = focus === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setFocus(f.id);
                    }}
                    className={cn(
                      'rounded-full border-[1.5px] border-ink px-2.5 py-1 text-[0.7rem] font-black transition-colors',
                      active ? 'bg-sun text-on-sun shadow-[1.5px_1.5px_0_var(--shadow-ink)]' : 'bg-paper text-ink hover:bg-card'
                    )}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {err && <p className="text-center text-xs font-bold text-tomato">{err}</p>}

          <BubbleCta
            accent="kelly"
            loading={busy}
            disabled={!userId}
            icon={<Play className="h-4 w-4 fill-current" />}
            onClick={() => void launchPlay()}
          >
            {style === 'solo' ? 'Play Solo' : invitee ? `Challenge ${invitee.name}` : 'Open 1v1 Lobby'}
          </BubbleCta>
        </PrintScroll>

        <ModeInfoPanel
          open={info}
          onClose={() => setInfo(false)}
          accent="kelly"
          title="Phrasebook"
          steps={howToSteps('phrasebook')}
        />
      </DialogContent>
    </Dialog>
  );
}
