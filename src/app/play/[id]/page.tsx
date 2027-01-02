'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { onValue, ref, set } from 'firebase/database';
import { Bot, BookOpen, Check, ChevronLeft, ChevronRight, Clock, Flag, Handshake, Info, LogOut, Route, Swords, Trophy, User, Users, Zap } from 'lucide-react';

import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { useFx } from '@/components/fx/fx-provider';
import { useGameDock } from '@/components/dock/corner-dock';
import { usePlay, type PlayView } from '@/components/play/use-play';
import { RackBoard } from '@/components/play/rack-board';
import { TrailBoard } from '@/components/play/trail-board';
import { SpliceBoard } from '@/components/play/splice-board';
import { AsksBoard } from '@/components/play/asks-board';
import { OpenAsksBoard } from '@/components/play/open-asks-board';
import { ChatDock } from '@/components/chat-dock';
import { TrailPathPreview } from '@/components/play/trail-path-preview';

function PlayRoomFallback() {
  return (
    <div className="mx-auto flex min-h-[60dvh] w-full max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-ink/20 border-t-cobalt" />
      <p className="font-display text-sm font-bold text-ink-soft">Setting up the board…</p>
    </div>
  );
}

const AnythingRoom = dynamic(() => import('@/components/play/duel/anything-room').then((m) => m.AnythingRoom), { loading: () => <PlayRoomFallback /> });
const CrosswordBoard = dynamic(() => import('@/components/play/crossword-board').then((m) => m.CrosswordBoard), { loading: () => <PlayRoomFallback /> });
const ImposterRoom = dynamic(() => import('@/components/play/imposter-room').then((m) => m.ImposterRoom), { loading: () => <PlayRoomFallback /> });
const TabooRoom = dynamic(() => import('@/components/play/taboo-room').then((m) => m.TabooRoom), { loading: () => <PlayRoomFallback /> });
const FlagPlayRoom = dynamic(() => import('@/components/play/flag-play-room').then((m) => m.FlagPlayRoom), { loading: () => <PlayRoomFallback /> });
const OutlinePlayRoom = dynamic(() => import('@/components/play/outline-play-room').then((m) => m.OutlinePlayRoom), { loading: () => <PlayRoomFallback /> });
const AtlasPlayRoom = dynamic(() => import('@/components/play/atlas-play-room').then((m) => m.AtlasPlayRoom), { loading: () => <PlayRoomFallback /> });
const EtymologyPlayRoom = dynamic(() => import('@/components/play/etymology-play-room').then((m) => m.EtymologyPlayRoom), { loading: () => <PlayRoomFallback /> });
const LanguagePlayRoom = dynamic(() => import('@/components/play/language-play-room').then((m) => m.LanguagePlayRoom), { loading: () => <PlayRoomFallback /> });
const PhrasebookPlayRoom = dynamic(() => import('@/components/play/phrasebook-play-room').then((m) => m.PhrasebookPlayRoom), { loading: () => <PlayRoomFallback /> });
const WordSearchPlayRoom = dynamic(() => import('@/components/play/word-search-play-room').then((m) => m.WordSearchPlayRoom), { loading: () => <PlayRoomFallback /> });
const QuizPlayRoom = dynamic(() => import('@/components/play/quiz-play-room').then((m) => m.QuizPlayRoom), { loading: () => <PlayRoomFallback /> });
const BombRoom = dynamic(() => import('@/components/play/bomb-room').then((m) => m.BombRoom), { loading: () => <PlayRoomFallback /> });
const ConnectionsPlayRoom = dynamic(() => import('@/components/play/connections-play-room').then((m) => m.ConnectionsPlayRoom), { loading: () => <PlayRoomFallback /> });
const WavelengthRoom = dynamic(() => import('@/components/play/wavelength-room').then((m) => m.WavelengthRoom), { loading: () => <PlayRoomFallback /> });
const SpymasterRoom = dynamic(() => import('@/components/play/spymaster-room').then((m) => m.SpymasterRoom), { loading: () => <PlayRoomFallback /> });
const SpeedVersus = dynamic(() => import('@/components/play/speed-versus').then((m) => m.SpeedVersus), { loading: () => <PlayRoomFallback /> });

import { forgetActiveGame, useActiveGameMarker } from '@/lib/active-game';
import { GiveUpButton, LeaveSoloDialog } from '@/components/play/leave-solo-dialog';
import { LeaveMatchDialog } from '@/components/play/leave-match-dialog';
import { MatchStatusBar } from '@/components/game/match-status-bar';
import { LobbyInviteBar } from '@/components/play/lobby-invite-bar';
import { LobbyBotSwitch } from '@/components/play/lobby-bot-switch';
import { RivalStartedBanner } from '@/components/play/invite-friend-button';
import { LiveSpectateCard, LiveSpectateLockedNote } from '@/components/play/live-spectate-card';
import { ResultActions } from '@/components/play/result-actions';
import { ResultStamp } from '@/components/play/result-stamp';
import { WordInspectorModal } from '@/components/play/word-inspector-modal';
import { PairRecord } from '@/components/play/pair-record';
import { PlayerName } from '@/components/profile/player-name';
import { GameBanner, type BannerPlayer } from '@/components/game/game-banner';
import type { WordVerdict } from '@/components/play/board-kit';
import { loadPlayDictionary } from '@/lib/play/dictionary';
import { botPlays, fitsBoard, isCommon, makeBoard, scoreOf, solve, type Board } from '@/lib/play/engine';
import { botCrosswordRun, crosswordScoreBreakdown, type CrosswordScoreBreakdown } from '@/lib/play/crossword';
import {
  ATLAS_RULES,
  BOMB_RULES,
  CONNECTIONS_RULES,
  ETYMOLOGY_RULES,
  FLAG_RULES,
  IMPOSTER_RULES,
  LANGUAGE_RULES,
  OUTLINE_RULES,
  PHRASEBOOK_RULES,
  QUIZ_RULES,
  SPYMASTER_RULES,
  TABOO_RULES,
  WAVELENGTH_RULES,
  WORD_SEARCH_RULES,
} from '@/lib/play/options';
import { useToast } from '@/hooks/use-toast';
import { useRewards } from '@/components/rewards-provider';
import { ASKS_VARIANTS, BOT_LEVELS, CROSSWORD_VARIANTS, openSolved, playGameName, STYLE_LABEL, WORD_GAME_BY_ID, wordPoints, type WordGameId } from '@/lib/play/modes';
import { SPEED_RULES } from '@/lib/play/speed';
import { cn } from '@/lib/utils';
import { socialBeacon, socialPost } from '@/lib/social-client';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { ACCENT, DemoBubbles, DemoCipher, DemoCrossword, DemoRack, DemoSplice, DemoTrail, ModeInfoPanel } from '@/components/play/mode-kit';
import { howToSteps, type HowToId } from '@/components/play/how-to';
import { CountdownOverlay } from '@/components/play/countdown-overlay';

const BOT_ID = 'bot';

export default function PlayPage() {
  const id = String(useParams<{ id: string }>()?.id ?? '');
  const { userId } = useFirebase();
  return <PlaySession key={JSON.stringify([userId, id])} id={id} />;
}

