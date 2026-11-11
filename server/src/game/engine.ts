/**
 * Moteur de jeu : lobby, tours, dé, déplacements, cartes en attente,
 * départs / reconnexions / transfert d'hôte.
 *
 * Règle d'or : les fonctions publiques mutent la room puis l'appelant
 * (socket.ts ou un timer) diffuse l'état. Aucune I/O ici.
 */
import { addPhoto, createAlbum, getAlbum, touchAlbum } from '../albums.js';
import { randomUUID } from 'node:crypto';
import {
  ACCESSORIES, BOARD_SIZE, CODE_LENGTH, DICE_ANIM_MS, JUMP_ANIM_MS, MAX_JOKERS, MAX_PLAYERS,
  MIN_PLAYERS, PAWN_COLORS, PAWN_SHAPES, SIGNATURE_SOUNDS, START_JOKERS, STEP_ANIM_MS, TOLERANCES,
} from '../shared/constants.js';
import { inBranch } from '../shared/layout.js';
import type { Award, Lane, PendingAction, Profile, Tile } from '../shared/types.js';
import { generateBoard } from '../../data/board.js';
import { GAGES, PRISON_DEFIS } from '../../data/gages.js';
import { drawFrom } from './bags.js';
import { applyTile } from './effects.js';
import { clearAllTimers, clearTimer, hooks, schedule } from './hooks.js';
import { cancelMinigame, onMinigamePlayerGone, startMinigame } from './minigames.js';
import { emptyStats, type Player, type Room } from './model.js';
import { pick, randInt, uid } from './util.js';
import { store } from '../store.js';

export const FINISH = BOARD_SIZE - 1;
const AFK_MS = 30_000;
const HOST_GRACE_MS = 20_000;

export class GameError extends Error {}

// ───────────────────────── Helpers ─────────────────────────

export const getPlayer = (room: Room, id: string | null | undefined): Player | undefined =>
  id ? room.players.find((p) => p.id === id) : undefined;

export const connectedPlayers = (room: Room): Player[] => room.players.filter((p) => p.connected);

export const nextSeq = (room: Room): number => ++room.seq;

export function addLog(room: Room, text: string): void {
  room.log.push({ id: nextSeq(room), at: Date.now(), text });
  if (room.log.length > 40) room.log.splice(0, room.log.length - 40);
}

export const name = (p: Player | undefined): string => p?.profile.name ?? '???';

/**
 * Miroir 🪞 : si la cible a un miroir actif, l'effet est renvoyé à un autre
 * joueur connecté au hasard. Renvoie la cible finale + un badge explicatif.
 */
export function redirect(room: Room, target: Player): { target: Player; badge?: string } {
  if (!target.mirror) return { target };
  const others = connectedPlayers(room).filter((p) => p.id !== target.id);
  if (others.length === 0) return { target };
  target.mirror = false;
  const to = pick(others);
  addLog(room, `🪞 Le miroir de ${name(target)} renvoie l’effet sur ${name(to)} !`);
  return { target: to, badge: `🪞 Miroir de ${name(target)} → renvoyé à ${name(to)}` };
}

// ───────────────────────── Validation ─────────────────────────

const IMAGE_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
export const MAX_IMAGE_BYTES = 400_000;

export function sanitizeImage(dataUrl: unknown): string | null {
  if (typeof dataUrl !== 'string') return null;
  if (dataUrl.length > MAX_IMAGE_BYTES || !IMAGE_RE.test(dataUrl)) return null;
  return dataUrl;
}

export function sanitizeProfile(p: Partial<Profile> | undefined): Profile {
  const inList = <T extends string>(v: unknown, list: readonly { id: T }[], def: T): T =>
    list.some((x) => x.id === v) ? (v as T) : def;
  const name = String(p?.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 16);
  if (!name) throw new GameError('Choisis un pseudo');
  const color = /^#[0-9a-f]{6}$/i.test(String(p?.color)) ? String(p!.color) : PAWN_COLORS[0];
  return {
    name,
    shape: inList(p?.shape, PAWN_SHAPES, 'feuille'),
    color,
    accessory: inList(p?.accessory, ACCESSORIES, 'aucun'),
    catchphrase: String(p?.catchphrase ?? '').trim().slice(0, 80),
    sound: inList(p?.sound, SIGNATURE_SOUNDS, 'bulles'),
    tolerance: inList(p?.tolerance, TOLERANCES, 'normal'),
  };
}

