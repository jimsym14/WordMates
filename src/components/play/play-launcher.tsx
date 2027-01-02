'use client';

import dynamic from 'next/dynamic';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import type { PlayStyle, WordGameId } from '@/lib/play/modes';
import type { PickedFriend } from './friend-picker';

const WordGameModal = dynamic(() => import('./word-game-modal').then((m) => m.WordGameModal), { ssr: false });
const SettingsModal = dynamic(() => import('@/components/settings-modal').then((m) => m.SettingsModal), { ssr: false });
const SpeedModal = dynamic(() => import('./speed-kit').then((m) => m.SpeedModal), { ssr: false });
const ImposterModal = dynamic(() => import('./imposter-modal').then((m) => m.ImposterModal), { ssr: false });
const TabooModal = dynamic(() => import('./taboo-modal').then((m) => m.TabooModal), { ssr: false });
const FlagModal = dynamic(() => import('./flag-modal').then((m) => m.FlagModal), { ssr: false });
const OutlineModal = dynamic(() => import('./outline-modal').then((m) => m.OutlineModal), { ssr: false });
const QuizModal = dynamic(() => import('./quiz-modal').then((m) => m.QuizModal), { ssr: false });
const BombModal = dynamic(() => import('./bomb-modal').then((m) => m.BombModal), { ssr: false });
const ConnectionsModal = dynamic(() => import('./connections-modal').then((m) => m.ConnectionsModal), { ssr: false });
const WavelengthModal = dynamic(() => import('./wavelength-modal').then((m) => m.WavelengthModal), { ssr: false });
const SpymasterModal = dynamic(() => import('./spymaster-modal').then((m) => m.SpymasterModal), { ssr: false });
const AtlasModal = dynamic(() => import('./atlas-modal').then((m) => m.AtlasModal), { ssr: false });
const EtymologyModal = dynamic(() => import('./etymology-modal').then((m) => m.EtymologyModal), { ssr: false });
const LanguageModal = dynamic(() => import('./language-modal').then((m) => m.LanguageModal), { ssr: false });
const PhrasebookModal = dynamic(() => import('./phrasebook-modal').then((m) => m.PhrasebookModal), { ssr: false });
const WordSearchModal = dynamic(() => import('./word-search-modal').then((m) => m.WordSearchModal), { ssr: false });

/**
 * One place that opens game setup, so a profile card, a chat or the front page
 * can all say "challenge this person" and get the same screens.
 * Every modal is code-split and mounted only while open for instant initial load & taps.
 */
interface Launcher {
  openWordGame: (game: WordGameId, opts?: { invitee?: PickedFriend; style?: PlayStyle }) => void;
  openClassic: (type: 'solo' | 'multiplayer', opts?: { invitee?: PickedFriend }) => void;
  openSpeed: (opts?: { invitee?: PickedFriend }) => void;
  openImposter: () => void;
  openTaboo: () => void;
  openFlags: (opts?: { invitee?: PickedFriend }) => void;
  openOutline: (opts?: { invitee?: PickedFriend }) => void;
  openQuiz: (opts?: { invitee?: PickedFriend }) => void;
  openBomb: () => void;
  openConnections: (opts?: { invitee?: PickedFriend }) => void;
  openWavelength: () => void;
  openSpymaster: () => void;
  openAtlas: (opts?: { invitee?: PickedFriend }) => void;
  openEtymology: (opts?: { invitee?: PickedFriend }) => void;
  openLanguage: (opts?: { invitee?: PickedFriend }) => void;
  openGreek: (opts?: { invitee?: PickedFriend }) => void;
  openSpanish: (opts?: { invitee?: PickedFriend }) => void;
  openWordSearch: (opts?: { invitee?: PickedFriend }) => void;
}

const Ctx = createContext<Launcher | null>(null);

