/** Connexion Socket.io unique + reprise automatique de session. */
import { io, type Socket } from 'socket.io-client';
import type { Ack, ClientToServer, ServerToClient } from '@shared/types';
import { useGame } from './store';
import { clearSession, loadSession } from './session';

export type AppSocket = Socket<ServerToClient, ClientToServer>;

export const socket: AppSocket = io({ transports: ['websocket', 'polling'], autoConnect: true });

socket.on('connect', () => {
  useGame.setState({ connected: true });
  resume();
});
socket.on('disconnect', () => useGame.setState({ connected: false }));
socket.on('state', (view) => useGame.getState().setView(view));
socket.on('toast', (t) => useGame.getState().pushToast(t.text, t.emoji));
socket.on('kicked', () => {
  clearSession();
  useGame.setState({ view: null, kicked: true });
});

/**
 * Après une (re)connexion, on reprend la session si on en a une
 * (rechargement de page, perte de réseau…).
 */
export function resume(): void {
  const s = loadSession();
  // Sur l'écran plateau, on ne reprend jamais la session joueur de ce navigateur.
  const boardCode = window.location.pathname.match(/^\/board\/([A-Za-z]+)/)?.[1]?.toUpperCase();
  const watching = useGame.getState().watching ?? boardCode ?? null;
  if (watching) {
    socket.emit('room:watch', { code: watching }, () => {});
    return;
  }
  if (!s) return;
  socket.emit('room:resume', { code: s.code, token: s.token }, (a) => {
    if (!a.ok) {
      clearSession();
      useGame.setState({ view: null, resumeFailed: true });
    }
  });
}

/** Émission avec accusé de réception sous forme de Promise. */
export function call<T = unknown>(event: keyof ClientToServer, payload?: unknown): Promise<Ack<T>> {
  return new Promise((resolve) => {
    const cb = (a: Ack<T>) => resolve(a);
    const emit = (socket.emit as unknown as (...args: unknown[]) => void).bind(socket);
    if (payload === undefined) emit(event, cb);
    else emit(event, payload, cb);
    setTimeout(() => resolve({ ok: false, error: 'Pas de réponse du serveur' }), 8000);
  });
}

/** Émission simple (sans accusé). */
export function send(event: keyof ClientToServer, payload?: unknown): void {
  (socket.emit as unknown as (...args: unknown[]) => void).call(socket, event, payload);
}