// ───────────────────────── Lobby ─────────────────────────

function generateCode(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sans I ni O (lisibilité)
  for (let tries = 0; tries < 1000; tries++) {
    let code = '';
    for (let i = 0; i < CODE_LENGTH; i++) code += letters[randInt(0, letters.length - 1)];
    if (!store.has(code)) return code;
  }
  throw new GameError('Impossible de générer un code');
}

function newPlayer(profile: Profile, avatar: string | null): Player {
  return {
    id: uid(8),
    token: randomUUID(),
    profile,
    avatar,
    avatarV: avatar ? 1 : 0,
    position: 0,
    lane: null,
    jokers: START_JOKERS,
    jailed: false,
    jailTurns: 0,
    silenced: false,
    mirror: false,
    slowNext: false,
    turboNext: false,
    connected: true,
    disconnectedAt: null,
    stats: emptyStats(),
    move: null,
  };
}

export function createRoom(profile: Profile, avatar: string | null): { room: Room; player: Player } {
  const player = newPlayer(profile, avatar);
  const room: Room = {
    code: generateCode(),
    phase: 'lobby',
    hostId: player.id,
    players: [player],
    settings: { prize: '', soberMode: false, intensity: 'normal' },
    ...generateBoard('normal'),
    bags: {}, // pioches mélangées au hasard pour cette table
    chain: 0,
    indicaDrawn: 0,
    albumId: createAlbum().id,
    gameNumber: 0,
    turnIndex: -1,
    currentPlayerId: null,
    turnStep: 'idle',
    turnNonce: 0,
    extraTurn: false,
    lastRoll: null,
    pending: null,
    minigame: null,
    log: [],
    winnerId: null,
    ranking: [],
    awards: [],
    seq: 0,
    createdAt: Date.now(),
    lastActivity: Date.now(),
  };
  store.set(room);
  addLog(room, `${name(player)} a créé la partie`);
  return { room, player };
}

export function addPlayer(room: Room, profile: Profile, avatar: string | null): Player {
  if (room.phase !== 'lobby') throw new GameError('La partie a déjà commencé');
  if (room.players.length >= MAX_PLAYERS) throw new GameError(`Partie pleine (${MAX_PLAYERS} max)`);
  const player = newPlayer(profile, avatar);
  room.players.push(player);
  if (!getPlayer(room, room.hostId)?.connected) transferHost(room);
  addLog(room, `${name(player)} a rejoint la partie`);
  return player;
}

export function transferHost(room: Room, excludeId?: string): void {
  const next = room.players.find((p) => p.connected && p.id !== excludeId)
    ?? room.players.find((p) => p.id !== excludeId);
  if (!next || next.id === room.hostId) return;
  room.hostId = next.id;
  addLog(room, `👑 ${name(next)} devient l’hôte`);
  hooks.toast(room, `${name(next)} est maintenant l’hôte`, '👑');
}

// ───────────────────────── Partie ─────────────────────────

export function startGame(room: Room): void {
  if (room.players.length < MIN_PLAYERS) throw new GameError(`Il faut au moins ${MIN_PLAYERS} joueurs`);
  clearAllTimers(room);
  for (const p of room.players) {
    Object.assign(p, {
      position: 0, lane: null, jokers: START_JOKERS, jailed: false, jailTurns: 0, silenced: false,
      mirror: false, slowNext: false, turboNext: false, stats: emptyStats(), move: null,
    });
  }
  // Nouveau plateau à chaque partie (forme différente de la précédente, cases selon l'intensité).
  // Les pioches (room.bags) ne sont PAS remélangées : en revanche, les cartes déjà faites
  // restent sur le côté jusqu'à ce que tout le tas y soit passé.
  Object.assign(room, generateBoard(room.settings.intensity, room.layout.shape), { indicaDrawn: 0 });
  Object.assign(room, {
    phase: 'playing', turnIndex: -1, currentPlayerId: null, turnStep: 'idle', extraTurn: false,
    lastRoll: null, pending: null, minigame: null, winnerId: null, ranking: [], awards: [],
  });
  room.gameNumber++;
  if (room.albumId) touchAlbum(room.albumId, { newGame: true, people: room.players.map((p) => p.profile.name) });
  addLog(room, '🎲 La partie commence !');
  nextTurn(room);
}

