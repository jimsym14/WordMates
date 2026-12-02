'use client';

import { useCallback, useEffect, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { HelpCircle, Puzzle, Route, Shuffle, Swords } from 'lucide-react';

import { useFirebase } from '@/components/firebase-provider';
import { socialGet } from '@/lib/social-client';
import { STYLE_LABEL, WORD_GAME_BY_ID, type WordGameId } from '@/lib/play/modes';
import type { PlayView } from '@/lib/play/server';
import { cn } from '@/lib/utils';

export const PLAY_LINK = /(?:https?:\/\/[^\s/]+)?\/play\/([A-Za-z0-9_-]{6,})/;

const ICONS: Record<WordGameId, typeof Shuffle> = { rack: Shuffle, trail: Route, splice: Puzzle, asks: HelpCircle };

/**
 * A word-game invite inside a chat, kept live: who's in the game right now,
 * whether it's waiting, being played or finished, and the score once it's done.
 * It refreshes when either player makes a move (the game's live channel), not on a timer.
 */
export function PlayChatCard({ id, mine, onOpen }: { id: string; mine: boolean; onOpen: (href: string) => void }) {
  const { rtdb, userId } = useFirebase();
  const [view, setView] = useState<PlayView | null>(null);
  const [missing, setMissing] = useState(false);
  const [here, setHere] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    try {
      setView(await socialGet<PlayView>(`/api/play/${id}`));
    } catch {
      setMissing(true);
    }
  }, [id]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  useEffect(() => {
    if (!rtdb) return;
    const base = `games/play_${id}`;
    const off1 = onValue(
      ref(rtdb, `${base}/presence`),
      (s) => {
        const v = (s.val() ?? {}) as Record<string, { online?: boolean }>;
        setHere(Object.fromEntries(Object.entries(v).map(([k, p]) => [k, Boolean(p?.online)])));
      },
      () => {}
    );
    let first = true;
    const off2 = onValue(
      ref(rtdb, `${base}/typing`),
      () => {
        if (!first) void load();
        first = false;
      },
      () => {}
    );
    return () => {
      off1();
      off2();
    };
  }, [rtdb, id, load]);

  const def = view ? WORD_GAME_BY_ID.get(view.game) : null;
  const Icon = view ? ICONS[view.game] : Swords;
  const amPlayer = Boolean(view && userId && view.players.includes(userId));
  const inGame = view ? view.players.filter((p) => here[p]) : [];

  let status = 'Loading…';
  let action: string | null = null;
  if (missing) status = 'This game is gone';
  else if (view) {
    if (view.status === 'done') {
      const r = view.result;
      const [a, b] = view.players;
      status =
        view.style === 'coop'
          ? `Team score ${r?.scores[a] ?? 0}`
          : b
            ? `${view.names[a]} ${r?.scores[a] ?? 0}, ${view.names[b]} ${r?.scores[b] ?? 0}`
            : `Score ${r?.scores[a] ?? 0}`;
      action = 'See result';
    } else if (view.status === 'open') {
      status = mine ? 'Waiting for them to join' : 'Your seat is open';
      action = amPlayer ? 'Open' : 'Join';
    } else {
      status = inGame.length ? `${inGame.map((p) => (p === userId ? 'You' : view.names[p])).join(' and ')} playing now` : 'In progress';
      action = amPlayer ? (view.finishedAt[userId!] ? 'Open' : 'Play') : 'Watch';
    }
  }

  const title = def ? `${def.name}${view?.variant === 'open' ? ', anything' : `, ${STYLE_LABEL[view!.style].toLowerCase()}`}` : 'Word game';

  return (
    <div className={cn('w-64 rounded-lg border-2 border-ink p-3', mine ? 'bg-cobalt/10' : 'bg-card')}>
      <p className="flex items-center gap-2 font-semibold">
        <Icon className="h-4 w-4 shrink-0 text-pink" />
        <span className="truncate">{title}</span>
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-soft" aria-live="polite">
        {view?.status === 'live' && (
          <span className={cn('h-2 w-2 shrink-0 rounded-full border border-ink', inGame.length ? 'bg-kelly animate-pulse' : 'bg-card')} aria-hidden />
        )}
        <span className="truncate">{status}</span>
      </p>
      {action && !missing && (
        <button
          type="button"
          onClick={() => onOpen(`/play/${id}`)}
          className={cn('btn-press mt-2 h-9 w-full text-sm [--press:3px]', action === 'Join' || action === 'Play' ? 'bg-pink text-on-pink' : 'bg-paper')}
        >
          {action}
        </button>
      )}
    </div>
  );
}
