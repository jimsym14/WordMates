'use client';

import { useEffect, useState } from 'react';
import { MatchModePicker } from './match-mode-picker';
import { useRouter } from 'next/navigation';
import { BookOpen, LayoutGrid, Play } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PrintScroll } from '@/components/print-scroll';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { setCachedPlayView } from '@/lib/play/client-cache';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import type { PlayView } from '@/lib/play/server';
import { socialPost } from '@/lib/social-client';
import { cn } from '@/lib/utils';

import { DailyFeatureBanner } from './daily-feature-banner';
import type { PickedFriend } from './friend-picker';
import { howToSteps } from './how-to';
import { ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleCta } from './setup-wizard';

export function ConnectionsModal({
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
    router.prefetch('/headlines');
  }, [open, router]);

  const launch = async () => {
    if (busy || !userId) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const res = await socialPost<{ id: string; view?: PlayView }>('/api/play', {
        game: 'connections',
        style,
        invitee: style === 'pvp' ? invitee?.uid : undefined,
      });
      if (res.view) setCachedPlayView(userId, res.id, res.view);
      onClose();
      router.push(`/play/${res.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t launch Headlines');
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
          accent="cobalt"
          icon={<LayoutGrid className="h-6 w-6" />}
          title="Headlines"
          blurb={pickQuip('connections', seed)}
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
            game="connections"
            label="Daily 4×4 Headline"
            subtitle="4 hidden groups · shareable emoji grid"
            accent="cobalt"
            onOpen={() => {
              onClose();
              router.push('/headlines?tab=daily');
            }}
          />

          {err && <p className="text-center text-xs font-bold text-tomato">{err}</p>}

          <BubbleCta
            accent="cobalt"
            loading={busy}
            disabled={!userId}
            icon={<Play className="h-4 w-4 fill-current" />}
            onClick={() => void launch()}
          >
            {style === 'solo' ? 'Play Solo' : invitee ? `Challenge ${invitee.name}` : 'Open 1v1 Lobby'}
          </BubbleCta>

          <button
            type="button"
            onClick={() => {
              playSound('click_pallo');
              onClose();
              router.push('/headlines?tab=archive');
            }}
            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-ink/25 bg-paper text-xs font-black text-ink-soft transition-colors hover:border-ink hover:text-ink"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Browse 40-Puzzle Archive
          </button>
        </PrintScroll>

        <ModeInfoPanel open={info} onClose={() => setInfo(false)} accent="cobalt" title="Headlines" steps={howToSteps('connections')} />
      </DialogContent>
    </Dialog>
  );
}
