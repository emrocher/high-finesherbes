/**
 * Handlers Socket.io : traduit les événements client en appels moteur,
 * puis diffuse à chaque socket de la room SA vue filtrée.
 */
import type { Server, Socket } from 'socket.io';
import type { Ack, ClientToServer, ServerToClient, Stroke } from './shared/types.js';
import { BOARD_INTENSITIES, MIN_PLAYERS } from './shared/constants.js';
import {
  GameError, addPlayer, choosePending, createRoom, donePending, drawPending, lanePending, photoPending, setAlbum, startPendingTimer, getPlayer, hostSkip, jailChallenge,
  jokerPending, onDisconnect, onReconnect, removePlayer, reportSilence, roll, sanitizeImage,
  sanitizeProfile, startGame,
} from './game/engine.js';
import { hooks } from './game/hooks.js';
import { minigameAction } from './game/minigames.js';
import type { Room } from './game/model.js';
import { viewFor } from './game/view.js';
import { store } from './store.js';

type IO = Server<ClientToServer, ServerToClient, Record<string, never>, SocketData>;
type S = Socket<ClientToServer, ServerToClient, Record<string, never>, SocketData>;
interface SocketData {
  code?: string;
  playerId?: string | null; // null = écran plateau
}

export function registerSocket(io: IO): void {
  // Branche le moteur sur Socket.io.
  hooks.broadcast = (room) => broadcast(io, room);
  hooks.toast = (room, text, emoji, to) => {
    if (to) socketsOf(io, room).filter((s) => s.data.playerId === to).forEach((s) => s.emit('toast', { text, emoji }));
    else io.to(room.code).emit('toast', { text, emoji });
  };
  hooks.kicked = (room, pid) => {
    for (const s of socketsOf(io, room)) {
      if (s.data.playerId === pid) {
        s.emit('kicked');
        s.leave(room.code);
        s.data = {};
      }
    }
  };

  io.on('connection', (socket: S) => {
    /** Exécute `fn` dans la room du socket, gère erreurs + diffusion. */
    const withRoom = (fn: (room: Room, pid: string) => void, cb?: (a: Ack) => void) => {
      try {
        const room = socket.data.code ? store.get(socket.data.code) : undefined;
        const pid = socket.data.playerId;
        if (!room || !pid || !getPlayer(room, pid)) throw new GameError('Session introuvable');
        room.lastActivity = Date.now();
        fn(room, pid);
        cb?.({ ok: true });
        if (store.has(room.code)) broadcast(io, room);
      } catch (e) {
        const error = e instanceof GameError ? e.message : 'Erreur serveur';
        if (!(e instanceof GameError)) console.error(e);
        cb?.({ ok: false, error });
        if (!cb && e instanceof GameError) socket.emit('toast', { text: error, emoji: '⚠️' });
      }
    };

    const hostOnly = (room: Room, pid: string) => {
      if (room.hostId !== pid) throw new GameError('Réservé à l’hôte');
    };

    const bind = (room: Room, playerId: string | null) => {
      if (socket.data.code && socket.data.code !== room.code) socket.leave(socket.data.code);
      socket.data.code = room.code;
      socket.data.playerId = playerId;
      socket.join(room.code);
    };

    const safe = <A>(cb: ((a: Ack<A>) => void) | undefined, fn: () => A) => {
      try {
        cb?.({ ok: true, data: fn() });
      } catch (e) {
        if (!(e instanceof GameError)) console.error(e);
        cb?.({ ok: false, error: e instanceof GameError ? e.message : 'Erreur serveur' });
      }
    };

    // ───── Connexion / lobby ─────

    socket.on('room:create', (p, cb) =>
      safe(cb, () => {
        const { room, player } = createRoom(sanitizeProfile(p?.profile), sanitizeImage(p?.avatar));
        bind(room, player.id);
        broadcast(io, room);
        return { code: room.code, playerId: player.id, token: player.token };
      }));

    socket.on('room:join', (p, cb) =>
      safe(cb, () => {
        const room = store.get(String(p?.code ?? '').toUpperCase());
        if (!room) throw new GameError('Partie introuvable');
        const player = addPlayer(room, sanitizeProfile(p?.profile), sanitizeImage(p?.avatar));
        bind(room, player.id);
        broadcast(io, room);
        return { code: room.code, playerId: player.id, token: player.token };
      }));

    socket.on('room:resume', (p, cb) =>
      safe(cb, () => {
        const room = store.get(String(p?.code ?? '').toUpperCase());
        const player = room?.players.find((x) => x.token === p?.token);
        if (!room || !player) throw new GameError('Session expirée');
        // Une seule connexion active par joueur : on détache l'ancienne.
        for (const s of socketsOf(io, room)) {
          if (s.id !== socket.id && s.data.playerId === player.id) {
            s.leave(room.code);
            s.data = {};
          }
        }
        bind(room, player.id);
        onReconnect(room, player.id);
        broadcast(io, room);
        syncDrawing(socket, room);
        return { code: room.code, playerId: player.id, token: player.token };
      }));

    socket.on('room:watch', (p, cb) =>
      safe(cb, () => {
        const room = store.get(String(p?.code ?? '').toUpperCase());
        if (!room) throw new GameError('Partie introuvable');
        bind(room, null);
        socket.emit('state', viewFor(room, null));
        syncDrawing(socket, room);
        return undefined;
      }));

    socket.on('room:leave', () =>
      withRoom((room, pid) => {
        removePlayer(room, pid, 'left');
        socket.leave(room.code);
        socket.data = {};
      }));

    socket.on('profile:update', (p, cb) =>
      withRoom((room, pid) => {
        const player = getPlayer(room, pid)!;
        player.profile = sanitizeProfile(p?.profile);
        if (p?.avatar !== undefined) {
          player.avatar = sanitizeImage(p.avatar);
          player.avatarV = player.avatar ? player.avatarV + 1 : 0;
        }
      }, cb));

    // ───── Hôte ─────

    socket.on('host:kick', (p) =>
      withRoom((room, pid) => {
        hostOnly(room, pid);
        if (p?.playerId === pid) throw new GameError('Tu ne peux pas t’exclure toi-même');
        if (!getPlayer(room, p?.playerId)) return;
        hooks.kicked(room, p.playerId);
        removePlayer(room, p.playerId, 'kicked');
      }));

    socket.on('host:settings', (p) =>
      withRoom((room, pid) => {
        hostOnly(room, pid);
        if (typeof p?.prize === 'string') room.settings.prize = p.prize.trim().slice(0, 120);
        if (typeof p?.soberMode === 'boolean') room.settings.soberMode = p.soberMode;
        if (p?.intensity && BOARD_INTENSITIES.some((x) => x.id === p.intensity) && room.phase !== 'playing') {
          room.settings.intensity = p.intensity;
        }
      }));

    socket.on('host:start', (cb) =>
      withRoom((room, pid) => {
        hostOnly(room, pid);
        if (room.phase === 'playing') throw new GameError('Déjà lancée');
        if (room.players.length < MIN_PLAYERS) throw new GameError(`Il faut au moins ${MIN_PLAYERS} joueurs`);
        startGame(room);
      }, cb));

    socket.on('host:rematch', () =>
      withRoom((room, pid) => {
        hostOnly(room, pid);
        if (room.phase !== 'ended') return;
        // Les joueurs déconnectés depuis la fin sont retirés de la revanche.
        for (const p of [...room.players]) if (!p.connected) removePlayer(room, p.id, 'left');
        startGame(room);
      }));

    socket.on('host:skip', () =>
      withRoom((room, pid) => {
        hostOnly(room, pid);
        hostSkip(room);
      }));

    // ───── Jeu ─────

    socket.on('game:roll', (p, cb) => withRoom((room, pid) => roll(room, pid, Number(p?.nonce)), cb));
    socket.on('game:jailChallenge', (p) => withRoom((room, pid) => jailChallenge(room, pid, Number(p?.nonce))));
    socket.on('pending:done', (p) => withRoom((room, pid) => donePending(room, pid, String(p?.id))));
    socket.on('pending:joker', (p) => withRoom((room, pid) => jokerPending(room, pid, String(p?.id))));
    socket.on('pending:choose', (p) =>
      withRoom((room, pid) => choosePending(room, pid, String(p?.id), String(p?.playerId))));
    socket.on('pending:start', (p) => withRoom((room, pid) => startPendingTimer(room, pid, String(p?.id))));
    socket.on('pending:draw', (p) => withRoom((room, pid) => drawPending(room, pid, String(p?.id), String(p?.deck))));
    socket.on('pending:lane', (p) =>
      withRoom((room, pid) => lanePending(room, pid, String(p?.id), p?.lane === 'crazy' ? 'crazy' : 'chill')));
    socket.on('pending:photo', (p, cb) =>
      withRoom((room, pid) => photoPending(room, pid, String(p?.id), p?.image, p?.lat, p?.lng), cb));
    socket.on('host:album', (p, cb) =>
      withRoom((room, pid) => {
        hostOnly(room, pid);
        if (room.phase === 'playing') throw new GameError('Change d’album entre deux parties');
        setAlbum(room, String(p?.albumId));
      }, cb));
    socket.on('silence:report', (p) => withRoom((room, pid) => reportSilence(room, pid, String(p?.playerId))));
    socket.on('mg:action', (p) =>
      withRoom((room, pid) => {
        if (!p?.action || typeof p.action !== 'object') throw new GameError('Action invalide');
        minigameAction(room, pid, String(p.id), p.action);
      }));

    // ───── Dessin temps réel (relais, sans diffusion d'état complet) ─────

    socket.on('draw:stroke', (p) => {
      const room = socket.data.code ? store.get(socket.data.code) : undefined;
      const mg = room?.minigame;
      if (!room || !mg || mg.id !== p?.mgId || mg.type !== 'dessin' || mg.phase !== 'play') return;
      if (mg.activeId !== socket.data.playerId) return;
      const s = sanitizeStroke(p.stroke);
      if (!s) return;
      const existing = mg.strokes.find((x) => x.id === s.id);
      if (existing) existing.points.push(...s.points);
      else if (mg.strokes.length < 2000) mg.strokes.push(s);
      socket.to(room.code).emit('draw:stroke', { mgId: mg.id, stroke: s, partial: true });
    });

    socket.on('draw:clear', (p) => {
      const room = socket.data.code ? store.get(socket.data.code) : undefined;
      const mg = room?.minigame;
      if (!room || !mg || mg.id !== p?.mgId || mg.activeId !== socket.data.playerId) return;
      mg.strokes = [];
      socket.to(room.code).emit('draw:clear', { mgId: mg.id });
    });

    socket.on('disconnect', () => {
      const room = socket.data.code ? store.get(socket.data.code) : undefined;
      const pid = socket.data.playerId;
      if (!room || !pid) return;
      // Un autre onglet a peut-être repris la session.
      const stillThere = socketsOf(io, room).some((s) => s.id !== socket.id && s.data.playerId === pid);
      if (!stillThere && getPlayer(room, pid)) {
        onDisconnect(room, pid);
        broadcast(io, room);
      }
    });
  });
}

