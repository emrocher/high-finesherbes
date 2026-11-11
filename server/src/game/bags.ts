/**
 * Pioches « sans remise » : chaque liste de contenu (cartes Sativa, mini-jeux, mots,
 * gages…) est mélangée au hasard à la création de la table. Une carte tirée part
 * « sur le côté » et ne revient qu'une fois tout le tas passé. Les pioches sont
 * conservées pendant les revanches (startGame ne les touche pas).
 */
import type { Room } from './model.js';
import { shuffle } from './util.js';

const fresh = (n: number) => shuffle(Array.from({ length: n }, (_, i) => i));

/**
 * Tire un élément de `list` dans la pioche `key`. `fits` filtre les éléments
 * acceptables (ex. intensité adaptée au profil) : on prend le premier qui convient
 * dans le tas restant. Si le tas ne contient plus rien d'acceptable, il est remélangé.
 */
export function drawFrom<T>(
  room: Room, key: string, list: readonly T[], fits: (x: T) => boolean = () => true, onRefill?: () => void,
): T {
  let bag = room.bags[key];
  // Liste modifiée (contenu édité) : on repart d'un tas neuf.
  if (!bag || bag.some((i) => i >= list.length)) bag = room.bags[key] = fresh(list.length);
  let at = bag.findIndex((i) => fits(list[i]));
  if (at < 0) {
    if (list.some(fits)) {
      onRefill?.();
      // On remet sur le tas tout ce qui était parti sur le côté (sauf ce qui reste déjà).
      const rest = new Set(bag);
      bag = room.bags[key] = [...bag, ...fresh(list.length).filter((i) => !rest.has(i))];
      at = bag.findIndex((i) => fits(list[i]));
    } else {
      at = Math.floor(Math.random() * bag.length); // rien ne convient : n'importe laquelle
    }
  }
  const [idx] = bag.splice(at, 1);
  if (bag.length === 0) room.bags[key] = fresh(list.length);
  return list[idx];
}

/** Tire `n` éléments distincts (ex. 3 mots pour l'histoire). */
export function drawMany<T>(room: Room, key: string, list: readonly T[], n: number): T[] {
  const out: T[] = [];
  for (let k = 0; k < n * 4 && out.length < n; k++) {
    const x = drawFrom(room, key, list, (y) => !out.includes(y));
    if (!out.includes(x)) out.push(x);
  }
  return out;
}

/** Cartes restantes dans une pioche (pour l'affichage du tas). */
export const bagLeft = (room: Room, key: string, total: number): number => room.bags[key]?.length ?? total;
