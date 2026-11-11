/**
 * ✏️ PLATEAU — le plateau est REMÉLANGÉ à chaque partie.
 * - COMPOSITIONS ci-dessous : combien de cases de chaque type sur le chemin principal,
 *   selon l'intensité choisie par l'hôte (chill / normal / expert / expert ++).
 *   Les nombres sont ajustés automatiquement à la place disponible (60 cases au total).
 * - Échelles (raccourcis) et toboggans sont replacés au hasard : SHORTCUTS.
 * - La forme est tirée au sort, jamais la même que la partie précédente.
 * Les types disponibles sont listés dans server/src/shared/tiles.ts.
 */
import { BOARD_SHAPES, chooseFork } from '../src/shared/layout.js';
import type { BoardIntensity, BoardLayout, BoardShape, Tile, TileType } from '../src/shared/types.js';

type Composition = Partial<Record<TileType, number>>;

/** Toujours exactement une case munchies par plateau (elle est mise à part). */
const COMMON: Composition = { munchies: 1, hydratation: 2 };

export const COMPOSITIONS: Record<BoardIntensity, { tiles: Composition; filler: TileType[] }> = {
  chill: {
    tiles: {
      sativa: 4, taffe1: 3, taffe2: 1, donne: 2, indica: 10, quatrevingt: 2, joker: 2, compliment: 1, meditation: 1,
      dj: 1, prison: 1, tornade: 1, echange: 1, miroir: 1, silence: 1, rejoue: 1, aimant: 1, escargot: 1, turbo: 1,
    },
    filler: ['neutre'],
  },
  normal: {
    tiles: {
      sativa: 7, indica: 8, taffe1: 2, taffe2: 2, donne: 2, neutre: 3, joker: 1, prison: 1, miroir: 1, tornade: 1,
      quatrevingt: 1, escargot: 1, dj: 1, echange: 1, silence: 1, compliment: 1, aimant: 1, rejoue: 1, trounoir: 1,
      turbo: 1, abduction: 1, meditation: 1,
    },
    filler: ['neutre'],
  },
  expert: {
    tiles: {
      sativa: 13, taffe1: 4, taffe2: 4, donne: 3, indica: 5, prison: 1, tornade: 1, quatrevingt: 1, trounoir: 1,
      turbo: 1, miroir: 1, echange: 1, rejoue: 1, aimant: 1,
    },
    filler: ['sativa', 'taffe2', 'taffe1'],
  },
  expertpp: {
    tiles: { sativa: 24, taffe2: 6, taffe1: 3, donne: 3, quatrevingt: 1, rejoue: 1 },
    filler: ['sativa', 'sativa', 'taffe2'],
  },
};

/** ✏️ PHOTO — cases photo fixes : une au début, une juste avant l'arrivée. */
export const PHOTO_TILES = [2, 58];

/** Nombre d'échelles / toboggans : [min, max]. */
export const SHORTCUTS = { raccourci: [2, 3], toboggan: [2, 3] } as const;

/**
 * ✏️ EMBRANCHEMENT — au milieu du plateau, le chemin se sépare en deux sur 11 cases
 * puis se rejoint. Chaque joueur choisit son chemin en arrivant.
 */
export const CHILL_BRANCH: TileType[] = [
  'neutre', 'hydratation', 'indica', 'meditation', 'joker', 'sativa', 'neutre', 'compliment', 'indica', 'dj', 'neutre',
];
export const CRAZY_BRANCH: TileType[] = [
  'sativa', 'sativa', 'taffe2', 'sativa', 'donne', 'sativa', 'sativa', 'taffe2', 'sativa', 'joker', 'sativa',
];

const N = 60;
const ri = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Pénalité d'un placement (0 = parfait). */
function badness(types: TileType[], fork: number, merge: number, intensity: BoardIntensity): number {
  const stacking = intensity === 'expert' || intensity === 'expertpp';
  let bad = 0;
  types.forEach((t, i) => {
    if (i > fork && i < merge) return; // l'embranchement a ses propres règles
    const fumette = t === 'sativa' || t === 'taffe1' || t === 'taffe2';
    if (t !== 'neutre' && !(stacking && fumette) && t === types[i - 1]) bad += 3; // deux fois la même case d'affilée
    if (t === 'prison' && i < 8) bad += 2;
    if (t === 'trounoir' && i < 22) bad += 2;
    if ((t === 'quatrevingt' || t === 'tornade' || t === 'aimant' || t === 'abduction') && i < 6) bad += 2;
  });
  return bad;
}

