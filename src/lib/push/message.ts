import type { NotificationType } from '@/lib/social/constants';
import { playGameName } from '@/lib/play/modes';

export type PushMessage = { title: string; body: string; url: string; tag: string };

const str = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);

/** Who caused a notification, as a uid. */
export const pushActor = (payload: Record<string, unknown>) => str(payload.by) ?? str(payload.from);

/** The phone version of a notification, or null for the ones not worth a buzz. */
export const pushMessage = (
  type: NotificationType,
  payload: Record<string, unknown>,
  actorName: string
): PushMessage | null => {
  const tag = `${type}:${str(payload.playId) ?? str(payload.lobbyId) ?? pushActor(payload) ?? ''}`;

  switch (type) {
    case 'game-invite': {
      const name = str(payload.fromDisplayName) ?? actorName;
      const game = str(payload.game);
      const playId = str(payload.playId);
      const lobbyId = str(payload.lobbyId);
      const passcode = str(payload.passcode);
      const coop = payload.style === 'coop' || payload.multiplayerMode === 'co-op';
      const body = game
        ? coop
          ? `${name} wants a partner for ${playGameName(game)}.`
          : `${name} challenges you to ${playGameName(game)}.`
        : `${name} saved you a seat.`;
      const url = playId
        ? `/play/${encodeURIComponent(playId)}`
        : lobbyId
          ? `/lobby/${encodeURIComponent(lobbyId)}${passcode ? `?passcode=${encodeURIComponent(passcode)}` : ''}`
          : '/';
      return { title: 'Your move?', body, url, tag };
    }
    case 'friend-request':
      return { title: 'Knock knock', body: `${actorName} wants to be friends.`, url: '/', tag };
    case 'friend-accept':
      return { title: 'It’s mutual', body: `${actorName} is now your friend.`, url: '/', tag };
    case 'turn-ready': {
      const name = str(payload.fromDisplayName) ?? actorName;
      const playId = str(payload.playId);
      const gameId = str(payload.gameId);
      const game = str(payload.game);
      const summary = str(payload.summary);
      const url = playId
        ? `/play/${encodeURIComponent(playId)}`
        : gameId
          ? `/game/${encodeURIComponent(gameId)}`
          : '/';
      return {
        title: game ? `Your turn · ${playGameName(game)}` : 'Your turn!',
        body: summary ?? `${name} made a move — jump back in.`,
        url,
        tag: `turn-ready:${playId ?? gameId ?? pushActor(payload) ?? ''}`,
      };
    }
    case 'match-update': {
      const name = str(payload.fromDisplayName) ?? actorName;
      const playId = str(payload.playId);
      const lobbyId = str(payload.lobbyId);
      const gameId = str(payload.gameId);
      const title = str(payload.title) ?? 'Match update';
      const summary = str(payload.summary) ?? `${name} joined your table.`;
      const url = playId
        ? `/play/${encodeURIComponent(playId)}`
        : gameId
          ? `/game/${encodeURIComponent(gameId)}`
          : lobbyId
            ? `/lobby/${encodeURIComponent(lobbyId)}`
            : '/';
      return {
        title,
        body: summary,
        url,
        tag: `match-update:${playId ?? gameId ?? lobbyId ?? pushActor(payload) ?? ''}`,
      };
    }
    case 'pack-gift': {
      const name = str(payload.fromDisplayName) ?? actorName;
      const packName = str(payload.packName) ?? 'a style';
      const packId = str(payload.packId) ?? '';
      return {
        title: 'You got a gift!',
        body: `${name} sent you the ${packName} pack — open your chat to unwrap it.`,
        url: '/chat',
        tag: `pack-gift:${packId}`,
      };
    }
    default:
      // chat-entry fires every time someone opens a chat: too chatty for a lock screen.
      return null;
  }
};
