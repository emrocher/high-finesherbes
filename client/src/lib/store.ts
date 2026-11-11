/** État global client (zustand) : vue serveur + décalage d'horloge + toasts. */
import { create } from 'zustand';
import type { RoomView } from '@shared/types';

interface Toast {
  id: number;
  text: string;
  emoji?: string;
}

interface GameState {
  view: RoomView | null;
  connected: boolean;
  kicked: boolean;
  resumeFailed: boolean;
  /** Code de la room regardée en mode "écran plateau". */
  watching: string | null;
  /** serverNow - Date.now() : pour afficher des timers justes. */
  clockOffset: number;
  toasts: Toast[];
  setView(v: RoomView): void;
  pushToast(text: string, emoji?: string): void;
}

let toastId = 0;

export const useGame = create<GameState>((set, get) => ({
  view: null,
  connected: false,
  kicked: false,
  resumeFailed: false,
  watching: null,
  clockOffset: 0,
  toasts: [],
  setView(v) {
    set({ view: v, clockOffset: v.serverNow - Date.now(), resumeFailed: false });
  },
  pushToast(text, emoji) {
    const id = ++toastId;
    set({ toasts: [...get().toasts.slice(-3), { id, text, emoji }] });
    setTimeout(() => set({ toasts: get().toasts.filter((t) => t.id !== id) }), 3500);
  },
}));

/** Heure serveur estimée. */
export const serverNow = () => Date.now() + useGame.getState().clockOffset;

/** Raccourcis */
export const useView = () => useGame((s) => s.view);
export const useMe = () =>
  useGame((s) => (s.view?.me ? s.view.players.find((p) => p.id === s.view!.me) ?? null : null));