/** Passe au prochain joueur connecté (ordre d'arrivée). */
export function nextTurn(room: Room): void {
  if (room.phase !== 'playing') return;
  room.extraTurn = false;
  const n = room.players.length;
  for (let i = 1; i <= n; i++) {
    const idx = (room.turnIndex + i + n) % n;
    if (room.players[idx].connected) {
      room.turnIndex = idx;
      beginTurn(room, room.players[idx]);
      return;
    }
  }
  // Personne de connecté : on fige le tour.
  room.currentPlayerId = null;
  room.turnStep = 'idle';
}

function beginTurn(room: Room, p: Player): void {
  clearTimer(room, 'turn');
  clearTimer(room, 'pending');
  room.currentPlayerId = p.id;
  room.turnStep = 'roll';
  room.turnNonce++;
  room.chain = 0;
  room.pending = null;
  room.minigame = null;
  if (p.silenced) {
    p.silenced = false;
    addLog(room, `🗣️ ${name(p)} peut de nouveau parler`);
  }
  p.stats.turns++;
}

/** Fin de l'action du tour : rejoue éventuel, sinon joueur suivant. */
export function endTurn(room: Room): void {
  if (room.phase !== 'playing') return;
  room.pending = null;
  room.minigame = null;
  clearTimer(room, 'pending');
  const cur = getPlayer(room, room.currentPlayerId);
  if (room.extraTurn && cur?.connected) {
    room.extraTurn = false;
    room.chain = 0;
    addLog(room, `🎲 ${name(cur)} rejoue !`);
    room.currentPlayerId = cur.id;
    room.turnStep = 'roll';
    room.turnNonce++;
    return;
  }
  nextTurn(room);
}

export function roll(room: Room, playerId: string, nonce: number): void {
  if (room.phase !== 'playing') throw new GameError('Pas de partie en cours');
  if (room.currentPlayerId !== playerId) throw new GameError('Ce n’est pas ton tour');
  // Anti double-lancer : le nonce doit correspondre au tour courant.
  if (room.turnStep !== 'roll' || nonce !== room.turnNonce) throw new GameError('Dé déjà lancé');
  const p = getPlayer(room, playerId)!;
  room.turnNonce++;
  room.turnStep = 'moving';

  const raw = randInt(1, 6);
  let value = raw;
  if (raw === 6) p.stats.sixes++;
  if (p.turboNext) {
    value *= 2;
    p.turboNext = false;
  }
  if (p.slowNext) {
    value = Math.ceil(value / 2);
    p.slowNext = false;
  }
  room.lastRoll = { id: nextSeq(room), playerId, raw, value, at: Date.now() };

  if (p.jailed) {
    if (raw === 6) {
      p.jailed = false;
      p.jailTurns = 0;
      addLog(room, `🔓 ${name(p)} fait un 6 et s’évade !`);
    } else {
      p.jailTurns++;
      if (p.jailTurns >= 3) {
        p.jailed = false;
        p.jailTurns = 0;
        addLog(room, `🔓 ${name(p)} a purgé sa peine (3 tours) — libre au prochain tour`);
      } else {
        addLog(room, `🔒 ${name(p)} fait ${raw}, reste en prison (${p.jailTurns}/3)`);
      }
      room.turnStep = 'idle';
      schedule(room, 'turn', DICE_ANIM_MS + 1200, () => endTurn(room));
      return;
    }
  }

  addLog(room, `🎲 ${name(p)} fait ${raw}${value !== raw ? ` → avance de ${value}` : ''}`);
  const { fork } = room.layout;
  if (p.position <= fork && p.position + value > fork) {
    // Embranchement sur le trajet : le joueur choisit son chemin, puis on avance.
    p.lane = 'chill';
    schedule(room, 'turn', DICE_ANIM_MS, () => {
      setPending(room, {
        kind: 'chooseLane',
        tileType: 'neutre',
        emoji: '🪧',
        title: 'Embranchement !',
        text: 'Chemin Chill : tranquille, peu de Sativa. Chemin Crazy : presque que des cartes Sativa. Tu prends lequel ?',
        targetId: p.id,
        skippable: false,
        resolve: { type: 'lane' },
      }, () => {
        addLog(room, p.lane === 'crazy' ? `🔥 ${name(p)} prend le chemin Crazy` : `🌱 ${name(p)} prend le chemin Chill`);
        room.turnStep = 'moving';
        const ms = walk(room, p, value, false);
        schedule(room, 'turn', ms + 350, () => landOn(room, p.id));
      });
    });
    return;
  }
  const ms = walk(room, p, value, true);
  schedule(room, 'turn', DICE_ANIM_MS + ms + 350, () => landOn(room, p.id));
}