/** Mélange une branche en évitant deux cases « calmes » identiques collées. */
function shuffleBranch(types: TileType[]): TileType[] {
  let best = shuffle([...types]);
  for (let k = 0; k < 50; k++) {
    const c = shuffle([...types]);
    const score = (a: TileType[]) => a.filter((t, i) => t !== 'sativa' && t === a[i - 1]).length;
    if (score(c) < score(best)) best = c;
  }
  return best;
}

/** Remplit exactement `slots` cases à partir d'une composition. */
function buildPool(intensity: BoardIntensity, slots: number): TileType[] {
  const { tiles, filler } = COMPOSITIONS[intensity];
  const pool: TileType[] = [];
  for (const [t, n] of Object.entries(tiles) as [TileType, number][]) for (let k = 0; k < n; k++) pool.push(t);
  const extra = slots - Object.values(COMMON).reduce((a, b) => a + b, 0);
  shuffle(pool);
  // Trop de cases : on retire d'abord les neutres, puis au hasard (jamais les cases « cœur » de l'intensité).
  while (pool.length > extra) {
    let f = pool.indexOf('neutre');
    if (f < 0) f = pool.findIndex((t) => !filler.includes(t));
    pool.splice(f >= 0 ? f : 0, 1);
  }
  while (pool.length < extra) pool.push(filler[Math.floor(Math.random() * filler.length)]);
  for (const [t, n] of Object.entries(COMMON) as [TileType, number][]) for (let k = 0; k < n; k++) pool.push(t);
  return shuffle(pool);
}

/**
 * Tire un nouveau plateau : forme (différente de `previousShape`), embranchement,
 * cases mélangées selon l'intensité, échelles/toboggans.
 */
export function generateBoard(
  intensity: BoardIntensity = 'normal', previousShape?: BoardShape,
): { board: Tile[]; alt: Tile[]; layout: BoardLayout } {
  // Forme + embranchement : on retire au sort jusqu'à trouver de la place pour les deux chemins.
  const shapes = BOARD_SHAPES.filter((s) => s.id !== previousShape);
  let layout!: BoardLayout;
  found: for (const shape of shuffle([...shapes])) {
    for (let i = 0; i < 25; i++) {
      const seed = Math.floor(Math.random() * 2 ** 31);
      const f = chooseFork({ shape: shape.id, seed }, N);
      layout = { shape: shape.id, seed, fork: f.fork, merge: f.merge };
      if (f.ok) break found;
    }
  }
  const { fork, merge } = layout;
  const inZone = (i: number) => i >= fork && i <= merge;

  // Échelles / toboggans : jamais dans l'embranchement (ni vers lui).
  const special = new Map<number, Tile>();
  const used = new Set<number>([0, N - 1, ...PHOTO_TILES]);
  const free = (i: number) => i > 1 && i < N - 2 && !inZone(i) && ![...used].some((u) => Math.abs(u - i) < 2);
  const place = (type: 'raccourci' | 'toboggan', count: number) => {
    for (let k = 0, tries = 0; k < count && tries < 400; tries++) {
      const i = type === 'raccourci' ? ri(4, N - 14) : ri(14, N - 3);
      const to = type === 'raccourci' ? i + ri(6, 12) : i - ri(6, 13);
      if (!free(i) || to <= 1 || to >= N - 2 || inZone(to) || used.has(to) || special.has(to)) continue;
      special.set(i, { index: i, type, to });
      used.add(i);
      used.add(to);
      k++;
    }
  };
  place('raccourci', ri(SHORTCUTS.raccourci[0], SHORTCUTS.raccourci[1]));
  place('toboggan', ri(SHORTCUTS.toboggan[0], SHORTCUTS.toboggan[1]));

  const branchLen = merge - fork - 1;
  const slots = N - 2 - special.size - branchLen - PHOTO_TILES.length;
  const pool = buildPool(intensity, slots);

  const chill = shuffleBranch(CHILL_BRANCH.slice(0, branchLen));
  let best: TileType[] = [];
  let bestBad = Infinity;
  for (let attempt = 0; attempt < 400 && bestBad > 0; attempt++) {
    const order = shuffle([...pool]);
    const types: TileType[] = [];
    for (let i = 0; i < N; i++) {
      if (i === 0) types.push('start');
      else if (i === N - 1) types.push('finish');
      else if (PHOTO_TILES.includes(i)) types.push('photo');
      else if (i > fork && i < merge) types.push(chill[i - fork - 1]);
      else types.push(special.get(i)?.type ?? order.pop()!);
    }
    const b = badness(types, fork, merge, intensity);
    if (b < bestBad) [best, bestBad] = [types, b];
  }

  const board = best.map((type, index) => special.get(index) ?? { index, type });
  const alt = shuffleBranch(CRAZY_BRANCH.slice(0, branchLen)).map((type, k) => ({ index: fork + 1 + k, type }));
  return { board, alt, layout };
}
