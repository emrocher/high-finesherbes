/**
 * Construit la vue envoyée à UN destinataire : un joueur (viewerId) ou
 * l'écran plateau (viewerId = null). Les secrets ne sortent jamais d'ici
 * pour quelqu'un qui n'y a pas droit.
 */
import { getAlbum } from '../albums.js';
import { SATIVA_CARDS } from '../../data/sativa.js';
import { bagLeft } from './bags.js';
import { INDICA_TOTAL } from './minigames.js';
import type { MinigameView, PublicPlayer, RoomView } from '../shared/types.js';
import type { Room } from './model.js';

export function viewFor(room: Room, viewerId: string | null): RoomView {
  const players: PublicPlayer[] = room.players.map((p) => ({
    id: p.id,
    profile: p.profile,
    avatarV: p.avatarV,
    position: p.position,
    lane: p.lane,
    jokers: p.jokers,
    jailed: p.jailed,
    jailTurns: p.jailTurns,
    silenced: p.silenced,
    mirror: p.mirror,
    slowNext: p.slowNext,
    turboNext: p.turboNext,
    connected: p.connected,
    isHost: p.id === room.hostId,
    stats: p.stats,
    move: p.move,
  }));

  let minigame: MinigameView | null = null;
  const mg = room.minigame;
  if (mg) {
    const canSeeSecret = viewerId !== null && mg.secretFor.includes(viewerId);
    minigame = {
      id: mg.id,
      type: mg.type,
      purpose: mg.purpose,
      title: mg.title,
      emoji: mg.emoji,
      rules: mg.rules,
      activeId: mg.activeId,
      phase: mg.phase,
      endsAt: mg.endsAt,
      data: mg.data,
      secret: canSeeSecret ? mg.secret : null,
      mySubmission: viewerId ? mg.submissions[viewerId] ?? null : null,
      submitted: Object.keys(mg.submissions),
      expected: mg.expected,
      result: mg.result,
    };
  }

  return {
    code: room.code,
    phase: room.phase,
    hostId: room.hostId,
    players,
    settings: room.settings,
    board: room.board,
    alt: room.alt,
    layout: room.layout,
    decks: {
      sativa: { left: bagLeft(room, 'sativa', SATIVA_CARDS.length), total: SATIVA_CARDS.length },
      indica: { left: bagLeft(room, 'minigames', INDICA_TOTAL), total: INDICA_TOTAL },
    },
    currentPlayerId: room.currentPlayerId,
    turnStep: room.turnStep,
    turnNonce: room.turnNonce,
    lastRoll: room.lastRoll,
    pending: room.pending,
    minigame,
    log: room.log.slice(-15),
    winnerId: room.winnerId,
    ranking: room.ranking,
    awards: room.awards,
    serverNow: Date.now(),
    me: viewerId,
    album: albumView(room.albumId),
  };
}

function albumView(id: string | null) {
  const a = id ? getAlbum(id) : null;
  if (!a) return null;
  return { id: a.id, name: a.name, count: a.photos.length, last: a.photos[a.photos.length - 1] ?? null };
}