/** Case sous un joueur (tient compte du chemin choisi dans l'embranchement). */
export function tileAt(room: Room, p: Player): Tile {
  if (inBranch(room.layout, p.position) && p.lane === 'crazy') return room.alt[p.position - room.layout.fork - 1];
  return room.board[p.position];
}

/** Deux joueurs échangent leurs places (et leur chemin). */
export function swapPlaces(room: Room, a: Player, b: Player): number {
  const pa = a.position;
  const la = a.lane;
  const ms = Math.max(jump(room, a, b.position), jump(room, b, pa));
  a.lane = b.lane;
  b.lane = la;
  return ms;
}

/** Le joueur en prison tente un défi pour sortir (au lieu du dé). */
export function jailChallenge(room: Room, playerId: string, nonce: number): void {
  const p = getPlayer(room, playerId);
  if (!p || room.currentPlayerId !== playerId || room.turnStep !== 'roll' || nonce !== room.turnNonce || !p.jailed) {
    throw new GameError('Action impossible');
  }
  room.turnNonce++;
  addLog(room, `⛓️ ${name(p)} tente un défi pour s’évader`);
  startMinigame(room, 'defi', p.id, 'prison', { text: drawFrom(room, 'prison', PRISON_DEFIS) });
}

// ───────────────────────── Déplacements ─────────────────────────

/**
 * Marche case par case. `delta` > 0 avance (rebond sur l'arrivée si on dépasse),
 * < 0 recule (bloqué à 0). Retourne la durée d'animation en ms.
 */
export function walk(room: Room, p: Player, delta: number, afterDice = false): number {
  if (delta === 0) return 0;
  const path = [p.position];
  let pos = p.position;
  let dir = delta > 0 ? 1 : -1;
  for (let i = 0; i < Math.abs(delta); i++) {
    if (dir === 1 && pos === FINISH) dir = -1; // rebond
    if (dir === -1 && pos === 0) break;
    pos += dir;
    path.push(pos);
  }
  const back = Math.max(0, p.position - pos);
  if (back > 0 && delta < 0) p.stats.stepsBack += back;
  if (delta > 0 && path.includes(FINISH) && pos !== FINISH) {
    addLog(room, `↩️ ${name(p)} rebondit sur l’arrivée !`);
  }
  p.position = pos;
  p.move = { id: nextSeq(room), path, jump: false, afterDice };
  return (path.length - 1) * STEP_ANIM_MS;
}

/** Téléportation (raccourci, échange, trou noir…). Retourne la durée d'anim. */
export function jump(room: Room, p: Player, to: number): number {
  const target = Math.max(0, Math.min(FINISH, to));
  if (target === p.position) return 0;
  if (target < p.position) p.stats.stepsBack += p.position - target;
  p.move = { id: nextSeq(room), path: [p.position, target], jump: true, afterDice: false };
  p.position = target;
  return JUMP_ANIM_MS;
}

/** Après des déplacements secondaires : vérifie la victoire, sinon continue. */
export function afterMoves(room: Room, ms: number, then: () => void): void {
  room.turnStep = 'moving';
  schedule(room, 'turn', ms + 300, () => {
    const winner = room.players.find((p) => p.position === FINISH);
    if (winner) endGame(room, winner);
    else then();
  });
}

function landOn(room: Room, playerId: string): void {
  const p = getPlayer(room, playerId);
  if (!p || room.phase !== 'playing') return;
  if (p.position === FINISH) return endGame(room, p);
  room.turnStep = 'effect';
  applyTile(room, p, tileAt(room, p));
}

/** Nombre max de cases enchaînées dans un même tour (raccourci → toboggan → …). */
const MAX_CHAIN = 3;