function PlaySession({ id }: { id: string }) {
  const router = useRouter();
  const { userId, profile } = useFirebase();
  const { view: rawView, error, refresh, act, sendWord, ask, sendCrosswordChat, here, focused, connected, shaking, setShaking, setView, bump } = usePlay(id, userId);
  const view = useMemo(() => (rawView ? withReadableNames(rawView, userId, profile?.username) : rawView), [rawView, userId, profile?.username]);
  const def = view ? WORD_GAME_BY_ID.get(view.game) : null;

  const leavingRef = useRef(false);
  const givingUpRef = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const [givingUp, setGivingUp] = useState(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [matchLeaveOpen, setMatchLeaveOpen] = useState(false);

  const isSoloOrBot = Boolean(view && (view.style === 'solo' || view.style === 'bot'));
  const isSeatedLive = Boolean(view && userId && view.players.includes(userId) && view.status !== 'done');

  // Register presence on the play doc so all-absent games close after the grace window.
  useEffect(() => {
    if (!id || !isSeatedLive) return;
    let alive = true;
    void socialPost<{ closed?: boolean }>(`/api/play/${encodeURIComponent(id)}`, { action: 'here' })
      .then((res) => {
        if (alive && res?.closed) {
          forgetActiveGame(id);
        }
      })
      .catch(() => undefined);

    const markAway = () => {
      if (givingUpRef.current) return;
      socialBeacon(`/api/play/${encodeURIComponent(id)}`, { action: 'away' });
    };

    window.addEventListener('pagehide', markAway);
    return () => {
      alive = false;
      window.removeEventListener('pagehide', markAway);
      markAway();
    };
  }, [id, isSeatedLive]);

  const leave = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    givingUpRef.current = true;
    setGivingUp(true);
    setLeaving(true);
    setLeaveDialogOpen(false);
    forgetActiveGame(id);
    const shouldDeleteOrLeave = Boolean(
      view &&
        userId &&
        view.players.includes(userId) &&
        view.status !== 'done' &&
        (view.game === 'imposter' || view.game === 'taboo' || view.game === 'bomb' || view.game === 'wavelength' || view.game === 'spymaster' || (view.game === 'quiz' && Boolean(view.quizParty)) || view.status === 'open' || view.players.length <= 1)
    );
    const dest =
      view?.game === 'imposter'
        ? '/lobbies?section=imposter'
        : view?.game === 'taboo'
          ? '/lobbies?section=taboo'
          : view?.game === 'bomb' && view.style === 'party'
            ? '/lobbies?section=bomb'
            : view?.game === 'wavelength'
              ? '/lobbies?section=wavelength'
              : view?.game === 'spymaster'
                ? '/lobbies?section=spymaster'
                : view?.game === 'quiz' && view.quizParty
                  ? '/lobbies?section=quiz'
                  : '/';
    if (shouldDeleteOrLeave) {
      void socialPost(`/api/play/${encodeURIComponent(id)}`, { action: 'leave' })
        .catch(() => undefined)
        .finally(() => router.push(dest));
    } else {
      router.push(dest);
    }
  }, [id, router, userId, view, setLeaveDialogOpen]);

  const stepAway = () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    setLeaveDialogOpen(false);
    setMatchLeaveOpen(false);
    // Keep ActiveGame remembered and start the short absence timer on the server.
    socialBeacon(`/api/play/${encodeURIComponent(id)}`, { action: 'away' });
    router.push('/');
  };

  const forfeitAndLeave = () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    givingUpRef.current = true;
    setGivingUp(true);
    setLeaving(true);
    setMatchLeaveOpen(false);
    forgetActiveGame(id);
    const dest = view?.game === 'imposter' ? '/lobbies?section=imposter' : '/';
    void act('finish')
      .catch(() => socialPost(`/api/play/${encodeURIComponent(id)}`, { action: 'leave' }).catch(() => undefined))
      .finally(() => router.push(dest));
  };

  const requestMatchLeave = () => {
    if (view && view.status !== 'done' && view.players.length >= 2 && userId && view.players.includes(userId)) {
      setMatchLeaveOpen(true);
      return;
    }
    leave();
  };

  const handleBack = () => {
    if (isSoloOrBot && isSeatedLive) {
      setLeaveDialogOpen(true);
      return;
    }
    if (view && view.status === 'live' && view.players.length >= 2 && userId && view.players.includes(userId)) {
      stepAway();
      return;
    }
    leave();
  };

  const giveUpInPlace = useCallback(() => {
    if (!view || !isSeatedLive) return;
    forgetActiveGame(id);
    void act('finish').catch(() => undefined);
  }, [act, id, isSeatedLive, view]);

  const name = view ? playGameName(view.game) : '';
  const playHelpId: HowToId | undefined = view
    ? view.game === 'asks'
      ? view.variant === 'open'
        ? 'asks-open'
        : 'asks-letters'
      : view.game === 'crossword'
        ? view.crosswordVariant === 'cipher'
          ? 'crossword-cipher'
          : 'crossword-clues'
        : (view.game as HowToId)
    : undefined;
  const dock = useMemo(
    () =>
      view && name
        ? {
            title: `${name}, ${view.variant === 'open' ? 'anything' : STYLE_LABEL[view.style].toLowerCase()}`,
            helpId: playHelpId,
            rules: rulesFor(view),
            leaveLabel: isSoloOrBot && isSeatedLive ? 'Give up' : 'Leave game',
            onLeave: isSoloOrBot && isSeatedLive ? giveUpInPlace : leave,
          }
        : null,
    [view, name, playHelpId, isSoloOrBot, isSeatedLive, giveUpInPlace, leave],
  );
  useGameDock(dock);
  const seated = Boolean(!givingUp && view && userId && view.players.includes(userId));
  useActiveGameMarker(seated && view && name ? { kind: 'play', id: view.id, label: view.variant === 'open' ? 'Twenty-One, Anything' : name } : null, view?.status === 'done');

  // Reset scroll whenever transitioning to Waiting or Results so the stamp is never sliced behind GameBanner.
  // Must stay above all conditional game-room returns so React's hook order never changes when `view` loads.
  const isWaitingOrDone = Boolean(view && userId && (view.status === 'done' || view.finishedAt[userId]));
  useEffect(() => {
    if (!isWaitingOrDone) return;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [isWaitingOrDone]);

  // Unified fluid free-floating ChatDock for ALL 1v1 & Co-op /play/[id] games (except Anything duel, which IS a chat).
  const playChatDock = useMemo(() => {
    if (
      !view ||
      !userId ||
      !view.players.includes(userId) ||
      view.players.length < 2 ||
      (view.style !== 'pvp' && view.style !== 'coop') ||
      view.duel
    ) {
      return null;
    }
    const participants = view.players.map((pid) => ({
      id: pid,
      displayName: view.names[pid] ?? 'Player',
      isSelf: pid === userId,
    }));
    return (
      <ChatDock
        context={{ scope: 'play', playId: view.id, gameName: playGameName(view.game) }}
        availability="temporary"
        participantCount={participants.length}
        participants={participants}
      />
    );
  }, [view, userId]);

  // Imposter party table: full-viewport room with live clues, dossier peek, ballot, and table talk.
  if (view?.game === 'imposter' && view.imposter && userId) {
    return <ImposterRoom view={view} me={userId} act={act} here={here} focused={focused} connected={connected} onLeave={leave} />;
  }

  // Redacted (Taboo) party/online room.
  if (view?.game === 'taboo' && view.taboo && userId) {
    return <TabooRoom view={view} me={userId} act={act} here={here} focused={focused} connected={connected} onLeave={leave} />;
  }

  // Dial In (Wavelength Spectrum) party room.
  if (view?.game === 'wavelength' && view.wavelength && userId) {
    return <WavelengthRoom view={{ ...view, wavelength: view.wavelength }} me={userId} act={act} here={here} focused={focused} connected={connected} onLeave={leave} />;
  }

  // Press Desk (5x5 Spymaster) party room.
  if (view?.game === 'spymaster' && view.spymaster && userId) {
    return <SpymasterRoom view={{ ...view, spymaster: view.spymaster }} me={userId} act={act} here={here} focused={focused} connected={connected} onLeave={leave} />;
  }

  // Flag Dash sprint/duel room.
  if (view?.game === 'flags' && view.flags && userId) {
    const flagsRunning = view.players.includes(userId) && view.status !== 'done' && (Boolean(view.startedAt[userId]) || view.style !== 'pvp') && !view.finishedAt[userId];
    return (
      <>
        <FlagPlayRoom
          view={{ ...view, flags: view.flags }}
          me={userId}
          act={act}
          setView={setView}
          refresh={refresh}
          bump={bump}
          here={here}
          focused={focused}
          connected={connected}
          players={bannerPlayers(view, userId, here, focused)}
          onLeave={flagsRunning && view.style === 'pvp' ? requestMatchLeave : leave}
        />
        <LeaveMatchDialog
          open={matchLeaveOpen}
          onOpenChange={setMatchLeaveOpen}
          mode="step-away-or-forfeit"
          title="Leave Flag Dash?"
          description="Step away briefly to keep your seat, or finish the match now."
          busy={leaving}
          onStepAway={stepAway}
          onForfeit={forfeitAndLeave}
        />
        {playChatDock}
      </>
    );
  }

  // Borderline (country outlines) expedition/duel room.
  if (view?.game === 'outline' && view.outline && userId) {
    const outRunning = view.players.includes(userId) && view.status !== 'done' && (Boolean(view.startedAt[userId]) || view.style !== 'pvp') && !view.finishedAt[userId];
    return (
      <>
        <OutlinePlayRoom
          view={{ ...view, outline: view.outline }}
          me={userId}
          act={act}
          setView={setView}
          refresh={refresh}
          bump={bump}
          here={here}
          focused={focused}
          connected={connected}
          players={bannerPlayers(view, userId, here, focused)}
          onLeave={outRunning && view.style === 'pvp' ? requestMatchLeave : leave}
        />
        <LeaveMatchDialog
          open={matchLeaveOpen}
          onOpenChange={setMatchLeaveOpen}
          mode="step-away-or-forfeit"
          title="Leave Borderline?"
          description="Step away briefly to keep your seat, or finish the match now."
          busy={leaving}
          onStepAway={stepAway}
          onForfeit={forfeitAndLeave}
        />
        {playChatDock}
      </>
    );
  }

  // Atlas Spin (borderless 2-color globe) expedition/duel room.
  if (view?.game === 'atlas' && view.atlas && userId) {
    const atlasRunning = view.players.includes(userId) && view.status !== 'done' && (Boolean(view.startedAt[userId]) || view.style !== 'pvp') && !view.finishedAt[userId];
    return (
      <>
        <AtlasPlayRoom
          view={{ ...view, atlas: view.atlas }}
          me={userId}
          act={act}
          setView={setView}
          refresh={refresh}
          bump={bump}
          here={here}
          focused={focused}
          connected={connected}
          players={bannerPlayers(view, userId, here, focused)}
          onLeave={atlasRunning && view.style === 'pvp' ? requestMatchLeave : leave}
        />
        <LeaveMatchDialog
          open={matchLeaveOpen}
          onOpenChange={setMatchLeaveOpen}
          mode="step-away-or-forfeit"
          title="Leave Atlas Spin?"
          description="Step away briefly to keep your seat, or finish the match now."
          busy={leaving}
          onStepAway={stepAway}
          onForfeit={forfeitAndLeave}
        />
        {playChatDock}
      </>
    );
  }

  // Rootline (etymology) folio/duel room.
  if (view?.game === 'etymology' && view.etymology && userId) {
    const etymRunning = view.players.includes(userId) && view.status !== 'done' && (Boolean(view.startedAt[userId]) || view.style !== 'pvp') && !view.finishedAt[userId];
    return (
      <>
        <EtymologyPlayRoom
          view={{ ...view, etymology: view.etymology }}
          me={userId}
          act={act}
          setView={setView}
          refresh={refresh}
          bump={bump}
          here={here}
          focused={focused}
          connected={connected}
          players={bannerPlayers(view, userId, here, focused)}
          onLeave={etymRunning && view.style === 'pvp' ? requestMatchLeave : leave}
        />
        <LeaveMatchDialog
          open={matchLeaveOpen}
          onOpenChange={setMatchLeaveOpen}
          mode="step-away-or-forfeit"
          title="Leave Rootline?"
          description="Step away briefly to keep your seat, or finish the match now."
          busy={leaving}
          onStepAway={stepAway}
          onForfeit={forfeitAndLeave}
        />
        {playChatDock}
      </>
    );
  }

  // Word Search (Sopa de Letras) room.
  if (view?.game === 'wordsearch' && view.wordsearch && userId) {
    const wsRunning = view.players.includes(userId) && view.status !== 'done' && (Boolean(view.startedAt[userId]) || (view.style !== 'pvp' && view.style !== 'coop')) && !view.finishedAt[userId];
    return (
      <>
        <WordSearchPlayRoom
          view={{ ...view, wordsearch: view.wordsearch }}
          me={userId}
          act={act}
          setView={setView}
          bump={bump}
          here={here}
          focused={focused}
          connected={connected}
          players={bannerPlayers(view, userId, here, focused)}
          onLeave={wsRunning && (view.style === 'pvp' || view.style === 'coop') ? requestMatchLeave : leave}
        />
        <LeaveMatchDialog
          open={matchLeaveOpen}
          onOpenChange={setMatchLeaveOpen}
          mode="step-away-or-forfeit"
          title="Leave Word Search?"
          description="Step away briefly to keep your seat, or finish the match now."
          busy={leaving}
          onStepAway={stepAway}
          onForfeit={forfeitAndLeave}
        />
        {playChatDock}
      </>
    );
  }

  // Foreign Press (language ID) sprint/duel room.
  if (view?.game === 'language' && view.language && userId) {
    const langRunning = view.players.includes(userId) && view.status !== 'done' && (Boolean(view.startedAt[userId]) || view.style !== 'pvp') && !view.finishedAt[userId];
    return (
      <>
        <LanguagePlayRoom
          view={{ ...view, language: view.language }}
          me={userId}
          act={act}
          setView={setView}
          refresh={refresh}
          bump={bump}
          here={here}
          focused={focused}
          connected={connected}
          players={bannerPlayers(view, userId, here, focused)}
          onLeave={langRunning && view.style === 'pvp' ? requestMatchLeave : leave}
        />
        <LeaveMatchDialog
          open={matchLeaveOpen}
          onOpenChange={setMatchLeaveOpen}
          mode="step-away-or-forfeit"
          title="Leave Foreign Press?"
          description="Step away briefly to keep your seat, or finish the match now."
          busy={leaving}
          onStepAway={stepAway}
          onForfeit={forfeitAndLeave}
        />
        {playChatDock}
      </>
    );
  }

  // Phrasebook (Greek & Spanish learning) solo/bot/1v1 room.
  if (view?.game === 'phrasebook' && view.phrasebook && userId) {
    const pbRunning = view.players.includes(userId) && view.status !== 'done' && (Boolean(view.startedAt[userId]) || view.style !== 'pvp') && !view.finishedAt[userId];
    return (
      <>
        <PhrasebookPlayRoom
          view={{ ...view, phrasebook: view.phrasebook }}
          me={userId}
          act={act}
          setView={setView}
          refresh={refresh}
          bump={bump}
          here={here}
          focused={focused}
          connected={connected}
          players={bannerPlayers(view, userId, here, focused)}
          onLeave={pbRunning && view.style === 'pvp' ? requestMatchLeave : leave}
        />
        <LeaveMatchDialog
          open={matchLeaveOpen}
          onOpenChange={setMatchLeaveOpen}
          mode="step-away-or-forfeit"
          title="Leave Phrasebook?"
          description="Step away briefly to keep your seat, or finish the lesson now."
          busy={leaving}
          onStepAway={stepAway}
          onForfeit={forfeitAndLeave}
        />
        {playChatDock}
      </>
    );
  }

  // Pop Press (modern pop quiz: Solo/Bot/1v1 Duel or 2–8 player Party Room).
  if (view?.game === 'quiz' && (view.quiz || view.quizParty) && userId) {
    const quizRunning =
      Boolean(view.quiz) &&
      view.players.includes(userId) &&
      view.status !== 'done' &&
      (Boolean(view.startedAt[userId]) || view.style !== 'pvp') &&
      !view.finishedAt[userId];
    return (
      <>
        <QuizPlayRoom
          view={view}
          me={userId}
          act={act}
          setView={setView}
          refresh={refresh}
          bump={bump}
          here={here}
          focused={focused}
          connected={connected}
          players={bannerPlayers(view, userId, here, focused)}
          onLeave={quizRunning && view.style === 'pvp' ? requestMatchLeave : leave}
        />
        <LeaveMatchDialog
          open={matchLeaveOpen}
          onOpenChange={setMatchLeaveOpen}
          mode="step-away-or-forfeit"
          title="Leave Pop Press?"
          description="Step away briefly to keep your seat, or finish the match now."
          busy={leaving}
          onStepAway={stepAway}
          onForfeit={forfeitAndLeave}
        />
        {playChatDock}
      </>
    );
  }

  // Hot Type (Word Bomb: Party Room 2–8 or Vs Bot).
  if (view?.game === 'bomb' && view.bomb && userId) {
    return (
      <BombRoom
        view={{ ...view, bomb: view.bomb }}
        me={userId}
        act={act}
        setView={setView}
        refresh={refresh}
        bump={bump}
        here={here}
        focused={focused}
        connected={connected}
        onLeave={leave}
      />
    );
  }

  // Headlines (4×4 Connections: Solo, Vs Bot, or 1v1 Duel).
  if (view?.game === 'connections' && view.connections && userId) {
    const connRunning =
      view.players.includes(userId) &&
      view.status !== 'done' &&
      (Boolean(view.connections.myStartedAt) || view.style !== 'pvp') &&
      !view.finishedAt[userId];
    return (
      <>
        <ConnectionsPlayRoom
          view={{ ...view, connections: view.connections }}
          me={userId}
          act={act}
          setView={setView}
          refresh={refresh}
          bump={bump}
          here={here}
          focused={focused}
          connected={connected}
          players={bannerPlayers(view, userId, here, focused)}
          onLeave={connRunning && view.style === 'pvp' ? requestMatchLeave : leave}
        />
        <LeaveMatchDialog
          open={matchLeaveOpen}
          onOpenChange={setMatchLeaveOpen}
          mode="step-away-or-forfeit"
          title="Leave Headlines?"
          description="Step away briefly to keep your seat, or finish the match now."
          busy={leaving}
          onStepAway={stepAway}
          onForfeit={forfeitAndLeave}
        />
        {playChatDock}
      </>
    );
  }

  // Speed against a friend: its own screens, same live channel.
  if (view?.game === 'speed' && view.speed && userId) {
    const speedRunning = view.players.includes(userId) && view.status !== 'done' && Boolean(view.startedAt[userId]) && !view.finishedAt[userId];
    return (
      <>
        <SpeedVersus
          view={{ ...view, speed: view.speed }}
          me={userId}
          act={act}
          setView={setView}
          bump={bump}
          here={here}
          focused={focused}
          connected={connected}
          players={bannerPlayers(view, userId, here, focused)}
          onLeave={speedRunning ? () => setMatchLeaveOpen(true) : leave}
        />
        <LeaveMatchDialog
          open={matchLeaveOpen}
          onOpenChange={setMatchLeaveOpen}
          mode="step-away-or-forfeit"
          title="Leave the Speed race?"
          description="Your clock keeps running if you step away, or finish your run right now to lock in your score."
          stepAwayLabel="Step away (clock runs)"
          forfeitLabel="Finish run now"
          busy={leaving}
          onStepAway={stepAway}
          onForfeit={forfeitAndLeave}
        />
        {playChatDock}
      </>
    );
  }

  // Anything, duel version: the whole screen is the chat.
  if (view?.duel && userId && (view.players.includes(userId) || view.status === 'open')) {
    return (
      <>
        <AnythingRoom
          view={view}
          me={userId}
          act={act}
          here={here}
          focused={focused}
          connected={connected}
          shaking={shaking}
          setShaking={setShaking}
          onLeave={view.status !== 'done' && view.players.length >= 2 && view.players.includes(userId) ? requestMatchLeave : leave}
          onNoContest={() => void act('finish', { noContest: true })}
        />
        <LeaveMatchDialog
          open={matchLeaveOpen}
          onOpenChange={setMatchLeaveOpen}
          mode="step-away-or-forfeit"
          title="Leave this round?"
          description="Step away briefly to keep your seat, or end the round now."
          busy={leaving}
          onStepAway={stepAway}
          onForfeit={forfeitAndLeave}
        />
      </>
    );
  }

  // The ready card already shows the duration. Avoid a separate timer row above the seats.
  const timerInTutorial = Boolean(
    view && def?.seconds && userId && isSeatedLive && !view.startedAt[userId] && !view.finishedAt[userId]
  );

  // Actively playing Crossword gets a viewport-fitted layout so grid + full 3-row keyboard never clip.
  const cwPlayingFit = Boolean(
    view?.game === 'crossword' &&
      userId &&
      view.players.includes(userId) &&
      view.status !== 'done' &&
      !view.finishedAt[userId] &&
      Boolean(view.startedAt[userId] || (view.style !== 'pvp' && view.style !== 'coop'))
  );

  return (
    <div
      className={cn(
        'mx-auto flex w-full max-w-2xl flex-col px-3 pb-safe sm:px-4',
        cwPlayingFit ? 'h-[var(--app-h,100dvh)] overflow-hidden' : 'min-h-[100dvh]'
      )}
    >
      <GameBanner
        className={cn('px-0', timerInTutorial && '[&_.rule-double]:mb-1.5')}
        title={def?.name ?? ' '}
        onBack={handleBack}
        mode={view ? { icon: STYLE_ICON[view.style], label: STYLE_LABEL[view.style], detail: timerInTutorial ? null : modeDetail(view, def?.seconds) } : undefined}
        players={view && userId ? bannerPlayers(view, userId, here, focused) : undefined}
        together={view?.style === 'coop'}
        extra={isSoloOrBot && isSeatedLive ? <GiveUpButton onGiveUp={giveUpInPlace} /> : null}
      >
        {view && view.status !== 'done' && userId && (() => {
          const otherUid = view.players.find((p) => p !== userId) ?? null;
          return (
            <MatchStatusBar
              connected={connected}
              peerName={otherUid && view.style !== 'solo' && view.style !== 'bot' ? (view.names[otherUid] ?? 'Opponent') : null}
              peerHere={otherUid ? Boolean(here[otherUid]) : undefined}
              peerFocused={otherUid ? Boolean(focused[otherUid]) : undefined}
            />
          );
        })()}
      </GameBanner>

      {error && !view && (
        <div className="mt-16 text-center">
          <p className="font-display text-2xl font-bold">{error}</p>
          <button type="button" onClick={leave} className="btn-press mt-6 h-11 bg-card px-5 [--press:3px]">
            Front page
          </button>
        </div>
      )}
      {!view && !error && <div className="mx-auto mt-20 h-10 w-10 animate-spin rounded-full border-4 border-ink/20 border-t-ink" aria-label="Loading" />}
      {view && userId && <Game view={view} me={userId} act={act} sendWord={sendWord} ask={ask} sendCrosswordChat={sendCrosswordChat} here={here} onLeave={leave} />}

      <LeaveSoloDialog
        open={leaveDialogOpen}
        onOpenChange={setLeaveDialogOpen}
        onComeBack={stepAway}
        onGiveUp={leave}
        busy={leaving}
        hasClock={Boolean(def?.seconds)}
      />
      {playChatDock}
    </div>
  );
}

