'use client';

import { useEffect, useState } from 'react';
import { MatchModePicker } from './match-mode-picker';
import { useRouter } from 'next/navigation';
import { Globe2, Play } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { setCachedPlayView } from '@/lib/play/client-cache';
import {
  OUTLINE_DIFFICULTIES,
  OUTLINE_REGION_COUNTS,
  OUTLINE_REGIONS,
  type OutlineDifficulty,
  type OutlineRegionFilter,
} from '@/lib/play/options';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import type { PlayView } from '@/lib/play/server';
import { socialPost } from '@/lib/social-client';
import { cn } from '@/lib/utils';

import { DailyFeatureBanner } from './daily-feature-banner';
import type { PickedFriend } from './friend-picker';
import { howToSteps } from './how-to';
import { ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleCta } from './setup-wizard';

export function OutlineModal({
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

  const [region, setRegion] = useState<OutlineRegionFilter>('World');
  const [difficulty, setDifficulty] = useState<OutlineDifficulty>('standard');
  const [requestedCount, setCount] = useState<3 | 5 | 8>(5);
  const available = OUTLINE_REGION_COUNTS[region];
  const count = Math.min(requestedCount, available);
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
    router.prefetch('/borderline');
  }, [open, router]);

  const launchPlay = async () => {
    if (busy || !userId) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const res = await socialPost<{ id: string; view?: PlayView }>('/api/play', {
        game: 'outline',
        style,
        invitee: style === 'pvp' ? invitee?.uid : undefined,
        outline: { region, count, difficulty },
      });
      if (res.view) setCachedPlayView(userId, res.id, res.view);
      onClose();
      router.push(`/play/${res.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t start Borderline');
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
        className="flex max-h-[min(92dvh,46rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink"
      >
        <ModeHeader
          accent="kelly"
          icon={<Globe2 className="h-6 w-6" />}
          title="Borderline"
          blurb={pickQuip('outline', seed)}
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
            game="outline"
            label="Daily Country Outline"
            subtitle="6 tries · free letter blanks, hints & Skip"
            accent="kelly"
            onOpen={() => {
              onClose();
              router.push('/borderline?tab=daily');
            }}
          />

          <div>
            <p className="text-xs font-black uppercase tracking-wider text-ink-soft">Region</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {OUTLINE_REGIONS.map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    setRegion(reg);
                  }}
                  className={cn(
                    'btn-bubble h-8 rounded-full px-3 text-xs font-extrabold',
                    region === reg ? 'bg-kelly text-on-kelly' : 'bg-card text-ink'
                  )}
                >
                  {reg}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {OUTLINE_DIFFICULTIES.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  playSound('click_pallo');
                  setDifficulty(d.id);
                }}
                className={cn(
                  'flex flex-col items-center justify-center rounded-xl border-2 border-ink py-1.5 text-center leading-tight',
                  difficulty === d.id ? 'bg-kelly text-on-kelly shadow-print-sm' : 'bg-card text-ink'
                )}
              >
                <span className="text-xs font-black">{d.label}</span>
                <span className="text-[0.6rem] font-semibold opacity-80">{d.blurb}</span>
              </button>
            ))}
          </div>

          <div>
            <p className="text-xs font-black uppercase tracking-wider text-ink-soft">Outlines</p>
            <div className="mt-1 flex gap-1.5">
              {([3, 5, 8] as const).map((n) => (
                <button
                  key={n}
                  disabled={n > available}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    setCount(n);
                  }}
                  className={cn(
                    'h-9 flex-1 rounded-lg border-2 border-ink text-xs font-black disabled:opacity-40',
                    count === n ? 'bg-kelly text-on-kelly' : 'bg-card'
                  )}
                >
                  {n}
                </button>
              ))}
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

        <ModeInfoPanel open={info} onClose={() => setInfo(false)} accent="kelly" title="Borderline" steps={howToSteps('outline')} />
      </DialogContent>
    </Dialog>
  );
}