/**
 * Après un déplacement secondaire du joueur dont c'est le tour, en avant comme en
 * arrière (raccourci, toboggan, trou noir, échange, tornade, aimant, mini-jeu…) :
 * il fait l'action de la case où il atterrit. `from` = sa case avant le déplacement :
 * s'il n'a pas bougé, ou si ce n'est pas son tour, ou trop d'enchaînements → fin du tour.
 */
export function landAgain(room: Room, p: Player, ms: number, from: number): void {
  afterMoves(room, ms, () => {
    const cur = room.currentPlayerId === p.id && p.connected;
    if (!cur || p.position === from || p.position === 0 || room.chain >= MAX_CHAIN) return endTurn(room);
    room.chain++;
    addLog(room, `➡️ ${name(p)} joue la case d’arrivée`);
    landOn(room, p.id);
  });
}

// ───────────────────────── Cartes en attente ─────────────────────────

/** Délai d'auto-résolution selon le type de carte (évite les parties bloquées). */
const AUTO_MS: Record<PendingAction['kind'], number> = {
  info: 9_000,
  card: 120_000,
  choosePlayer: 45_000,
  timer: 300_000, // tant que personne n'a lancé le chrono (ensuite : endsAt)
  draw: 45_000,
  chooseLane: 40_000,
  photo: 240_000,
};

export function setPending(
  room: Room,
  pending: Omit<PendingAction, 'id'>,
  onDone?: () => void,
): void {
  const full: PendingAction = { ...pending, id: uid(6) };
  room.pending = full;
  room.turnStep = 'effect';
  const ms = full.kind === 'timer' && full.endsAt ? full.endsAt - Date.now() : AUTO_MS[full.kind];
  schedule(room, 'pending', ms, () => {
    if (room.pending?.id !== full.id) return;
    if (full.kind === 'choosePlayer' && full.choices?.length) {
      choosePending(room, full.targetId, full.id, pick(full.choices), true);
    } else {
      donePending(room, full.targetId, full.id, true);
    }
  });
  pendingCallbacks.set(full.id, onDone);
}

/** Callbacks de fin non sérialisables : simple confort, la logique de base est dans `resolve`. */
const pendingCallbacks = new Map<string, (() => void) | undefined>();

function finishPending(room: Room): void {
  const pd = room.pending;
  if (!pd) return;
  room.pending = null;
  clearTimer(room, 'pending');
  const cb = pendingCallbacks.get(pd.id);
  pendingCallbacks.delete(pd.id);
  if (cb) cb();
  else endTurn(room);
}

function assertPending(room: Room, playerId: string, id: string, force: boolean) {
  const pd = room.pending;
  if (!pd || pd.id !== id) throw new GameError('Carte expirée');
  // La cible agit ; l'hôte peut débloquer ; sur les timers, le joueur courant aussi.
  const allowed = force || pd.targetId === playerId || room.hostId === playerId
    || (pd.kind === 'timer' && (room.currentPlayerId === playerId || !!pd.endsAt));
  if (!allowed) throw new GameError('Ce n’est pas à toi de valider');
  return pd;
}

export function donePending(room: Room, playerId: string, id: string, force = false): void {
  const pd = assertPending(room, playerId, id, force);
  if (pd.kind === 'choosePlayer') {
    // Valider sans choisir = choix au hasard.
    if (pd.choices?.length) return choosePending(room, playerId, id, pick(pd.choices), true);
  }
  if (pd.kind === 'timer' && !pd.endsAt && !force && room.hostId !== playerId) {
    throw new GameError('Lance d’abord le chrono');
  }
  const target = getPlayer(room, pd.targetId);
  if (target) {
    if (pd.taffes) target.stats.taffes += pd.taffes;
    if (pd.gage) target.stats.gages++;
  }
  finishPending(room);
}

export function jokerPending(room: Room, playerId: string, id: string): void {
  const pd = room.pending;
  if (!pd || pd.id !== id) throw new GameError('Carte expirée');
  if (pd.targetId !== playerId) throw new GameError('Seule la cible peut utiliser un joker');
  if (!pd.skippable) throw new GameError('Pas de joker possible sur cette case');
  const p = getPlayer(room, playerId)!;
  if (p.jokers <= 0) throw new GameError('Plus de joker');
  p.jokers--;
  p.stats.jokersUsed++;
  addLog(room, `🃏 ${name(p)} utilise un joker « Je passe »`);
  hooks.toast(room, `${name(p)} passe son tour sur cette carte`, '🃏');
  finishPending(room);
}

