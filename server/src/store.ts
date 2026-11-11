/**
 * Stockage des rooms. Aujourd'hui : en mémoire (Map).
 * Pour passer à Redis : implémenter `RoomStore` (get/set via JSON.stringify)
 * — le modèle `Room` est déjà entièrement sérialisable.
 */
import type { Room } from './game/model.js';

export interface RoomStore {
  get(code: string): Room | undefined;
  set(room: Room): void;
  delete(code: string): void;
  has(code: string): boolean;
  all(): Room[];
}

export class MemoryRoomStore implements RoomStore {
  private rooms = new Map<string, Room>();
  get(code: string) {
    return this.rooms.get(code.toUpperCase());
  }
  set(room: Room) {
    this.rooms.set(room.code, room);
  }
  delete(code: string) {
    this.rooms.delete(code);
  }
  has(code: string) {
    return this.rooms.has(code.toUpperCase());
  }
  all() {
    return [...this.rooms.values()];
  }
}

export const store: RoomStore = new MemoryRoomStore();
