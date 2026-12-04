'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { SettingsModal } from '@/components/settings-modal';
import type { PlayStyle, WordGameId } from '@/lib/play/modes';

import { SpeedModal } from './speed-kit';
import { ImposterModal } from './imposter-modal';
import { WordGameModal } from './word-game-modal';
import type { PickedFriend } from './friend-picker';

/**
 * One place that opens game setup, so a profile card, a chat or the front page
 * can all say "challenge this person" and get the same screens.
 */
interface Launcher {
  openWordGame: (game: WordGameId, opts?: { invitee?: PickedFriend; style?: PlayStyle }) => void;
  openClassic: (type: 'solo' | 'multiplayer', opts?: { invitee?: PickedFriend }) => void;
  /** With a friend: straight to Speed versus, them picked. */
  openSpeed: (opts?: { invitee?: PickedFriend }) => void;
  /** Open the Imposter party-table setup. */
  openImposter: () => void;
}

const Ctx = createContext<Launcher | null>(null);

export function PlayLauncherProvider({ children }: { children: ReactNode }) {
  const [word, setWord] = useState<{ game: WordGameId; invitee?: PickedFriend; style?: PlayStyle } | null>(null);
  const [classic, setClassic] = useState<{ type: 'solo' | 'multiplayer'; invitee?: PickedFriend } | null>(null);

  const openWordGame = useCallback<Launcher['openWordGame']>((game, opts) => setWord({ game, ...opts }), []);
  const openClassic = useCallback<Launcher['openClassic']>((type, opts) => setClassic({ type, ...opts }), []);
  const [speed, setSpeed] = useState<{ invitee?: PickedFriend } | null>(null);
  const openSpeed = useCallback<Launcher['openSpeed']>((opts) => setSpeed({ ...opts }), []);
  const [imposter, setImposter] = useState(false);
  const openImposter = useCallback<Launcher['openImposter']>(() => setImposter(true), []);
  const value = useMemo(() => ({ openWordGame, openClassic, openSpeed, openImposter }), [openWordGame, openClassic, openSpeed, openImposter]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <WordGameModal game={word?.game ?? null} invitee={word?.invitee ?? null} initialStyle={word?.style} onClose={() => setWord(null)} />
      <SettingsModal
        isOpen={Boolean(classic)}
        gameType={classic?.type ?? null}
        onClose={() => setClassic(null)}
        inviteFriendId={classic?.invitee?.uid}
        inviteFriendUsername={classic?.invitee?.name}
      />
      <SpeedModal open={Boolean(speed)} invitee={speed?.invitee ?? null} onClose={() => setSpeed(null)} />
      <ImposterModal open={imposter} onClose={() => setImposter(false)} />
    </Ctx.Provider>
  );
}

export function usePlayLauncher() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('usePlayLauncher must be used within PlayLauncherProvider');
  return ctx;
}