export function choosePending(room: Room, playerId: string, id: string, chosenId: string, force = false): void {
  const pd = assertPending(room, playerId, id, force);
  if (pd.kind !== 'choosePlayer' || !pd.choices?.includes(chosenId)) throw new GameError('Choix invalide');
  const actor = getPlayer(room, pd.targetId)!;
  const chosen = getPlayer(room, chosenId)!;
  room.pending = null;
  clearTimer(room, 'pending');
  pendingCallbacks.delete(pd.id);
  const r = pd.resolve;

  if (r.type === 'giveTaffe' || r.type === 'giveGage') {
    const { target, badge } = redirect(room, chosen);
    const sober = r.type === 'giveGage';
    addLog(room, `🎁 ${name(actor)} offre ${sober ? 'un gage' : 'une taffe'} à ${name(target)}`);
    setPending(room, {
      kind: 'card',
      tileType: pd.tileType,
      emoji: '🎁',
      title: sober ? `Gage offert par ${name(actor)}` : `Cadeau de ${name(actor)}`,
      text: sober ? gageText(room) : `${name(target)}, prends ${r.type === 'giveTaffe' && r.amount > 1 ? `${r.amount} taffes` : 'une taffe'} offerte avec amour.`,
      targetId: target.id,
      skippable: true,
      resolve: { type: 'none' },
      badge,
      taffes: sober ? undefined : r.type === 'giveTaffe' ? r.amount : 1,
      gage: sober || undefined,
    });
  } else if (r.type === 'swap') {
    const from = actor.position;
    const ms = swapPlaces(room, actor, chosen);
    addLog(room, `🔁 ${name(actor)} échange sa place avec ${name(chosen)}`);
    landAgain(room, actor, ms, from);
  } else {
    endTurn(room);
  }
}

/** Lance le chrono d'une carte timer (munchies, méditation…). */
export function startPendingTimer(room: Room, playerId: string, id: string): void {
  const pd = assertPending(room, playerId, id, false);
  if (pd.kind !== 'timer' || pd.endsAt) throw new GameError('Chrono déjà lancé');
  pd.endsAt = Date.now() + (pd.duration ?? 30_000);
  schedule(room, 'pending', pd.duration ?? 30_000, () => {
    if (room.pending?.id === pd.id) donePending(room, pd.targetId, pd.id, true);
  });
}

/** La cible pioche dans un tas : seul le bon tas est accepté. */
export function drawPending(room: Room, playerId: string, id: string, deck: string): void {
  const pd = assertPending(room, playerId, id, false);
  if (pd.kind !== 'draw' || pd.resolve.type !== 'draw') throw new GameError('Rien à piocher');
  if (pd.resolve.deck !== deck) throw new GameError('Pas cette pioche !');
  finishPending(room);
}

/** Choix du chemin à l'embranchement. */
export function lanePending(room: Room, playerId: string, id: string, lane: Lane): void {
  const pd = assertPending(room, playerId, id, false);
  if (pd.kind !== 'chooseLane') throw new GameError('Pas d’embranchement ici');
  const p = getPlayer(room, pd.targetId)!;
  p.lane = lane === 'crazy' ? 'crazy' : 'chill';
  finishPending(room);
}

/** Photo prise pour l'album de la soirée. */
export function photoPending(room: Room, playerId: string, id: string, image: unknown, lat: unknown, lng: unknown): void {
  const pd = assertPending(room, playerId, id, false);
  if (pd.kind !== 'photo' || pd.resolve.type !== 'photo') throw new GameError('Pas de photo à prendre');
  if (pd.targetId !== playerId) throw new GameError('C’est à la personne sur la case de prendre la photo');
  if (!room.albumId) throw new GameError('Pas d’album pour cette soirée');
  const p = getPlayer(room, playerId)!;
  try {
    addPhoto(room.albumId, {
      dataUrl: String(image ?? ''), by: p.profile.name, byId: p.id, tile: pd.resolve.moment, game: room.gameNumber,
      lat: typeof lat === 'number' ? lat : undefined, lng: typeof lng === 'number' ? lng : undefined,
    });
  } catch (e) {
    throw new GameError(e instanceof Error ? e.message : 'Photo refusée');
  }
  addLog(room, `📸 ${name(p)} a ajouté une photo à l’album`);
  hooks.toast(room, `${name(p)} a pris une photo pour l’album`, '📸');
  finishPending(room);
}