function sanitizeStroke(s: Stroke | undefined): Stroke | null {
  if (!s || typeof s.id !== 'string' || !Array.isArray(s.points)) return null;
  const points = s.points
    .slice(0, 500)
    .filter((pt) => Array.isArray(pt) && Number.isFinite(pt[0]) && Number.isFinite(pt[1]))
    .map(([x, y]) => [Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y))] as [number, number]);
  return {
    id: s.id.slice(0, 20),
    color: /^#[0-9a-f]{3,8}$/i.test(s.color) ? s.color : '#ffffff',
    size: Math.max(1, Math.min(40, Number(s.size) || 4)),
    points,
  };
}

function syncDrawing(socket: S, room: Room) {
  const mg = room.minigame;
  if (mg?.type === 'dessin') socket.emit('draw:sync', { mgId: mg.id, strokes: mg.strokes });
}

function socketsOf(io: IO, room: Room): S[] {
  const ids = io.sockets.adapter.rooms.get(room.code);
  if (!ids) return [];
  return [...ids].map((id) => io.sockets.sockets.get(id)).filter((s): s is S => !!s);
}

/** Envoie à chaque socket SA vue (secrets filtrés). */
export function broadcast(io: IO, room: Room): void {
  if (!store.has(room.code)) return;
  for (const s of socketsOf(io, room)) {
    s.emit('state', viewFor(room, s.data.playerId ?? null));
  }
}
