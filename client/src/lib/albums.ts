/** Albums de soirée connus de ce téléphone (le lien secret est gardé en local). */
import { useEffect } from 'react';
import type { RoomView } from '@shared/types';

export interface KnownAlbum { id: string; name: string; seenAt: number }
const KEY = 'hfh:albums';

export function knownAlbums(): KnownAlbum[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]') as KnownAlbum[];
    return Array.isArray(list) ? list.sort((a, b) => b.seenAt - a.seenAt) : [];
  } catch {
    return [];
  }
}

export function rememberAlbum(a: { id: string; name: string }) {
  try {
    const list = knownAlbums().filter((x) => x.id !== a.id);
    list.unshift({ id: a.id, name: a.name, seenAt: Date.now() });
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 40)));
  } catch { /* stockage indisponible : tant pis */ }
}

export function forgetAlbum(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(knownAlbums().filter((x) => x.id !== id)));
  } catch { /* */ }
}

/** Mémorise l'album de la partie en cours sur ce téléphone. */
export function useRememberAlbum(view: RoomView | null) {
  const id = view?.album?.id;
  const name = view?.album?.name;
  useEffect(() => {
    if (id && name) rememberAlbum({ id, name });
  }, [id, name]);
}

export const photoUrl = (albumId: string, photoId: string) => `/api/album/${albumId}/${photoId}.jpg`;