/**
 * Older games stored a guest's uid as their name. Show my own handle for me,
 * and "Guest" for anyone whose stored name is just their uid.
 */
function withReadableNames(view: PlayView, me: string | null, myName?: string | null): PlayView {
  const names: Record<string, string> = {};
  for (const [uid, name] of Object.entries(view.names ?? {})) names[uid] = !name || name === uid ? 'Guest' : name;
  if (me && myName) names[me] = myName;
  return { ...view, names };
}

const STYLE_ICON = { solo: User, bot: Bot, pvp: Swords, coop: Handshake, party: Users } as const;

/** Who is seated: me first, then the other seat (a friend, the bot, or an empty seat). Solo games show nobody. */
function bannerPlayers(view: PlayView, me: string, here: Record<string, boolean>, focused: Record<string, boolean> = {}): BannerPlayer[] | undefined {
  if (view.style === 'solo') return undefined;
  const seatSubtitle = (p: string): string | null => {
    if (view.status === 'done' || !view.startedAt[p]) return null;
    if (view.game === 'rack' || view.game === 'trail' || view.game === 'splice' || view.game === 'crossword') {
      const wordCount = view.counts[p] ?? 0;
      return `${wordCount} ${wordCount === 1 ? 'word' : 'words'}`;
    }
    if (view.game === 'connections' && view.connections) {
      const solved = p === me ? view.connections.solvedGroups.length : (view.connections.rivalProgress?.solved ?? 0);
      return `${solved}/4 groups`;
    }
    if (view.game === 'outline' && view.outline) {
      const done =
        view.outline.completedCounts?.[p] ??
        (view.outline.rounds?.[p]?.filter((r) => r.solved || r.skipped || r.guesses.length >= 6).length ?? 0);
      return `${done}/${view.outline.count}`;
    }
    if (view.game === 'atlas' && view.atlas) {
      const done = view.atlas.completedCounts?.[p] ?? (view.atlas.rounds?.[p]?.length ?? 0);
      return `${done}/${view.atlas.count}`;
    }
    if (view.game === 'etymology' && view.etymology) {
      const done = view.etymology.answerCounts?.[p] ?? (view.etymology.answers?.[p]?.length ?? 0);
      return `${done}/${view.etymology.count}`;
    }
    if (view.game === 'language' && view.language) {
      const done = view.language.answerCounts?.[p] ?? (view.language.answers?.[p]?.length ?? 0);
      return `${done}/${view.language.count}`;
    }
    if (view.game === 'phrasebook' && view.phrasebook) {
      const done = view.phrasebook.answerCounts?.[p] ?? (view.phrasebook.answers?.[p]?.length ?? 0);
      return `${done}/${view.phrasebook.count}`;
    }
    if (view.game === 'wordsearch' && view.wordsearch) {
      const done = view.wordsearch.foundCounts?.[p] ?? (view.wordsearch.found?.[p]?.length ?? 0);
      return `${done}`;
    }
    if (view.game === 'flags' && view.flags) {
      const done = view.flags.answerCounts?.[p] ?? (view.flags.answers?.[p]?.length ?? 0);
      return `${done}/${view.flags.count}`;
    }
    if (view.game === 'quiz' && view.quiz) {
      const answered =
        p === me ? (view.quiz.myRun?.answers.length ?? 0) : (view.quiz.rivalProgress?.answered ?? 0);
      return `${answered}/${view.quiz.deck.length}`;
    }
    return null;
  };
  const seat = (p: string): BannerPlayer => {
    const name = view.names[p] ?? 'Player';
    return {
      id: p,
      uid: p,
      label: name,
      name: <PlayerName uid={p} name={name} className="decoration-1" />,
      here: p === me ? true : Boolean(here[p]),
      focused: p === me ? true : Boolean(focused[p]),
      clock: seatSubtitle(p),
    };
  };
  const seated = view.players.includes(me) ? [me, ...view.players.filter((p) => p !== me)] : view.players;
  const out = seated.map(seat);
  if (view.style === 'bot') out.push({ id: BOT_ID, name: `${BOT_LEVELS.find((b) => b.id === view.bot)?.name ?? 'Steady'} bot`, bot: true, here: true });
  else if (out.length === 1) out.push({ id: 'open-seat', name: view.style === 'coop' ? 'Waiting for teammate' : '1v1 · Waiting', pending: true });
  return out;
}

