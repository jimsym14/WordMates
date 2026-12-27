'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { SettingsModal } from '@/components/settings-modal';
import type { PlayStyle, WordGameId } from '@/lib/play/modes';

import { SpeedModal } from './speed-kit';
import { ImposterModal } from './imposter-modal';
import { TabooModal } from './taboo-modal';
import { FlagModal } from './flag-modal';
import { OutlineModal } from './outline-modal';
import { QuizModal } from './quiz-modal';
import { BombModal } from './bomb-modal';
import { ConnectionsModal } from './connections-modal';
import { WavelengthModal } from './wavelength-modal';
import { SpymasterModal } from './spymaster-modal';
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
  /** Open the Redacted (Taboo) Pass & Play or Online setup. */
  openTaboo: () => void;
  /** Open the Flag Dash setup (Solo Sprint, Endless, Vs Bot, or 1v1 Duel). */
  openFlags: (opts?: { invitee?: PickedFriend }) => void;
  /** Open the Borderline (Country Outlines) setup. */
  openOutline: (opts?: { invitee?: PickedFriend }) => void;
  /** Open the Pop Press (Pop Quiz Showdown) setup. */
  openQuiz: (opts?: { invitee?: PickedFriend }) => void;
  /** Open the Hot Type (Word Bomb) setup. */
  openBomb: () => void;
  /** Open the Headlines (4×4 Connections) setup. */
  openConnections: (opts?: { invitee?: PickedFriend }) => void;
  /** Open the Dial In (Wavelength Spectrum) setup. */
  openWavelength: () => void;
  /** Open the Press Desk (5x5 Spymaster) setup. */
  openSpymaster: () => void;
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
  const [taboo, setTaboo] = useState(false);
  const openTaboo = useCallback<Launcher['openTaboo']>(() => setTaboo(true), []);
  const [flags, setFlags] = useState<{ invitee?: PickedFriend } | null>(null);
  const openFlags = useCallback<Launcher['openFlags']>((opts) => setFlags({ ...opts }), []);
  const [outline, setOutline] = useState<{ invitee?: PickedFriend } | null>(null);
  const openOutline = useCallback<Launcher['openOutline']>((opts) => setOutline({ ...opts }), []);
  const [quiz, setQuiz] = useState<{ invitee?: PickedFriend } | null>(null);
  const openQuiz = useCallback<Launcher['openQuiz']>((opts) => setQuiz({ ...opts }), []);
  const [bomb, setBomb] = useState(false);
  const openBomb = useCallback<Launcher['openBomb']>(() => setBomb(true), []);
  const [connections, setConnections] = useState<{ invitee?: PickedFriend } | null>(null);
  const openConnections = useCallback<Launcher['openConnections']>((opts) => setConnections({ ...opts }), []);
  const [wavelength, setWavelength] = useState(false);
  const openWavelength = useCallback<Launcher['openWavelength']>(() => setWavelength(true), []);
  const [spymaster, setSpymaster] = useState(false);
  const openSpymaster = useCallback<Launcher['openSpymaster']>(() => setSpymaster(true), []);
  const value = useMemo(() => ({ openWordGame, openClassic, openSpeed, openImposter, openTaboo, openFlags, openOutline, openQuiz, openBomb, openConnections, openWavelength, openSpymaster }), [openWordGame, openClassic, openSpeed, openImposter, openTaboo, openFlags, openOutline, openQuiz, openBomb, openConnections, openWavelength, openSpymaster]);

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
      <TabooModal open={taboo} onClose={() => setTaboo(false)} />
      <FlagModal open={Boolean(flags)} invitee={flags?.invitee ?? null} onClose={() => setFlags(null)} />
      <OutlineModal open={Boolean(outline)} invitee={outline?.invitee ?? null} onClose={() => setOutline(null)} />
      <QuizModal open={Boolean(quiz)} invitee={quiz?.invitee ?? null} onClose={() => setQuiz(null)} />
      <BombModal open={bomb} onClose={() => setBomb(false)} />
      <ConnectionsModal open={Boolean(connections)} invitee={connections?.invitee ?? null} onClose={() => setConnections(null)} />
      <WavelengthModal open={wavelength} onClose={() => setWavelength(false)} />
      <SpymasterModal open={spymaster} onClose={() => setSpymaster(false)} />
    </Ctx.Provider>
  );
}

export function usePlayLauncher() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('usePlayLauncher must be used within PlayLauncherProvider');
  return ctx;
}
