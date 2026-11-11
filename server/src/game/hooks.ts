/**
 * Pont entre le moteur de jeu (pur) et la couche transport (Socket.io).
 * socket.ts branche les vraies implémentations au démarrage ; les tests
 * peuvent les remplacer.
 */
import type { Room } from './model.js';

export interface Hooks {
  broadcast(room: Room): void;
  toast(room: Room, text: string, emoji?: string, toPlayerId?: string): void;
  kicked(room: Room, playerId: string): void;
}

export const hooks: Hooks = {
  broadcast: () => {},
  toast: () => {},
  kicked: () => {},
};

// ───────────────────────── Timers ─────────────────────────
// Un timer par (room, clé). Re-planifier une clé annule la précédente.

const timers = new Map<string, Map<string, NodeJS.Timeout>>();
/** Accélère tous les délais (tests automatisés uniquement). */
const TIME_SCALE = Number(process.env.TIME_SCALE ?? 1) || 1;

export function schedule(room: Room, key: string, ms: number, fn: () => void): void {
  clearTimer(room, key);
  let map = timers.get(room.code);
  if (!map) timers.set(room.code, (map = new Map()));
  const t = setTimeout(() => {
    map!.delete(key);
    try {
      fn();
    } catch (err) {
      console.error(`[timer ${room.code}/${key}]`, err);
    }
    hooks.broadcast(room);
  }, Math.max(0, ms * TIME_SCALE));
  map.set(key, t);
}

export function clearTimer(room: Room, key: string): void {
  const map = timers.get(room.code);
  const t = map?.get(key);
  if (t) {
    clearTimeout(t);
    map!.delete(key);
  }
}

export function clearAllTimers(room: Room): void {
  const map = timers.get(room.code);
  if (!map) return;
  for (const t of map.values()) clearTimeout(t);
  timers.delete(room.code);
}