/** Mode details for the header line: only what the title and seats don't already say. */
function modeDetail(view: PlayView, seconds?: number | null) {
  if (seconds) return seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds}s`;
  if (view.game === 'asks') return view.variant === 'open' ? 'Anything goes' : '5 letters';
  if (view.game === 'crossword') return view.crosswordVariant === 'cipher' ? 'Codeword' : 'Dictionary';
  return null;
}

/** The rules for this round: Twenty-One's and Crossword's depend on which kind it is. */
function rulesFor(view: PlayView) {
  if (view.game === 'speed') return SPEED_RULES;
  if (view.game === 'imposter') return IMPOSTER_RULES;
  if (view.game === 'taboo') return TABOO_RULES;
  if (view.game === 'flags') return FLAG_RULES;
  if (view.game === 'outline') return OUTLINE_RULES;
  if (view.game === 'atlas') return ATLAS_RULES;
  if (view.game === 'etymology') return ETYMOLOGY_RULES;
  if (view.game === 'language') return LANGUAGE_RULES;
  if (view.game === 'phrasebook') return PHRASEBOOK_RULES;
  if (view.game === 'wordsearch') return WORD_SEARCH_RULES;
  if (view.game === 'quiz') return QUIZ_RULES;
  if (view.game === 'bomb') return BOMB_RULES;
  if (view.game === 'connections') return CONNECTIONS_RULES;
  if (view.game === 'wavelength') return WAVELENGTH_RULES;
  if (view.game === 'spymaster') return SPYMASTER_RULES;
  if (view.game === 'asks') return ASKS_VARIANTS.find((v) => v.id === view.variant)?.rules ?? [];
  if (view.game === 'crossword') return CROSSWORD_VARIANTS.find((v) => v.id === view.crosswordVariant)?.rules ?? [];
  return WORD_GAME_BY_ID.get(view.game)?.rules ?? [];
}

function Game({
  view,
  me,
  act,
  sendWord,
  ask,
  sendCrosswordChat,
  here,
  onLeave,
}: {
  view: PlayView;
  me: string;
  act: ReturnType<typeof usePlay>['act'];
  sendWord: ReturnType<typeof usePlay>['sendWord'];
  ask: ReturnType<typeof usePlay>['ask'];
  sendCrosswordChat: ReturnType<typeof usePlay>['sendCrosswordChat'];
  here: Record<string, boolean>;
  onLeave: () => void;
}) {
  const def = WORD_GAME_BY_ID.get(view.game)!;
  const board = useMemo(() => makeBoard(view.game as WordGameId, view.seed), [view.game, view.seed]);
  const isPlayer = view.players.includes(me);
  const social = view.style === 'pvp' || view.style === 'coop';
  const other = view.players.find((p) => p !== me) ?? null;
  const [dict, setDict] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (view.game !== 'asks' && view.game !== 'crossword') void loadPlayDictionary().then(setDict);
  }, [view.game]);

  if (!isPlayer) {
    if (view.status === 'open') return <JoinCard view={view} act={act} />;
    if (view.status === 'done') return <Results view={view} me={me} board={board} dict={dict} act={act} sendCrosswordChat={sendCrosswordChat} spectator />;
    return <Notice title="This game is full" body="Both seats are taken." />;
  }
  if (view.status === 'done') return <Results view={view} me={me} board={board} dict={dict} act={act} sendCrosswordChat={sendCrosswordChat} />;
  if (view.waitingForWord)
    return (
      <section className="mx-auto mt-6 w-full max-w-md space-y-4 text-center">
        <InvitePanel view={view} me={me} act={act} />
        <p className="text-sm text-ink-soft">
          {view.variant === 'open' ? 'Waiting for your friend to write something for you to find.' : 'Waiting for your friend to pick your word.'}
        </p>
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-sm font-bold text-ink-soft transition-colors hover:border-tomato hover:text-tomato"
        >
          <LogOut className="h-4 w-4" />
          Leave lobby
        </button>
      </section>
    );
  // In an open round you keep answering their questions after you finish your own.
  if (view.variant === 'open') return <OpenPlaying view={view} me={me} other={other} act={act} here={here} />;
  if (view.finishedAt[me]) return <Waiting view={view} me={me} other={other} here={other ? here[other] : false} act={act} sendCrosswordChat={sendCrosswordChat} onLeave={onLeave} />;
  const otherHere = other ? Boolean(here[other]) : undefined;
  const needsReady = !view.startedAt[me] && (view.game === 'crossword' ? social : view.game !== 'asks');
  if (needsReady) return <Ready view={view} me={me} other={other} act={act} here={otherHere} onLeave={onLeave} />;

  return <Playing view={view} me={me} board={board} dict={dict} act={act} sendWord={sendWord} ask={ask} sendCrosswordChat={sendCrosswordChat} social={social} def={def} otherHere={otherHere} />;
}

/* ── before play ──────────────────────────────────────────────────────── */

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="mt-16 text-center">
      <p className="font-display text-3xl font-extrabold">{title}</p>
      <p className="mt-2 text-ink-soft">{body}</p>
    </div>
  );
}

function shareUrl(id: string) {
  return typeof window === 'undefined' ? `/play/${id}` : `${window.location.origin}/play/${id}`;
}

function InvitePanel({
  view,
  me,
  act,
  settled = false,
  hideFallback = false,
}: {
  view: PlayView;
  me?: string;
  act?: ReturnType<typeof usePlay>['act'];
  settled?: boolean;
  hideFallback?: boolean;
}) {
  const url = shareUrl(view.id);
  const canToggle = Boolean(me && act && view.createdBy === me && view.status === 'open');
  const canBot = Boolean(
    !hideFallback &&
      canToggle &&
      view.style === 'pvp' &&
      view.players.length === 1 &&
      view.variant !== 'open'
  );
  const canSolo = Boolean(
    !hideFallback &&
      canToggle &&
      (view.style === 'pvp' || view.style === 'coop') &&
      view.players.length === 1 &&
      view.variant !== 'open'
  );
  return (
    <LobbyInviteBar
      code={view.id}
      url={url}
      isPrivate={!view.isPublic}
      canToggleVisibility={canToggle}
      onToggleVisibility={canToggle ? (nextPublic) => act!('visibility', { isPublic: nextPublic }) : undefined}
      onPlayBot={canBot ? (bot) => act!('switch_to_bot', { bot }) : undefined}
      onPlaySolo={canSolo ? () => act!('switch_to_solo') : undefined}
      botSettled={settled}
      initialInvitedUids={view.invitedUids ?? []}
      inviteTarget={{ kind: 'play', playId: view.id, gameTitle: playGameName(view.game), url }}
      className="w-full"
    />
  );
}

function JoinCard({ view, act }: { view: PlayView; act: ReturnType<typeof usePlay>['act'] }) {
  const def = WORD_GAME_BY_ID.get(view.game)!;
  const { playSound } = useSound();
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const host = view.names[view.createdBy] ?? 'A friend';
  const open = view.variant === 'open';
  const ready = !view.needsWordFromMe || (open ? word.trim().length >= 2 : word.length === 5);
  const join = async () => {
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      await act('join', view.needsWordFromMe ? { wordForThem: word } : {});
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t join');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="mx-auto mt-8 w-full max-w-md">
      <div className="sheet p-6 text-center">
        <p className="kicker">{STYLE_LABEL[view.style]}</p>
        <p className="mt-1 font-display text-3xl font-extrabold leading-tight">
          <PlayerName uid={view.createdBy} name={host} /> {view.style === 'coop' ? 'wants a partner' : 'challenges you'}
        </p>
        <ul className="mt-4 space-y-1 text-left text-[0.95rem]">
          {rulesFor(view).map((r) => (
            <li key={r} className="flex gap-2">
              <span className="mt-[0.55rem] h-1.5 w-1.5 shrink-0 rounded-full bg-ink" aria-hidden />
              {r}
            </li>
          ))}
        </ul>
        {view.needsWordFromMe && open && (
          <label className="mt-5 block text-left">
            <span className="font-semibold">Something for {host} to find</span>
            <input
              value={word}
              onChange={(e) => setWord(e.target.value.slice(0, 40))}
              placeholder="A person, place or thing"
              className="mt-1.5 h-12 w-full rounded-md border-2 border-ink bg-card px-3 text-lg font-semibold"
              autoComplete="off"
            />
            <span className="mt-1 block text-xs text-ink-soft">Only {host} has to find it. You answer their questions.</span>
          </label>
        )}
        {view.needsWordFromMe && !open && (
          <label className="mt-5 block text-left">
            <span className="font-semibold">Pick a five-letter word for {host}</span>
            <input
              value={word}
              onChange={(e) =>
                setWord(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z]/g, '')
                    .slice(0, 5),
                )
              }
              className="mt-1.5 h-12 w-full rounded-md border-2 border-ink bg-card px-3 font-display text-xl font-bold uppercase tracking-widest"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
            />
          </label>
        )}
        {err && <p className="mt-3 text-sm text-tomato">{err}</p>}
        <button type="button" disabled={busy || !ready} onClick={() => void join()} className="btn-press mt-5 h-12 w-full bg-pink text-on-pink [--press:4px]">
          {busy ? 'Joining…' : 'Join'}
        </button>
      </div>
    </section>
  );
}

function Ready({ view, me, other, act, here, onLeave }: { view: PlayView; me: string; other: string | null; act: ReturnType<typeof usePlay>['act']; here?: boolean; onLeave: () => void }) {
  const def = WORD_GAME_BY_ID.get(view.game)!;
  const { playSound, playCue } = useSound();
  const [count, setCount] = useState<number | null>(null);
  const [info, setInfo] = useState(false);
  const [joinedBanner, setJoinedBanner] = useState<string | null>(null);
  const prevOtherRef = useRef<string | null>(other);
  useEffect(() => {
    if (other && !prevOtherRef.current) {
      prevOtherRef.current = other;
      const label = `${view.names[other] ?? 'A player'} joined the puzzle!`;
      let hideTimer: number | undefined;
      const showTimer = window.setTimeout(() => {
        playSound('ready');
        setJoinedBanner(label);
        hideTimer = window.setTimeout(() => setJoinedBanner(null), 3200);
      }, 0);
      return () => {
        window.clearTimeout(showTimer);
        if (hideTimer !== undefined) window.clearTimeout(hideTimer);
      };
    }
    prevOtherRef.current = other;
  }, [other, view.names, playSound]);
  useScrollLock(count !== null || info);
  const accent = def.accent;
  const howId: HowToId =
    view.game === 'asks'
      ? view.variant === 'open'
        ? 'asks-open'
        : 'asks-letters'
      : view.game === 'crossword'
        ? view.crosswordVariant === 'cipher'
          ? 'crossword-cipher'
          : 'crossword-clues'
        : (view.game as 'rack' | 'trail' | 'splice');
  const demo =
    view.game === 'rack' ? (
      <DemoRack />
    ) : view.game === 'trail' ? (
      <DemoTrail />
    ) : view.game === 'splice' ? (
      <DemoSplice />
    ) : view.game === 'crossword' ? (
      view.crosswordVariant === 'cipher' ? (
        <DemoCipher />
      ) : (
        <DemoCrossword />
      )
    ) : (
      <DemoBubbles q={view.variant === 'open' ? 'Is it alive?' : 'Has an E?'} a={view.variant === 'open' ? 'No' : 'Yes, 1'} />
    );
  const begin = () => {
    playSound('ready');
    setCount(3);
  };
  useEffect(() => {
    if (count === null) return;
    playCue({ kind: 'countdown', step: count });
    if (count === 0) {
      void act('start');
      return;
    }
    const t = window.setTimeout(() => setCount((c) => (c === null ? null : c - 1)), 700);
    return () => window.clearTimeout(t);
  }, [count, act, playCue]);

  const isOpenSoloHost = view.status === 'open' && view.createdBy === me && view.players.length === 1 && view.variant !== 'open';
  const canBotFallback = isOpenSoloHost && view.style === 'pvp';
  const canSoloFallback = isOpenSoloHost && (view.style === 'pvp' || view.style === 'coop');

  return (
    <section className={cn(
      'mx-auto flex w-full max-w-md flex-col gap-3 py-1 [@media(max-height:690px)]:gap-2',
      isOpenSoloHost && 'max-h-[44rem] flex-1 justify-between'
    )}>
      {joinedBanner && (
        <div className="animate-press-in rounded-full border-2 border-ink bg-kelly px-3 py-1 text-center text-xs font-extrabold text-on-kelly shadow-print-sm">
          {joinedBanner}
        </div>
      )}
      <div className={cn('relative overflow-hidden rounded-2xl border-2 border-ink px-3 py-[clamp(8px,1.5dvh,16px)] [@media(max-height:690px)]:py-1 shadow-print', ACCENT[accent].bg, ACCENT[accent].on)}>
        <span className="halftone pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-30" aria-hidden />
        <div className="relative flex items-center gap-3">
          <div className="grid min-h-[4.3rem] w-[6.6rem] [@media(max-height:740px)]:hidden shrink-0 place-items-center overflow-hidden rounded-lg border-2 border-ink bg-card p-1 text-ink">{demo}</div>
          <div className="min-w-0 flex-1 [@media(max-height:740px)]:grid [@media(max-height:740px)]:grid-cols-[1fr_auto] [@media(max-height:740px)]:items-center">
            <p className="font-display text-lg font-extrabold leading-tight [@media(max-height:640px)]:text-sm">{def.blurb}</p>
            {def.seconds ? <p className="col-start-1 mt-0.5 text-xs font-semibold opacity-90">{def.seconds} seconds<span className="[@media(max-height:640px)]:hidden"> on the clock</span></p> : null}
            <button
              type="button"
              onClick={() => {
                playSound('pop_tap');
                setInfo(true);
              }}
              className="col-start-2 row-start-1 row-span-2 mt-1.5 inline-flex h-8 [@media(max-height:740px)]:mt-0 items-center gap-1 rounded-full border-2 border-ink bg-paper px-2.5 text-[0.7rem] font-bold text-ink shadow-print-sm"
            >
              <Info className="h-3 w-3" strokeWidth={2.75} /> How to play
            </button>
          </div>
        </div>
      </div>
      {view.status === 'open' && view.style !== 'solo' && <InvitePanel view={view} me={me} act={act} hideFallback />}
      {other && (
        <RivalStartedBanner
          rivalName={view.names[other] ?? 'Your rival'}
          rivalStarted={Boolean(view.startedAt[other])}
          rivalFinished={Boolean(view.finishedAt[other])}
        />
      )}
      {other && view.startedAt[other] && !view.finishedAt[other] && view.game !== 'asks' && (
        <LiveSpectateLockedNote rivalName={view.names[other] ?? 'Your rival'} />
      )}
      {other && (view.style === 'pvp' || view.style === 'coop') && (
        <PairRecord other={other} otherName={view.names[other]} mode={view.game} kind={view.style} />
      )}

      {info && (
        <div className="fixed inset-0 z-50">
          <ModeInfoPanel open onClose={() => setInfo(false)} accent={accent} title={def.name} helpId={howId} steps={howToSteps(howId)} />
        </div>
      )}

      <div className="flex flex-col gap-[clamp(12px,2dvh,20px)]">
        {(canBotFallback || canSoloFallback) && (
          <LobbyBotSwitch
            variant="card"
            onConfirm={canBotFallback ? (bot) => act('switch_to_bot', { bot }) : undefined}
            onSolo={canSoloFallback ? () => act('switch_to_solo') : undefined}
          />
        )}
        <div className="flex flex-col gap-2 [@media(max-height:810px)]:flex-row [@media(max-height:810px)]:gap-3">
          <button type="button" onClick={begin} disabled={count !== null} className={cn('btn-press h-12 w-full min-w-0 text-base [--press:4px]', ACCENT[accent].bg, ACCENT[accent].on)}>
            {canBotFallback ? 'Start my 1v1 run' : 'Start the clock'}
          </button>
          {view.style !== 'solo' && (
            <button
              type="button"
              onClick={onLeave}
              disabled={count !== null}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border-2 border-ink/25 bg-card px-3 text-sm font-bold text-ink-soft transition-colors hover:border-tomato hover:text-tomato"
            >
              <LogOut className="h-3.5 w-3.5" />
              Leave lobby
            </button>
          )}
        </div>
      </div>
      <CountdownOverlay count={count} accent={accent} />
    </section>
  );
}

/* ── playing ──────────────────────────────────────────────────────────── */

function Playing({
  view,
  me,
  board,
  dict,
  act,
  sendWord,
  ask,
  social,
  def,
  otherHere,
}: {
  view: PlayView;
  me: string;
  board: Board;
  dict: Set<string> | null;
  act: ReturnType<typeof usePlay>['act'];
  sendWord: ReturnType<typeof usePlay>['sendWord'];
  ask: ReturnType<typeof usePlay>['ask'];
  sendCrosswordChat: ReturnType<typeof usePlay>['sendCrosswordChat'];
  social: boolean;
  def: NonNullable<ReturnType<typeof WORD_GAME_BY_ID.get>>;
  otherHere?: boolean;
}) {
  const { playCue } = useSound();
  const [found, setFound] = useState<string[]>(view.words[me] ?? []);
  const team = useMemo(() => (view.style === 'coop' ? view.players.filter((p) => p !== me).flatMap((p) => view.words[p] ?? []) : []), [view, me]);
  const started = view.startedAt[me] ?? 0;
  const deadline = def.seconds && started ? started + def.seconds * 1000 : null;
  const [now, setNow] = useState(() => Date.now());
  const ended = useRef(false);

  useEffect(() => {
    if (!deadline && view.game !== 'crossword') return;
    const t = window.setInterval(() => setNow(Date.now()), deadline ? 200 : 1000);
    return () => window.clearInterval(t);
  }, [deadline, view.game]);

  const leftMs = deadline ? Math.max(0, deadline - now) : null;
  const lastWarn = useRef(0);
  useEffect(() => {
    if (leftMs === null) return;
    const s = Math.ceil(leftMs / 1000);
    if (s <= 5 && s > 0 && s !== lastWarn.current) {
      lastWarn.current = s;
      playCue({ kind: 'clockWarn' });
    }
    if (leftMs === 0 && !ended.current) {
      ended.current = true;
      void act('finish').catch(() => undefined);
    }
  }, [leftMs, act, playCue]);

  // Bot: replays its run against the same clock.
  const botRun = useMemo(() => {
    if (view.style !== 'bot' || !dict || board.kind === 'asks' || !def.seconds) return null;
    return botPlays(view.game as WordGameId, view.seed, view.bot ?? 'steady', solve(board, dict), def.seconds);
  }, [view.style, view.game, view.seed, view.bot, dict, board, def.seconds]);
  const botSoFar = botRun && deadline ? botRun.filter((p) => p.at <= def.seconds! * 1000 - (leftMs ?? 0)) : [];

  // Optimistic: the dictionary and board are already here, so a word that passes
  // locally scores at once. The server still checks it; if it disagrees (clock,
  // or a co-op partner got there first) the word comes back off the list.
  const { toast } = useToast();
  const onWord = useCallback(
    async (w: string): Promise<WordVerdict> => {
      if (leftMs === 0) return 'time';
      if (found.includes(w)) return 'repeat';
      if (team.includes(w)) return 'teammate';
      if (dict && !dict.has(w)) return 'not_word';
      const confirmLocally = Boolean(dict) && fitsBoard(board, w);
      const send = sendWord(w).then(
        (r) => (r.ok ? 'ok' : ((r.reason as WordVerdict) ?? 'not_word')),
        (e: unknown): WordVerdict => (e instanceof Error && /time/i.test(e.message) ? 'time' : 'not_word'),
      );
      if (!confirmLocally) {
        const v = await send;
        if (v === 'ok') setFound((f) => (f.includes(w) ? f : [...f, w]));
        return v;
      }
      setFound((f) => (f.includes(w) ? f : [...f, w]));
      void send.then((v) => {
        if (v === 'ok' || v === 'repeat') return;
        setFound((f) => f.filter((x) => x !== w));
        toast({
          title: `${w.toUpperCase()} didn’t count`,
          description: v === 'teammate' ? 'Your partner found it first.' : v === 'time' ? 'It landed after the clock.' : 'The server didn’t accept it.',
        });
      });
      return 'ok';
    },
    [dict, board, found, team, leftMs, sendWord, toast],
  );

  const myScore = scoreOf(found);
  const teamScore = scoreOf([...new Set([...found, ...team])]);
  const { rtdb } = useFirebase();

  // Publish lightweight event-driven live progress for in-lobby spectators (only on word changes).
  useEffect(() => {
    if (!rtdb || !social || board.kind === 'crossword' || board.kind === 'asks') return;
    void set(ref(rtdb, `games/play_${view.id}/typing/${me}/words`), {
      count: found.length,
      score: myScore,
      updatedAt: Date.now(),
    }).catch(() => {});
  }, [rtdb, social, board.kind, view.id, me, found, myScore]);

  if (board.kind === 'crossword') {
    const cwMe = view.cwSolved?.[me] ?? [];
    const cwTeam = view.style === 'coop' ? view.players.filter((p) => p !== me).flatMap((p) => view.cwSolved?.[p] ?? []) : [];
    const cwReveals = view.cwReveals?.[me] ?? 0;
    const otherUid = view.players.find((p) => p !== me) ?? null;
    const cwBot = view.style === 'bot' ? botCrosswordRun(board, view.seed, view.bot ?? 'steady') : null;
    const elapsedMs = started ? Math.max(0, now - started) : 0;
    const elapsedSec = Math.round(elapsedMs / 1000);
    const cwBotSoFar = cwBot ? cwBot.steps.filter((s) => s.at <= elapsedMs) : [];
    const myBreakdown = crosswordScoreBreakdown(
      board,
      view.style === 'coop' ? [...cwMe, ...cwTeam] : cwMe,
      cwReveals,
      elapsedSec
    );
    const botLiveScore = cwBot
      ? crosswordScoreBreakdown(
          board,
          cwBotSoFar.map((s) => s.entryId),
          cwBot.reveals,
          elapsedSec
        ).total
      : null;

    return (
      <CrosswordDuelView
        view={view}
        me={me}
        otherUid={otherUid}
        board={board}
        cwMe={cwMe}
        cwTeam={cwTeam}
        cwReveals={cwReveals}
        elapsedSec={elapsedSec}
        myBreakdown={myBreakdown}
        botSolved={cwBot ? cwBotSoFar.length : null}
        botScore={botLiveScore}
        social={social}
        onSolveWord={async (entryId, w) => {
          await act('cw_word', { entryId, word: w });
        }}
        onReveal={async () => {
          await act('cw_reveal');
        }}
        onFinish={() => void act('finish')}
      />
    );
  }

  if (board.kind === 'asks') {
    const key = view.style === 'coop' ? 'team' : me;
    return (
      <div className="mt-4">
        <AsksBoard
          log={view.log[key] ?? []}
          names={view.names}
          disabled={false}
          showCount={view.style !== 'pvp'}
          onAsk={async (q) => {
            try {
              const r = await ask(q);
              return { ok: r.ok, reason: r.reason };
            } catch (e) {
              return { ok: false, reason: e instanceof Error ? e.message : undefined };
            }
          }}
        />
        <button type="button" onClick={() => void act('finish')} className="mx-auto mt-6 block text-sm text-ink-soft underline underline-offset-4">
          Give up
        </button>
      </div>
    );
  }

  return (
    <div className="mt-3 flex flex-1 flex-col">
      {/* Clock and scores */}
      <div className="flex items-center gap-3">
        <span className={cn('numeral w-14 text-2xl font-extrabold tabular-nums', (leftMs ?? 99999) <= 10000 && 'text-tomato')}>
          {leftMs !== null ? `${Math.floor(leftMs / 60000)}:${String(Math.ceil((leftMs % 60000) / 1000) % 60).padStart(2, '0')}` : ''}
        </span>
        <div className="relative h-3 flex-1 overflow-hidden rounded-full border-2 border-ink bg-card">
          <div
            className={cn('absolute inset-y-0 left-0 transition-[width] duration-200 ease-linear', (leftMs ?? 1e9) <= 10000 ? 'bg-tomato' : 'bg-sun')}
            style={{ width: `${deadline ? ((leftMs ?? 0) / (def.seconds! * 1000)) * 100 : 100}%` }}
          />
        </div>
        <span className="text-right">
          <span className="numeral block text-2xl font-extrabold leading-none">{(view.style === 'coop' ? teamScore : myScore).toLocaleString()}</span>
          <span className="text-[0.7rem] text-ink-soft">{view.style === 'coop' ? 'team' : 'points'}</span>
        </span>
      </div>
      {botRun && (
        <div className="mt-2 flex items-center justify-between rounded-md border-[1.5px] border-ink/25 px-3 py-1.5 text-sm">
          <span className="flex items-center gap-1.5 font-semibold">
            <Bot className="h-4 w-4" /> So far
          </span>
          <span className="numeral font-bold">
            {scoreOf(botSoFar.map((b) => b.word)).toLocaleString()} · {botSoFar.length} words
          </span>
        </div>
      )}

      <div className="mt-2 flex-1">
        {board.kind === 'rack' && <RackBoard board={board} found={found} team={team} dict={dict} disabled={leftMs === 0} onWord={onWord} />}
        {board.kind === 'trail' && <TrailBoard board={board} found={found} team={team} dict={dict} disabled={leftMs === 0} onWord={onWord} />}
        {board.kind === 'splice' && <SpliceBoard board={board} found={found} team={team} dict={dict} disabled={leftMs === 0} onWord={onWord} />}
      </div>
    </div>
  );
}

function OpenPlaying({
  view,
  me,
  other,
  act,
  here,
}: {
  view: PlayView;
  me: string;
  other: string | null;
  act: ReturnType<typeof usePlay>['act'];
  here: Record<string, boolean>;
}) {
  const { playCue } = useSound();
  const theirs = other ? (view.qa[other] ?? []) : [];
  const pending = theirs.filter((q) => !q.a).length;
  // A new question for me: a cue so it doesn't go unnoticed.
  const seen = useRef(pending);
  useEffect(() => {
    if (pending > seen.current) playCue({ kind: 'reveal', marks: ['present'], staggerMs: 0, flipMs: 180 });
    seen.current = pending;
  }, [pending, playCue]);

  const run = async (action: string, extra: Record<string, unknown>) => {
    try {
      await act(action, extra);
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : 'That didn’t go through';
    }
  };
  return (
    <div className="mt-4 pb-10">
      {view.status === 'open' && <div className="mb-4"><InvitePanel view={view} me={me} act={act} /></div>}
      <OpenAsksBoard
        me={me}
        other={other}
        names={view.names}
        qa={view.qa}
        iWrote={view.iWrote}
        finished={Boolean(view.finishedAt[me])}
        otherHere={other ? Boolean(here[other]) : false}
        onAsk={(text, guess) => run('question', { text, guess })}
        onAnswer={(index, answer, note) => run('answer', { index, answer, note })}
      />
      {!view.finishedAt[me] && (
        <button type="button" onClick={() => void act('finish')} className="mx-auto mt-6 block text-sm text-ink-soft underline underline-offset-4">
          Give up my questions
        </button>
      )}
    </div>
  );
}

/* ── after play ───────────────────────────────────────────────────────── */

function formatClock(sec: number) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

type CwLiveState = { solved: number; total: number; score: number; solvedIds?: string[]; startedAt?: number; elapsedSec?: number; reveals?: number; done: boolean };

function useCwLive(playId: string, otherUid: string | null) {
  const { rtdb } = useFirebase();
  const [live, setLive] = useState<CwLiveState | null>(null);
  useEffect(() => {
    if (!rtdb || !otherUid) return;
    return onValue(
      ref(rtdb, `games/play_${playId}/typing/${otherUid}/cw`),
      (snap) => setLive((snap.val() as CwLiveState | null) ?? null),
      () => {}
    );
  }, [rtdb, playId, otherUid]);
  return live;
}

function useCwPublish(playId: string) {
  const { rtdb, userId } = useFirebase();
  return useCallback(
    (payload: CwLiveState) => {
      if (!rtdb || !userId) return;
      void set(ref(rtdb, `games/play_${playId}/typing/${userId}/cw`), payload).catch(() => {});
    },
    [rtdb, userId, playId]
  );
}

function CrosswordDuelView({
  view,
  me,
  otherUid,
  board,
  cwMe,
  cwTeam,
  cwReveals,
  elapsedSec,
  myBreakdown,
  botSolved,
  botScore,
  social,
  onSolveWord,
  onReveal,
  onFinish,
}: {
  view: PlayView;
  me: string;
  otherUid: string | null;
  board: Extract<Board, { kind: 'crossword' }>;
  cwMe: string[];
  cwTeam: string[];
  cwReveals: number;
  elapsedSec: number;
  myBreakdown: CrosswordScoreBreakdown;
  botSolved: number | null;
  botScore: number | null;
  social: boolean;
  onSolveWord: (entryId: string, w: string) => Promise<void>;
  onReveal: () => Promise<void>;
  onFinish: () => void;
}) {
  const { playCue, playSound } = useSound();
  const rivalLive = useCwLive(view.id, social ? otherUid : null);
  const publish = useCwPublish(view.id);
  const totalWords = board.entries.length;
  const myCount = view.style === 'coop' ? new Set([...cwMe, ...cwTeam]).size : cwMe.length;
  const myStartedAt = view.startedAt[me] ?? 0;
  const stableStartRef = useRef<number>(myStartedAt);

  // Publish only on meaningful state transitions (no 1Hz RTDB write storm!).
  useEffect(() => {
    if (myStartedAt && stableStartRef.current !== myStartedAt) {
      stableStartRef.current = myStartedAt;
    } else if (!stableStartRef.current) {
      stableStartRef.current = Date.now();
    }
    if (!social) return;
    publish({
      solved: myCount,
      total: totalWords,
      score: myBreakdown.wordPoints,
      solvedIds: view.style === 'coop' ? Array.from(new Set([...cwMe, ...cwTeam])) : cwMe,
      startedAt: stableStartRef.current,
      reveals: cwReveals,
      done: false,
    });
  }, [social, publish, myStartedAt, myCount, totalWords, myBreakdown.wordPoints, cwMe, cwTeam, view.style, cwReveals]);

  const prevOtherJoinRef = useRef<string | null>(otherUid);
  const prevRivalSolved = useRef<number | null>(null);
  const prevRivalDone = useRef(false);
  const [rivalToast, setRivalToast] = useState<string | null>(null);
  const rivalName = otherUid ? (view.names[otherUid] ?? 'Rival') : view.style === 'bot' ? 'Bot' : null;
  const rivalSolvedCount = view.style === 'bot' ? (botSolved ?? 0) : (rivalLive?.solved ?? 0);
  const rivalScoreNow = view.style === 'bot' ? (botScore ?? 0) : (rivalLive?.score ?? 0);
  const rivalDoneNow = view.style === 'pvp' && Boolean(rivalLive?.done);

  useEffect(() => {
    if (otherUid && !prevOtherJoinRef.current && social) {
      prevOtherJoinRef.current = otherUid;
      const msg = `${view.names[otherUid] ?? 'A player'} joined the puzzle!`;
      let hideTimer: number | undefined;
      const showTimer = window.setTimeout(() => {
        playSound('ready');
        setRivalToast(msg);
        hideTimer = window.setTimeout(() => setRivalToast(null), 3000);
      }, 0);
      return () => {
        window.clearTimeout(showTimer);
        if (hideTimer !== undefined) window.clearTimeout(hideTimer);
      };
    }
    prevOtherJoinRef.current = otherUid;
  }, [otherUid, social, view.names, playSound]);

  useEffect(() => {
    if (!rivalName || view.style === 'coop') return;
    if (view.style !== 'bot' && rivalLive === null) return;
    if (prevRivalSolved.current !== null && rivalSolvedCount > prevRivalSolved.current) {
      prevRivalSolved.current = rivalSolvedCount;
      const msg = `${rivalName} solved a word! (${rivalSolvedCount}/${totalWords})`;
      let hideTimer: number | undefined;
      const showTimer = window.setTimeout(() => {
        setRivalToast(msg);
        playCue({ kind: 'reveal', marks: ['present'], staggerMs: 0, flipMs: 140 });
        hideTimer = window.setTimeout(() => setRivalToast(null), 2600);
      }, 0);
      return () => {
        window.clearTimeout(showTimer);
        if (hideTimer !== undefined) window.clearTimeout(hideTimer);
      };
    }
    prevRivalSolved.current = rivalSolvedCount;
  }, [rivalSolvedCount, rivalLive, rivalName, totalWords, view.style, playCue]);

  useEffect(() => {
    if (!rivalName || view.style !== 'pvp') return;
    if (rivalDoneNow && !prevRivalDone.current) {
      prevRivalDone.current = true;
      const elapsedSec = rivalLive?.done
        ? (rivalLive.elapsedSec ?? 0)
        : rivalLive?.startedAt
          ? Math.max(0, Math.round((Date.now() - rivalLive.startedAt) / 1000))
          : (rivalLive?.elapsedSec ?? 0);
      const msg = `${rivalName} finished in ${formatClock(elapsedSec)} — beat ${rivalScoreNow.toLocaleString()}!`;
      let hideTimer: number | undefined;
      const showTimer = window.setTimeout(() => {
        setRivalToast(msg);
        playCue({ kind: 'clockWarn' });
        hideTimer = window.setTimeout(() => setRivalToast(null), 4000);
      }, 0);
      return () => {
        window.clearTimeout(showTimer);
        if (hideTimer !== undefined) window.clearTimeout(hideTimer);
      };
    }
  }, [rivalDoneNow, rivalLive, rivalName, rivalScoreNow, view.style, playCue]);

  const myPct = totalWords ? Math.min(100, Math.round((myCount / totalWords) * 100)) : 0;
  const rivalPct = totalWords ? Math.min(100, Math.round((rivalSolvedCount / totalWords) * 100)) : 0;
  const showDuel = view.style === 'pvp' || view.style === 'bot';

  const topSlot = (
    <div className="space-y-1">
      {view.status === 'open' && social && <InvitePanel view={view} me={me} />}
      <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-ink bg-card px-2.5 py-1.5 shadow-print-sm">
        <div className="flex min-w-0 items-center gap-2">
          <span className="numeral inline-flex shrink-0 items-center gap-1 rounded-full border-[1.5px] border-ink bg-sun px-2 py-0.5 text-xs font-black text-on-sun">
            <Clock className="h-3 w-3" strokeWidth={2.75} />
            {formatClock(elapsedSec)}
          </span>
          <span className="numeral inline-flex shrink-0 items-center gap-0.5 text-[0.72rem] font-extrabold text-cobalt">
            <Zap className="h-3 w-3 fill-current" />+{myBreakdown.speedBonus.toLocaleString()}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-right leading-none">
            <span className="numeral text-base font-black">{myBreakdown.total.toLocaleString()}</span>
            <span className="ml-0.5 text-[0.62rem] font-bold text-ink-soft">{view.style === 'coop' ? 'team' : 'pts'}</span>
          </span>
          <button
            type="button"
            onClick={onFinish}
            title="Finish & see answers"
            className="grid h-6 w-6 place-items-center rounded-full border border-ink/25 bg-paper text-ink-soft hover:border-tomato hover:text-tomato"
            aria-label="Finish puzzle"
          >
            <Flag className="h-3 w-3" />
          </button>
        </div>
      </div>

      {showDuel && rivalName && (
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-xl border-[1.5px] border-ink/25 bg-card/85 px-2.5 py-1 text-[0.68rem] font-extrabold">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="truncate text-pink">You</span>
              <span className="numeral">{myCount}/{totalWords}</span>
            </div>
            <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-ink/15">
              <div className="h-full rounded-full bg-pink transition-[width] duration-300" style={{ width: `${myPct}%` }} />
            </div>
          </div>
          <span className="numeral text-[0.65rem] font-black text-ink-soft">
            {myBreakdown.total > rivalScoreNow ? 'LEAD' : myBreakdown.total < rivalScoreNow ? 'BEHIND' : 'TIED'}
          </span>
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="numeral">{rivalSolvedCount}/{totalWords}</span>
              <span className="truncate text-cobalt">{rivalName}</span>
            </div>
            <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-ink/15">
              <div className="ml-auto h-full rounded-full bg-cobalt transition-[width] duration-300" style={{ width: `${rivalPct}%` }} />
            </div>
          </div>
        </div>
      )}

      {rivalToast && (
        <div className="animate-press-in rounded-full border-2 border-ink bg-cobalt px-3 py-0.5 text-center text-[0.72rem] font-extrabold text-on-cobalt shadow-print-sm">
          {rivalToast}
        </div>
      )}
    </div>
  );

  return (
    <div className="mt-1 flex min-h-0 flex-1 flex-col overflow-hidden">
      <CrosswordBoard
        key={view.id}
        playId={view.id}
        board={board}
        variant={view.crosswordVariant}
        solved={cwMe}
        teamSolved={cwTeam}
        reveals={cwReveals}
        disabled={false}
        fitViewport
        topSlot={topSlot}
        onSolveWord={onSolveWord}
        onReveal={onReveal}
      />
    </div>
  );
}

function Waiting({
  view,
  me,
  other,
  here,
  act,
  sendCrosswordChat,
  onLeave,
}: {
  view: PlayView;
  me: string;
  other: string | null;
  here?: boolean;
  act: ReturnType<typeof usePlay>['act'];
  sendCrosswordChat: ReturnType<typeof usePlay>['sendCrosswordChat'];
  onLeave: () => void;
}) {
  const rivalLive = useCwLive(view.id, view.game === 'crossword' ? other : null);
  const publish = useCwPublish(view.id);
  const myCw = view.game === 'crossword' ? (view.cwBreakdowns?.[me] ?? null) : null;

  const cwBoard = useMemo(
    () => (view.game === 'crossword' ? (makeBoard('crossword', view.seed) as Extract<Board, { kind: 'crossword' }>) : null),
    [view.game, view.seed]
  );

  useEffect(() => {
    if (view.game === 'crossword' && myCw) {
      publish({
        solved: myCw.solvedCount,
        total: myCw.totalWords,
        score: myCw.total,
        solvedIds: view.cwSolved?.[me] ?? [],
        elapsedSec: myCw.elapsedSec,
        done: true,
      });
    }
  }, [view.game, myCw, publish, view.cwSolved, me]);

  const score =
    view.game === 'asks'
      ? null
      : view.game === 'crossword'
        ? (myCw?.total ?? 0)
        : scoreOf(view.words[me] ?? []);
  const canSpectate =
    Boolean(other) &&
    view.game !== 'asks' &&
    Boolean(view.startedAt[other!]) &&
    !view.finishedAt[other!];

  return (
    <section className="mx-auto mt-8 w-full max-w-md space-y-5 pb-10 text-center">
      <p className="font-display text-3xl font-extrabold">Your round is in</p>
      {score !== null && (
        <div className="space-y-2">
          <p>
            <span className="numeral text-5xl font-black">{score.toLocaleString()}</span>
            <span className="ml-2 text-ink-soft">
              points{myCw ? ` · ${formatClock(myCw.elapsedSec)}` : `, ${(view.words[me] ?? []).length} words`}
            </span>
          </p>
          {myCw && (
            <div className="mx-auto max-w-xs">
              <CwBreakdownCard breakdown={myCw} label="Your breakdown" accent="pink" />
            </div>
          )}
        </div>
      )}
      {canSpectate && other && (
        <LiveSpectateCard
          playId={view.id}
          otherUid={other}
          otherName={view.names[other] ?? 'Rival'}
          mode={view.game as 'rack' | 'trail' | 'splice' | 'crossword'}
          total={cwBoard?.entries.length}
          myScore={score ?? undefined}
          recentWords={view.words[other]?.slice(-6)}
          crosswordBoard={cwBoard}
        />
      )}
      {!canSpectate && view.game === 'crossword' && other && rivalLive && (
        <div className="rounded-2xl border-2 border-ink bg-card p-3 shadow-print-sm">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span className="truncate text-cobalt">{view.names[other] ?? 'Rival'} live</span>
            <span className="numeral">{rivalLive.solved}/{rivalLive.total} words · {rivalLive.score.toLocaleString()} pts</span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full border border-ink/20 bg-paper-sunk">
            <div
              className="h-full rounded-full bg-cobalt transition-[width] duration-300"
              style={{ width: `${rivalLive.total ? Math.round((rivalLive.solved / rivalLive.total) * 100) : 0}%` }}
            />
          </div>
        </div>
      )}
      <p className="text-ink-soft">
        {other
          ? here
            ? `${view.names[other]} is playing now. You’ll see both scores here.`
            : `Waiting for ${view.names[other]} to play. You’ll see both scores here.`
          : 'Waiting for your friend to open the link.'}
      </p>
      {!other && <InvitePanel view={view} me={me} act={act} settled />}
      <button
        type="button"
        onClick={onLeave}
        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-sm font-bold text-ink-soft transition-colors hover:border-tomato hover:text-tomato"
      >
        <LogOut className="h-4 w-4" />
        Leave lobby
      </button>
    </section>
  );
}

function CwBreakdownCard({
  breakdown,
  label,
  accent,
  faster,
}: {
  breakdown: CrosswordScoreBreakdown;
  label: string;
  accent: 'pink' | 'cobalt' | 'kelly';
  faster?: boolean;
}) {
  const tone = accent === 'pink' ? 'bg-pink text-on-pink' : accent === 'cobalt' ? 'bg-cobalt text-on-cobalt' : 'bg-kelly text-on-kelly';
  return (
    <div className="overflow-hidden rounded-2xl border-2 border-ink bg-card text-left shadow-print-sm">
      <div className={cn('flex items-center justify-between gap-2 border-b-2 border-ink px-3 py-1.5 text-xs font-black', tone)}>
        <span className="truncate">{label}</span>
        <span className="numeral inline-flex shrink-0 items-center gap-1">
          <Clock className="h-3 w-3" /> {formatClock(breakdown.elapsedSec)}
        </span>
      </div>
      <dl className="divide-y divide-ink/10 px-3 py-1 text-xs font-bold">
        <div className="flex items-baseline justify-between py-1">
          <dt className="text-ink-soft">Words ({breakdown.solvedCount}/{breakdown.totalWords})</dt>
          <dd className="numeral">+{breakdown.wordPoints.toLocaleString()}</dd>
        </div>
        <div className="flex items-baseline justify-between py-1">
          <dt className="flex items-center gap-1 text-cobalt">
            <Zap className="h-3 w-3 fill-current" /> Speed bonus
            {faster && <span className="rounded bg-sun px-1 py-0.5 text-[0.58rem] font-black uppercase text-on-sun">Faster</span>}
          </dt>
          <dd className="numeral text-cobalt">+{breakdown.speedBonus.toLocaleString()}</dd>
        </div>
        {breakdown.clearBonus > 0 && (
          <div className="flex items-baseline justify-between py-1">
            <dt className="flex items-center gap-1 text-kelly">
              <Trophy className="h-3 w-3" /> {breakdown.revealPenalty === 0 ? 'Clean sweep' : 'Grid cleared'}
            </dt>
            <dd className="numeral text-kelly">+{breakdown.clearBonus.toLocaleString()}</dd>
          </div>
        )}
        {breakdown.revealPenalty > 0 && (
          <div className="flex items-baseline justify-between py-1">
            <dt className="text-tomato">Reveals ({Math.round(breakdown.revealPenalty / 200)})</dt>
            <dd className="numeral text-tomato">−{breakdown.revealPenalty.toLocaleString()}</dd>
          </div>
        )}
        <div className="flex items-baseline justify-between border-t-2 border-ink/20 py-1.5 text-sm font-black">
          <dt>Total</dt>
          <dd className="numeral">{breakdown.total.toLocaleString()}</dd>
        </div>
      </dl>
    </div>
  );
}

function Results({
  view,
  me,
  board,
  dict,
  act,
  sendCrosswordChat,
  spectator,
}: {
  view: PlayView;
  me: string;
  board: Board;
  dict: Set<string> | null;
  act: ReturnType<typeof usePlay>['act'];
  sendCrosswordChat: ReturnType<typeof usePlay>['sendCrosswordChat'];
  spectator?: boolean;
}) {
  const fx = useFx();
  const { playSound } = useSound();
  const def = WORD_GAME_BY_ID.get(view.game)!;
  const r = view.result;
  const other = view.players.find((p) => p !== me) ?? null;
  const left = spectator ? view.players[0] : me;
  const right = view.style === 'bot' ? BOT_ID : spectator ? view.players[1] : other;
  const nameOf = (p: string | null) => (p === BOT_ID ? 'Bot' : p ? (view.names[p] ?? 'Player') : '');
  const scoreFor = (p: string | null) => (p === BOT_ID ? (r?.bot?.score ?? 0) : p ? (r?.scores[p] ?? 0) : 0);
  const outcome = view.style === 'coop' || view.style === 'solo' || spectator ? null : r?.winner === 'draw' ? 'draw' : r?.winner === me ? 'win' : 'loss';
  const isAsks = view.game === 'asks';
  const isOpen = view.variant === 'open';

  const { claim } = useRewards();
  const [sessionPuzzleNum, setSessionPuzzleNum] = useState<number | null>(null);
  useEffect(() => {
    if (view.game !== 'crossword' || (view.style !== 'solo' && view.style !== 'bot') || spectator) return;
    try {
      const seenKey = `wm:cw-counted:${view.id}`;
      const countKey = 'wm:cw-session-count';
      const cur = Number(window.sessionStorage.getItem(countKey) ?? '0') || 0;
      if (!window.sessionStorage.getItem(seenKey)) {
        const next = cur + 1;
        window.sessionStorage.setItem(seenKey, '1');
        window.sessionStorage.setItem(countKey, String(next));
        setSessionPuzzleNum(next);
      } else {
        setSessionPuzzleNum(Math.max(1, cur));
      }
    } catch {
      /* storage blocked */
    }
  }, [view.game, view.style, view.id, spectator]);
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current || !r || spectator) return;
    fired.current = true;
    const pay = () => void claim({ source: 'play', id: view.id });
    if (outcome)
      void fx
        .fire({
          kind: 'game', recapKey: JSON.stringify([me, view.id]),
          outcome,
          mode: view.style === 'bot' ? 'solo' : 'pvp',
          title: outcome === 'win' ? 'You win' : outcome === 'loss' ? `${nameOf(right)} wins` : 'Draw',
          detail: `${scoreFor(left).toLocaleString()} to ${scoreFor(right).toLocaleString()}`,
        })
        .then(pay);
    else {
      if (view.style === 'coop') playSound('win');
      pay();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r]);

  const words = (p: string | null) => (p === BOT_ID ? (r?.bot?.words ?? []) : p ? (view.words[p] ?? []) : []);
  const mine = words(left);
  const theirs = words(right);
  const missed = useMemo(() => {
    if (isAsks) return [];
    const got = new Set([...mine, ...theirs]);
    if (board.kind === 'crossword') {
      return board.entries.map((e) => e.word).filter((w) => !got.has(w));
    }
    if (!dict) return [];
    return solve(board, dict)
      .filter((w) => !got.has(w) && isCommon(w))
      .slice(0, 18);
  }, [isAsks, dict, board, mine, theirs]);

  const [rematchWord, setRematchWord] = useState('');
  const [inspectWord, setInspectWord] = useState<string | null>(null);
  const [previewMissed, setPreviewMissed] = useState<string | null>(null);
  const activePreviewWord =
    board.kind === 'trail' && missed.length > 0
      ? previewMissed && missed.includes(previewMissed)
        ? previewMissed
        : missed[0]
      : null;
  const allInspectWords = useMemo(() => {
    const raw = isAsks
      ? isOpen
        ? []
        : [view.secret, other ? view.theirSecret?.[other] : null].filter((w): w is string => Boolean(w && /^[a-z-]{2,}$/i.test(w)))
      : view.game === 'crossword' && board.kind === 'crossword'
        ? board.entries.map((e) => e.word)
        : [...mine, ...theirs, ...missed];
    return Array.from(new Set(raw.map((w) => w.toLowerCase())));
  }, [isAsks, isOpen, view.secret, view.theirSecret, other, view.game, board, mine, theirs, missed]);
  const needWord = isAsks && view.style === 'pvp';
  const wordOk = isOpen ? rematchWord.trim().length >= 2 : rematchWord.length === 5;


  return (
    <section className="mx-auto mt-2 w-full max-w-lg space-y-5 pt-4 pb-10">
      <div className="py-1 text-center">
        {outcome && (
          <ResultStamp
            outcome={outcome}
            label={outcome === 'win' ? 'You win!' : outcome === 'loss' ? 'You lose' : 'Draw'}
          />
        )}
        {view.style === 'coop' && <p className="kicker">Team score</p>}
        {view.style === 'solo' && <p className="kicker">Final score</p>}
        {sessionPuzzleNum !== null && (
          <p className="mt-1 text-xs font-bold text-ink-soft">Puzzle #{sessionPuzzleNum} this session</p>
        )}
      </div>

      {/* Score line */}
      <div className={cn('grid items-end gap-2 text-center sm:gap-3', right && view.style !== 'coop' ? 'grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]' : 'grid-cols-1')}>
        <div className="min-w-0 animate-press-in">
          <p className={cn('truncate font-display font-bold', (view.style === 'coop' ? 'You two' : nameOf(left)).length > 13 ? 'text-sm sm:text-base' : 'text-base sm:text-lg')}>
            {view.style === 'coop' ? 'You two' : nameOf(left)}
          </p>
          <p className="numeral text-[clamp(2.1rem,9.5vw,3rem)] font-black leading-tight">{scoreFor(left).toLocaleString()}</p>
          <p className="text-sm text-ink-soft">{isAsks ? askLine(view, left) : `${mine.length} ${mine.length === 1 ? 'word' : 'words'}`}</p>
        </div>
        {right && view.style !== 'coop' && (
          <>
            <span className="pb-6 font-display text-lg font-black text-ink-soft sm:text-xl">vs</span>
            <div className="min-w-0 animate-press-in" style={{ '--d': '120ms' } as CSSProperties}>
              <p className={cn('truncate font-display font-bold', nameOf(right).length > 13 ? 'text-sm sm:text-base' : 'text-base sm:text-lg')}>
                {right === BOT_ID ? 'Bot' : <PlayerName uid={right} name={nameOf(right)} />}
              </p>
              <p className="numeral text-[clamp(2.1rem,9.5vw,3rem)] font-black leading-tight">{scoreFor(right).toLocaleString()}</p>
              <p className="text-sm text-ink-soft">{isAsks ? askLine(view, right) : `${theirs.length} ${theirs.length === 1 ? 'word' : 'words'}`}</p>
            </div>
          </>
        )}
      </div>

      {!spectator && (
        <div className="space-y-2">
          {!view.rematchId && needWord && isOpen && (
            <input
              value={rematchWord}
              onChange={(e) => setRematchWord(e.target.value.slice(0, 40))}
              placeholder="Something for them to find next time"
              aria-label="Something for your opponent to find"
              className="h-12 w-full rounded-md border-2 border-ink bg-card px-3 text-lg font-semibold"
            />
          )}
          {!view.rematchId && needWord && !isOpen && (
            <input
              value={rematchWord}
              onChange={(e) =>
                setRematchWord(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z]/g, '')
                    .slice(0, 5),
                )
              }
              placeholder="Word for them next time"
              aria-label="Five-letter word for your opponent"
              className="h-12 w-full rounded-md border-2 border-ink bg-card px-3 font-display text-lg font-bold uppercase tracking-widest"
            />
          )}
          <ResultActions
            id={view.id}
            rematchId={view.rematchId}
            label={view.style === 'pvp' || view.style === 'coop' ? 'Rematch' : view.game === 'crossword' ? 'Next puzzle' : 'Play again'}
            tone="bg-pink text-on-pink"
            word={needWord ? rematchWord : undefined}
            disabled={needWord && !wordOk}
          />
        </div>
      )}

      {isAsks && (
        <div className="sheet-flat p-4 text-center">
          {isOpen && view.theirSecret ? (
            <p>
              You were finding <b>{view.secret}</b>. {nameOf(other)} was finding <b>{other ? view.theirSecret[other] : ''}</b>.
            </p>
          ) : view.style === 'pvp' && view.theirSecret ? (
            <p className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
              Your word was{' '}
              {view.secret ? (
                <button
                  type="button"
                  onClick={() => setInspectWord(view.secret!)}
                  className="inline-flex items-center gap-1 rounded border border-ink/25 bg-paper px-1.5 font-display font-black uppercase underline decoration-cobalt decoration-2 underline-offset-2 hover:bg-sun/30"
                >
                  {view.secret} <BookOpen className="h-3 w-3" />
                </button>
              ) : '—'}. {nameOf(other)}’s was{' '}
              {other && view.theirSecret[other] ? (
                <button
                  type="button"
                  onClick={() => setInspectWord(view.theirSecret![other]!)}
                  className="inline-flex items-center gap-1 rounded border border-ink/25 bg-paper px-1.5 font-display font-black uppercase underline decoration-cobalt decoration-2 underline-offset-2 hover:bg-sun/30"
                >
                  {view.theirSecret[other]} <BookOpen className="h-3 w-3" />
                </button>
              ) : '—'}.
            </p>
          ) : (
            <p className="flex flex-wrap items-center justify-center gap-x-1.5">
              The word was{' '}
              {view.secret ? (
                <button
                  type="button"
                  onClick={() => setInspectWord(view.secret!)}
                  className="inline-flex items-center gap-1 rounded border-2 border-ink bg-sun/35 px-2 py-0.5 font-display text-xl font-black uppercase hover:bg-sun/60"
                >
                  {view.secret} <BookOpen className="h-4 w-4" />
                </button>
              ) : (
                <b className="text-xl uppercase">—</b>
              )}
            </p>
          )}
        </div>
      )}

      {other && !spectator && (view.style === 'pvp' || view.style === 'coop') && (
        <PairRecord other={other} otherName={view.names[other]} mode={view.game} kind={view.style} />
      )}

      {!isAsks && view.game === 'crossword' && board.kind === 'crossword' && (
        <div className="space-y-4">
          {(() => {
            const leftBd = view.cwBreakdowns?.[left] ?? crosswordScoreBreakdown(board, view.cwSolved?.[left] ?? [], view.cwReveals?.[left] ?? 0, 0);
            const rightBd = right
              ? (view.cwBreakdowns?.[right] ??
                (right === BOT_ID ? null : crosswordScoreBreakdown(board, view.cwSolved?.[right] ?? [], view.cwReveals?.[right] ?? 0, 0)))
              : null;
            const leftFaster = Boolean(rightBd && view.style !== 'coop' && leftBd.elapsedSec < rightBd.elapsedSec);
            const rightFaster = Boolean(rightBd && view.style !== 'coop' && rightBd.elapsedSec < leftBd.elapsedSec);
            return (
              <div className={cn('grid gap-3', rightBd && view.style !== 'coop' ? 'sm:grid-cols-2' : 'grid-cols-1')}>
                <CwBreakdownCard breakdown={leftBd} label={view.style === 'coop' ? 'Team score' : nameOf(left)} accent={view.style === 'coop' ? 'kelly' : 'pink'} faster={leftFaster} />
                {rightBd && view.style !== 'coop' && (
                  <CwBreakdownCard breakdown={rightBd} label={nameOf(right)} accent="cobalt" faster={rightFaster} />
                )}
              </div>
            );
          })()}

          <div className="rounded-2xl border-2 border-ink/20 bg-card p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="font-display text-sm font-black">Puzzle words</p>
              <span className="inline-flex items-center gap-1 text-[0.65rem] font-bold text-ink-soft">
                <BookOpen className="h-3 w-3" /> Tap for definition &amp; etymology
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {board.entries.map((e) => {
                const iGot = mine.includes(e.word);
                const theyGot = theirs.includes(e.word);
                const solvedAny = iGot || theyGot;
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setInspectWord(e.word)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg border-[1.5px] px-2 py-1 text-xs font-extrabold uppercase transition-transform hover:-translate-y-px',
                      solvedAny ? 'border-ink bg-kelly/20 text-ink hover:bg-kelly/30' : 'border-dashed border-ink/35 bg-paper text-ink-soft hover:border-ink hover:text-ink'
                    )}
                  >
                    {solvedAny && <Check className="h-3 w-3 text-kelly" strokeWidth={3} />}
                    {e.word}
                    <BookOpen className="h-2.5 w-2.5 opacity-55" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {!isAsks && view.game !== 'crossword' && (
        <div className="space-y-4">
          <WordColumns
            left={{ name: view.style === 'coop' ? 'You' : nameOf(left), words: mine }}
            right={right ? { name: nameOf(right), words: theirs } : null}
            solo={view.style === 'solo'}
            pointsFor={(w) => wordPoints(w.length)}
            onInspect={setInspectWord}
          />
          {missed.length > 0 && (
            <div className="space-y-3 rounded-2xl border-2 border-ink bg-card/95 p-4 shadow-print-sm backdrop-blur-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-lg font-black">Nobody found</p>
                {board.kind === 'trail' && activePreviewWord && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-ink/25 bg-paper px-2 py-0.5 text-[0.65rem] font-extrabold text-ink-soft">
                    <Route className="h-3 w-3 text-kelly" /> Tap any word to see its path
                  </span>
                )}
              </div>

              {board.kind === 'trail' && activePreviewWord && (
                <div className="flex flex-col items-center gap-2.5 rounded-xl border-2 border-ink/20 bg-paper p-3">
                  <div className="flex w-full items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const i = missed.indexOf(activePreviewWord);
                        setPreviewMissed(missed[(i - 1 + missed.length) % missed.length]);
                      }}
                      aria-label="Previous missed word"
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-[1.5px] border-ink bg-card text-ink hover:bg-sun hover:text-on-sun"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <div className="flex min-w-0 flex-1 flex-col items-center">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display text-lg font-black uppercase tracking-wide text-ink">
                          {activePreviewWord}
                        </span>
                        <span className="numeral rounded-full border border-ink/30 bg-sun/40 px-1.5 py-0.5 text-[0.65rem] font-black text-ink">
                          +{wordPoints(activePreviewWord.length)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setInspectWord(activePreviewWord)}
                        className="mt-0.5 inline-flex items-center gap-1 text-[0.65rem] font-extrabold text-cobalt underline underline-offset-2"
                      >
                        <BookOpen className="h-2.5 w-2.5" /> Meaning &amp; etymology
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const i = missed.indexOf(activePreviewWord);
                        setPreviewMissed(missed[(i + 1) % missed.length]);
                      }}
                      aria-label="Next missed word"
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-[1.5px] border-ink bg-card text-ink hover:bg-sun hover:text-on-sun"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                  <TrailPathPreview grid={board.grid} word={activePreviewWord} />
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {missed.map((w) => {
                  const isActive = board.kind === 'trail' && activePreviewWord === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => {
                        if (board.kind === 'trail') setPreviewMissed(w);
                        else setInspectWord(w);
                      }}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-lg border-[1.5px] px-2 py-0.5 text-[0.8rem] font-extrabold uppercase transition-colors',
                        isActive
                          ? 'border-ink bg-sun text-on-sun shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                          : 'border-dashed border-ink/40 bg-paper text-ink-soft hover:border-ink hover:bg-sun/25 hover:text-ink'
                      )}
                    >
                      {board.kind === 'trail' && isActive && <Route className="h-3 w-3" />}
                      {w}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      <WordInspectorModal
        word={inspectWord}
        words={allInspectWords}
        trailGrid={board.kind === 'trail' ? board.grid : undefined}
        onSelectWord={setInspectWord}
        onClose={() => setInspectWord(null)}
      />


      <p className="text-center text-xs text-ink-soft">{def.name}</p>
    </section>
  );
}

function askLine(view: PlayView, p: string | null) {
  if (view.variant === 'open') {
    const log = view.qa[p ?? ''] ?? [];
    return openSolved(log) ? `found it in ${log.length}` : 'didn’t find it';
  }
  if (p === BOT_ID) {
    const log = view.result?.bot?.log ?? [];
    return log.some((l) => l.ask.kind === 'guess' && l.yes) ? `found it in ${log.length}` : 'didn’t find it';
  }
  const log = view.log[view.style === 'coop' ? 'team' : (p ?? '')] ?? [];
  return log.some((l) => l.ask.kind === 'guess' && l.yes) ? `found it in ${log.length}` : 'didn’t find it';
}

function WordColumns({
  left,
  right,
  solo = false,
  pointsFor = (w) => wordPoints(w.length),
  onInspect,
}: {
  left: { name: string; words: string[] };
  right: { name: string; words: string[] } | null;
  solo?: boolean;
  pointsFor?: (w: string) => number;
  onInspect?: (w: string) => void;
}) {
  const both = new Set(left.words.filter((w) => right?.words.includes(w)));
  const sortWords = (list: string[]) => [...list].sort((a, b) => b.length - a.length || a.localeCompare(b));
  const tierCls = (pts: number) =>
    pts >= 1200
      ? 'border-ink/40 bg-pink/15 text-pink'
      : pts >= 800
        ? 'border-ink/35 bg-sun/40 text-ink'
        : pts >= 400
          ? 'border-ink/25 bg-kelly/20 text-ink'
          : 'border-ink/15 bg-paper-sunk text-ink-soft';

  // Solo / single-column ledger: crisp framed card + balanced 2-col tile grid so words align cleanly.
  if (!right) {
    const sorted = sortWords(left.words);
    return (
      <div className="space-y-3 rounded-2xl border-2 border-ink bg-card/95 p-4 shadow-print-sm backdrop-blur-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-ink/20 pb-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <h3 className="truncate font-display text-lg font-black leading-none">
              {solo ? 'Words found' : left.name}
            </h3>
            <span className="numeral inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-ink/25 bg-paper px-1.5 text-[0.68rem] font-black text-ink">
              {sorted.length}
            </span>
          </div>
          {onInspect && sorted.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-ink/20 bg-paper px-2.5 py-0.5 text-[0.66rem] font-extrabold text-ink-soft">
              <BookOpen className="h-3 w-3 text-cobalt" />
              Tap any word
            </span>
          )}
        </div>
        {sorted.length === 0 ? (
          <p className="py-3 text-center text-sm font-semibold text-ink-soft">No words found this round.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-2">
            {sorted.map((w) => {
              const pts = pointsFor(w);
              const content = (
                <>
                  <span className="truncate font-display text-[0.9rem] font-black uppercase tracking-wide text-ink">
                    {w}
                  </span>
                  <span
                    className={cn(
                      'numeral shrink-0 rounded-full border px-1.5 py-0.5 text-[0.66rem] font-black leading-none',
                      tierCls(pts)
                    )}
                  >
                    +{pts}
                  </span>
                </>
              );
              return (
                <li key={w} className="min-w-0">
                  {onInspect ? (
                    <button
                      type="button"
                      onClick={() => onInspect(w)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border-[1.5px] border-ink/20 bg-paper px-3 py-2 text-left transition-all hover:-translate-y-px hover:border-ink hover:bg-sun/20 hover:shadow-[1.5px_1.5px_0_var(--shadow-ink)]"
                    >
                      {content}
                    </button>
                  ) : (
                    <div className="flex w-full items-center justify-between gap-2 rounded-xl border-[1.5px] border-ink/15 bg-paper px-3 py-2">
                      {content}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  }

  // Two-player / Bot split inside one crisp editorial card.
  const col = (c: { name: string; words: string[] }, accent: 'pink' | 'cobalt') => {
    const sorted = sortWords(c.words);
    return (
      <div className="min-w-0 space-y-2">
        <div className="flex items-center justify-between gap-1.5 border-b-2 border-ink/80 pb-1.5">
          <p className={cn('truncate font-display text-sm font-black', accent === 'pink' ? 'text-pink' : 'text-cobalt')}>
            {c.name}
          </p>
          <span className="numeral shrink-0 rounded-full border border-ink/20 bg-paper px-1.5 py-0.5 text-[0.64rem] font-black text-ink">
            {sorted.length}
          </span>
        </div>
        {sorted.length === 0 ? (
          <p className="py-2 text-xs font-semibold text-ink-soft">None</p>
        ) : (
          <ul className="space-y-1.5">
            {sorted.map((w) => {
              const dup = both.has(w);
              const pts = pointsFor(w);
              const inner = (
                <>
                  <span
                    className={cn(
                      'truncate font-display text-[0.82rem] font-black uppercase tracking-wide',
                      dup ? 'text-ink-soft line-through decoration-ink/35' : 'text-ink'
                    )}
                  >
                    {w}
                  </span>
                  <span
                    className={cn(
                      'numeral shrink-0 rounded-full border px-1.5 py-0.5 text-[0.62rem] font-black leading-none',
                      dup ? 'border-ink/10 bg-paper-sunk text-ink-soft opacity-60' : tierCls(pts)
                    )}
                  >
                    {pts}
                  </span>
                </>
              );
              return (
                <li key={w} className="min-w-0">
                  {onInspect ? (
                    <button
                      type="button"
                      onClick={() => onInspect(w)}
                      className="flex w-full items-center justify-between gap-1.5 rounded-lg border-[1.5px] border-ink/15 bg-paper px-2.5 py-1.5 text-left transition-colors hover:border-ink hover:bg-sun/20"
                    >
                      {inner}
                    </button>
                  ) : (
                    <div className="flex w-full items-center justify-between gap-1.5 rounded-lg border-[1.5px] border-ink/15 bg-paper px-2.5 py-1.5">
                      {inner}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3 rounded-2xl border-2 border-ink bg-card/95 p-4 shadow-print-sm backdrop-blur-sm">
      {onInspect && (left.words.length > 0 || right.words.length > 0) && (
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-black leading-none">Words found</h3>
          <span className="inline-flex items-center gap-1 rounded-full border border-ink/20 bg-paper px-2.5 py-0.5 text-[0.65rem] font-extrabold text-ink-soft">
            <BookOpen className="h-3 w-3 text-cobalt" />
            Tap any word
          </span>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3.5">
        {col(left, 'pink')}
        {col(right, 'cobalt')}
      </div>
    </div>
  );
}