/** L'hôte rattache la partie à un album existant (2e partie de la soirée…). */
export function setAlbum(room: Room, albumId: string): void {
  if (!getAlbum(albumId)) throw new GameError('Album introuvable');
  room.albumId = albumId;
  touchAlbum(albumId, { people: room.players.map((p) => p.profile.name) });
  addLog(room, '📒 La soirée continue dans un album existant');
}

export const gageText = (room: Room): string => drawFrom(room, 'gages', GAGES);

// ───────────────────────── Silence ─────────────────────────

const silenceCooldown = new Map<string, number>();

export function reportSilence(room: Room, reporterId: string, playerId: string): void {
  const p = getPlayer(room, playerId);
  if (!p || !p.silenced || reporterId === playerId) throw new GameError('Signalement impossible');
  const key = `${room.code}:${playerId}`;
  if ((silenceCooldown.get(key) ?? 0) > Date.now()) throw new GameError('Déjà signalé');
  silenceCooldown.set(key, Date.now() + 5000);
  p.silenced = false; // pris la main dans le sac : la sanction lève le silence
  walk(room, p, -2);
  addLog(room, `🤫 ${name(p)} a parlé ! Recule de 2 (signalé par ${name(getPlayer(room, reporterId))})`);
  hooks.toast(room, `${name(p)} a parlé pendant son silence : −2 cases !`, '😶');
}

// ───────────────────────── Fin de partie ─────────────────────────

export function endGame(room: Room, winner: Player): void {
  clearAllTimers(room);
  room.phase = 'ended';
  room.winnerId = winner.id;
  room.turnStep = 'idle';
  room.pending = null;
  room.minigame = null;
  room.ranking = [winner.id, ...room.players.filter((p) => p.id !== winner.id)
    .sort((a, b) => b.position - a.position).map((p) => p.id)];
  room.awards = computeAwards(room);
  addLog(room, `🏆 ${name(winner)} remporte la partie !`);
}

function computeAwards(room: Room): Award[] {
  const sober = room.settings.soberMode;
  const defs: { emoji: string; title: string; stat: keyof Player['stats']; detail: (n: number) => string }[] = [
    sober
      ? { emoji: '🎭', title: 'Roi·ne des gages', stat: 'gages', detail: (n) => `${n} gages réalisés` }
      : { emoji: '🌬️', title: 'Poumons d’acier', stat: 'taffes', detail: (n) => `${n} taffes au compteur` },
    { emoji: '🧠', title: 'Cerveau Indica', stat: 'minigamesWon', detail: (n) => `${n} mini-jeux gagnés` },
    { emoji: '🐈‍⬛', title: 'Le plus malchanceux', stat: 'stepsBack', detail: (n) => `${n} cases perdues en route` },
    { emoji: '🔒', title: 'Habitué·e du placard', stat: 'prisonVisits', detail: (n) => `${n} séjours en prison` },
    { emoji: '🎲', title: 'Main chaude', stat: 'sixes', detail: (n) => `${n} six lancés` },
    { emoji: '🃏', title: 'Le plus prudent', stat: 'jokersUsed', detail: (n) => `${n} jokers utilisés` },
    { emoji: '🔴', title: 'Collectionneur Sativa', stat: 'sativaCards', detail: (n) => `${n} cartes Sativa` },
  ];
  const awards: Award[] = [];
  for (const d of defs) {
    const best = [...room.players].sort((a, b) => b.stats[d.stat] - a.stats[d.stat])[0];
    if (best && best.stats[d.stat] > 0) {
      awards.push({ emoji: d.emoji, title: d.title, playerId: best.id, detail: d.detail(best.stats[d.stat]) });
    }
  }
  return awards;
}

// ───────────────────────── Départs & reconnexions ─────────────────────────