export function PlayLauncherProvider({ children }: { children: ReactNode }) {
  const [word, setWord] = useState<{ game: WordGameId; invitee?: PickedFriend; style?: PlayStyle } | null>(null);
  const [classic, setClassic] = useState<{ type: 'solo' | 'multiplayer'; invitee?: PickedFriend } | null>(null);
  const [speed, setSpeed] = useState<{ invitee?: PickedFriend } | null>(null);
  const [imposter, setImposter] = useState(false);
  const [taboo, setTaboo] = useState(false);
  const [flags, setFlags] = useState<{ invitee?: PickedFriend } | null>(null);
  const [outline, setOutline] = useState<{ invitee?: PickedFriend } | null>(null);
  const [quiz, setQuiz] = useState<{ invitee?: PickedFriend } | null>(null);
  const [bomb, setBomb] = useState(false);
  const [connections, setConnections] = useState<{ invitee?: PickedFriend } | null>(null);
  const [wavelength, setWavelength] = useState(false);
  const [spymaster, setSpymaster] = useState(false);
  const [atlas, setAtlas] = useState<{ invitee?: PickedFriend } | null>(null);
  const [etymology, setEtymology] = useState<{ invitee?: PickedFriend } | null>(null);
  const [language, setLanguage] = useState<{ invitee?: PickedFriend } | null>(null);
  const [phrasebook, setPhrasebook] = useState<{ lang: 'el' | 'es'; invitee?: PickedFriend } | null>(null);
  const [wordsearch, setWordsearch] = useState<{ invitee?: PickedFriend } | null>(null);

  const openWordGame = useCallback<Launcher['openWordGame']>((game, opts) => setWord({ game, ...opts }), []);
  const openClassic = useCallback<Launcher['openClassic']>((type, opts) => setClassic({ type, ...opts }), []);
  const openSpeed = useCallback<Launcher['openSpeed']>((opts) => setSpeed({ ...opts }), []);
  const openImposter = useCallback<Launcher['openImposter']>(() => setImposter(true), []);
  const openTaboo = useCallback<Launcher['openTaboo']>(() => setTaboo(true), []);
  const openFlags = useCallback<Launcher['openFlags']>((opts) => setFlags({ ...opts }), []);
  const openOutline = useCallback<Launcher['openOutline']>((opts) => setOutline({ ...opts }), []);
  const openQuiz = useCallback<Launcher['openQuiz']>((opts) => setQuiz({ ...opts }), []);
  const openBomb = useCallback<Launcher['openBomb']>(() => setBomb(true), []);
  const openConnections = useCallback<Launcher['openConnections']>((opts) => setConnections({ ...opts }), []);
  const openWavelength = useCallback<Launcher['openWavelength']>(() => setWavelength(true), []);
  const openSpymaster = useCallback<Launcher['openSpymaster']>(() => setSpymaster(true), []);
  const openAtlas = useCallback<Launcher['openAtlas']>((opts) => setAtlas({ ...opts }), []);
  const openEtymology = useCallback<Launcher['openEtymology']>((opts) => setEtymology({ ...opts }), []);
  const openLanguage = useCallback<Launcher['openLanguage']>((opts) => setLanguage({ ...opts }), []);
  const openGreek = useCallback<Launcher['openGreek']>((opts) => setPhrasebook({ lang: 'el', ...opts }), []);
  const openSpanish = useCallback<Launcher['openSpanish']>((opts) => setPhrasebook({ lang: 'es', ...opts }), []);
  const openWordSearch = useCallback<Launcher['openWordSearch']>((opts) => setWordsearch({ ...opts }), []);

  const value = useMemo(
    () => ({
      openWordGame,
      openClassic,
      openSpeed,
      openImposter,
      openTaboo,
      openFlags,
      openOutline,
      openQuiz,
      openBomb,
      openConnections,
      openWavelength,
      openSpymaster,
      openAtlas,
      openEtymology,
      openLanguage,
      openGreek,
      openSpanish,
      openWordSearch,
    }),
    [
      openWordGame,
      openClassic,
      openSpeed,
      openImposter,
      openTaboo,
      openFlags,
      openOutline,
      openQuiz,
      openBomb,
      openConnections,
      openWavelength,
      openSpymaster,
      openAtlas,
      openEtymology,
      openLanguage,
      openGreek,
      openSpanish,
      openWordSearch,
    ]
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {word && (
        <WordGameModal
          game={word.game}
          invitee={word.invitee ?? null}
          initialStyle={word.style}
          onClose={() => setWord(null)}
        />
      )}
      {classic && (
        <SettingsModal
          isOpen
          gameType={classic.type}
          onClose={() => setClassic(null)}
          inviteFriendId={classic.invitee?.uid}
          inviteFriendUsername={classic.invitee?.name}
        />
      )}
      {speed && <SpeedModal open invitee={speed.invitee ?? null} onClose={() => setSpeed(null)} />}
      {imposter && <ImposterModal open onClose={() => setImposter(false)} />}
      {taboo && <TabooModal open onClose={() => setTaboo(false)} />}
      {flags && <FlagModal open invitee={flags.invitee ?? null} onClose={() => setFlags(null)} />}
      {outline && <OutlineModal open invitee={outline.invitee ?? null} onClose={() => setOutline(null)} />}
      {quiz && <QuizModal open invitee={quiz.invitee ?? null} onClose={() => setQuiz(null)} />}
      {bomb && <BombModal open onClose={() => setBomb(false)} />}
      {connections && (
        <ConnectionsModal open invitee={connections.invitee ?? null} onClose={() => setConnections(null)} />
      )}
      {wavelength && <WavelengthModal open onClose={() => setWavelength(false)} />}
      {spymaster && <SpymasterModal open onClose={() => setSpymaster(false)} />}
      {atlas && <AtlasModal open invitee={atlas.invitee ?? null} onClose={() => setAtlas(null)} />}
      {etymology && <EtymologyModal open invitee={etymology.invitee ?? null} onClose={() => setEtymology(null)} />}
      {language && <LanguageModal open invitee={language.invitee ?? null} onClose={() => setLanguage(null)} />}
      {phrasebook && (
        <PhrasebookModal
          open
          lang={phrasebook.lang}
          invitee={phrasebook.invitee ?? null}
          onClose={() => setPhrasebook(null)}
        />
      )}
      {wordsearch && (
        <WordSearchModal open invitee={wordsearch.invitee ?? null} onClose={() => setWordsearch(null)} />
      )}
    </Ctx.Provider>
  );
}

export function usePlayLauncher() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('usePlayLauncher must be used within PlayLauncherProvider');
  return ctx;
}