/** Retire définitivement un joueur (départ volontaire, kick). */
export function removePlayer(room: Room, playerId: string, reason: 'left' | 'kicked'): void {
  const idx = room.players.findIndex((p) => p.id === playerId);
  if (idx < 0) return;
  const p = room.players[idx];
  const wasCurrent = room.currentPlayerId === playerId;
  addLog(room, reason === 'kicked' ? `🚪 ${name(p)} a été exclu·e` : `👋 ${name(p)} a quitté la partie`);

  if (room.hostId === playerId) transferHost(room, playerId);
  room.players.splice(idx, 1);
  if (room.hostId === playerId) room.hostId = room.players[0]?.id ?? null;
  if (idx <= room.turnIndex) room.turnIndex--; // garde l'ordre des tours cohérent

  if (room.players.length === 0) {
    clearAllTimers(room);
    store.delete(room.code);
    return;
  }
  if (room.phase !== 'playing') return;

  if (room.players.length < MIN_PLAYERS) {
    clearAllTimers(room);
    room.phase = 'lobby';
    room.turnStep = 'idle';
    room.pending = null;
    room.minigame = null;
    room.currentPlayerId = null;
    hooks.toast(room, 'Pas assez de joueurs : retour au lobby', '😢');
    return;
  }
  handleGone(room, playerId, wasCurrent);
}

/** Débloque tout ce qui attendait un joueur parti (ou déconnecté trop longtemps). */
function handleGone(room: Room, playerId: string, wasCurrent: boolean): void {
  if (wasCurrent) {
    // On abandonne toute l'action du tour en cours puis on passe au suivant.
    if (room.minigame) cancelMinigame(room);
    if (room.pending) {
      pendingCallbacks.delete(room.pending.id);
      room.pending = null;
    }
    clearTimer(room, 'pending');
    clearTimer(room, 'turn');
    room.extraTurn = false;
    if (room.phase === 'playing') nextTurn(room);
    return;
  }
  if (room.minigame) onMinigamePlayerGone(room, playerId);
  if (room.pending && room.pending.targetId === playerId) donePending(room, playerId, room.pending.id, true);
}

export function onDisconnect(room: Room, playerId: string): void {
  const p = getPlayer(room, playerId);
  if (!p) return;
  p.connected = false;
  p.disconnectedAt = Date.now();
  addLog(room, `📡 ${name(p)} a perdu la connexion`);

  if (room.hostId === playerId) {
    schedule(room, `host:${playerId}`, HOST_GRACE_MS, () => {
      if (!getPlayer(room, playerId)?.connected && room.hostId === playerId) transferHost(room, playerId);
    });
  }
  if (room.phase === 'playing') {
    // Les jeux collectifs n'attendent pas les déconnectés.
    if (room.minigame && room.minigame.activeId !== playerId) onMinigamePlayerGone(room, playerId);
    // S'il bloquait le tour, on lui laisse AFK_MS pour revenir.
    const blocking = room.currentPlayerId === playerId || room.pending?.targetId === playerId;
    if (blocking) {
      schedule(room, `afk:${playerId}`, AFK_MS, () => {
        const still = getPlayer(room, playerId);
        if (!still || still.connected || room.phase !== 'playing') return;
        hooks.toast(room, `${name(still)} est absent·e : on continue sans attendre`, '⏭️');
        handleGone(room, playerId, room.currentPlayerId === playerId);
      });
    }
  }
}

export function onReconnect(room: Room, playerId: string): void {
  const p = getPlayer(room, playerId);
  if (!p) return;
  p.connected = true;
  p.disconnectedAt = null;
  clearTimer(room, `afk:${playerId}`);
  clearTimer(room, `host:${playerId}`);
  if (!getPlayer(room, room.hostId)?.connected) transferHost(room);
  if (room.phase === 'playing' && room.currentPlayerId === null) nextTurn(room);
  addLog(room, `✅ ${name(p)} est de retour`);
}

/** Bouton de secours de l'hôte : force la suite du tour. */
export function hostSkip(room: Room): void {
  if (room.phase !== 'playing') return;
  if (room.minigame) cancelMinigame(room);
  clearTimer(room, 'turn');
  clearTimer(room, 'pending');
  if (room.pending) pendingCallbacks.delete(room.pending.id);
  room.pending = null;
  room.extraTurn = false;
  addLog(room, '⏭️ L’hôte passe le tour');
  nextTurn(room);
}

export const addJoker = (p: Player, n = 1): void => {
  p.jokers = Math.min(MAX_JOKERS, p.jokers + n);
};

