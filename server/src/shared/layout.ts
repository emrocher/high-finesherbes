/**
 * Forme du plateau (partagée client/serveur, sans dépendance).
 * Le serveur tire `{ shape, seed }` à chaque partie ; le client en déduit
 * la position de chaque case. Les points sont normalisés : 1 unité = l'écart
 * entre deux cases, centrés sur l'origine. `y` = profondeur (vers le joueur).
 */
import type { BoardLayout, BoardShape } from './types.js';

export const BOARD_SHAPES: { id: BoardShape; label: string }[] = [
  { id: 'serpentin', label: 'Le serpentin' },
  { id: 'colonnes', label: 'Les lacets' },
  { id: 'spirale', label: 'Le serpent enroulé' },
  { id: 'boucle', label: 'La fleur' },
  { id: 'carre', label: 'Le losange' },
  { id: 'double', label: 'La double spirale' },
];

export interface Pt { x: number; y: number }

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lacets : `rows` rangées ondulées reliées par des demi-cercles. */
function laces(rows: number, len: number, gap: number, wave: number, waves: number): Pt[] {
  const out: Pt[] = [];
  for (let r = 0; r < rows; r++) {
    const ltr = r % 2 === 0;
    const y0 = r * gap;
    for (let i = 0; i <= 120; i++) {
      const t = i / 120;
      const x = (ltr ? t : 1 - t) * len;
      out.push({ x, y: y0 + wave * Math.sin(waves * Math.PI * t) * (ltr ? 1 : -1) });
    }
    if (r < rows - 1) {
      // demi-cercle vers la rangée suivante, côté droit si on allait à droite
      const cx = ltr ? len : 0;
      const cy = y0 + gap / 2;
      for (let i = 1; i < 40; i++) {
        const a = -Math.PI / 2 + (Math.PI * i) / 40;
        out.push({ x: cx + (ltr ? 1 : -1) * Math.cos(a) * (gap / 2), y: cy + Math.sin(a) * (gap / 2) });
      }
    }
  }
  return out;
}

function spiral(r: () => number): Pt[] {
  const r0 = 1.7;
  const b = 2.05 / (2 * Math.PI);
  const theta = 15.2;
  const stretch = 1.15 + r() * 0.25;
  const dir = r() < 0.5 ? 1 : -1;
  const rot = r() * Math.PI * 2;
  const out: Pt[] = [];
  // de l'extérieur (départ, queue) vers le centre (arrivée, tête)
  for (let i = 0; i <= 900; i++) {
    const th = theta * (1 - i / 900);
    const rad = r0 + b * th;
    const a = dir * th + rot;
    out.push({ x: Math.cos(a) * rad * stretch, y: Math.sin(a) * rad });
  }
  return out;
}

/** Fleur : une boucle à grands pétales, ouverte entre le départ et l'arrivée. */
function flower(r: () => number): Pt[] {
  const petals = 3 + Math.floor(r() * 2);
  const depth = 0.42 + r() * 0.1;
  const gap = 0.06;
  const rot = r() * Math.PI * 2;
  const out: Pt[] = [];
  for (let i = 0; i <= 1600; i++) {
    const a = rot + Math.PI * 2 * (gap / 2 + (1 - gap) * (i / 1600));
    const k = 1 + depth * Math.cos(petals * (a - rot));
    out.push({ x: Math.cos(a) * k, y: Math.sin(a) * k });
  }
  return out;
}

/** Spirale carrée (coins arrondis) : de l'extérieur vers le centre. */
function squareSpiral(r: () => number): Pt[] {
  const r0 = 1.6;
  const b = 2.05 / (2 * Math.PI);
  const theta = 13.2;
  const dir = r() < 0.5 ? 1 : -1;
  const rot = Math.floor(r() * 4) * (Math.PI / 2);
  const p = 0.55; // < 1 : forme carrée
  const out: Pt[] = [];
  for (let i = 0; i <= 1400; i++) {
    const th = theta * (1 - i / 1400);
    const rad = r0 + b * th;
    const a = dir * th + rot;
    const c = Math.cos(a);
    const s = Math.sin(a);
    // superellipse : |x|^(2/p) + |y|^(2/p) = rad (rayon vers l'extérieur ≥ cercle → anneaux jamais plus serrés)
    const n = (Math.abs(c) ** (2 / (1 + p)) + Math.abs(s) ** (2 / (1 + p))) ** ((1 + p) / 2) || 1;
    out.push({ x: (c / n) * rad, y: (s / n) * rad });
  }
  return out;
}

/**
 * Double spirale (en S) : on part du centre d'une spirale, on en sort, et on
 * s'enroule dans la seconde jusqu'à l'arrivée. Les deux moitiés sont symétriques
 * par rapport au point de jonction (origine), donc le tracé est continu.
 */
function doubleSpiral(r: () => number): Pt[] {
  const r0 = 1.7;
  const b = 2.05 / (2 * Math.PI);
  const turns = 9.1 + r() * 0.8;
  const c = r0 + b * turns;
  const half: Pt[] = [];
  for (let i = 0; i <= 700; i++) {
    const phi = (turns * i) / 700;
    const rad = r0 + b * phi;
    half.push({ x: -c + rad * Math.cos(phi - turns), y: rad * Math.sin(phi - turns) });
  }
  // seconde moitié : symétrie centrale de la première, parcourue à l'envers
  const second = [...half].reverse().map((q) => ({ x: -q.x, y: -q.y }));
  const tilt = r() * Math.PI;
  return [...half, ...second.slice(1)].map((q) => ({
    x: q.x * Math.cos(tilt) - q.y * Math.sin(tilt),
    y: q.x * Math.sin(tilt) + q.y * Math.cos(tilt),
  }));
}

/** Ré-échantillonne une polyligne en `n` points équidistants. */
function resample(poly: Pt[], n: number): Pt[] {
  const acc = [0];
  for (let i = 1; i < poly.length; i++) acc.push(acc[i - 1] + Math.hypot(poly[i].x - poly[i - 1].x, poly[i].y - poly[i - 1].y));
  const L = acc[acc.length - 1];
  const out: Pt[] = [];
  let j = 1;
  for (let k = 0; k < n; k++) {
    const d = (L * k) / (n - 1);
    while (j < acc.length - 1 && acc[j] < d) j++;
    const t = (d - acc[j - 1]) / (acc[j] - acc[j - 1] || 1);
    out.push({ x: poly[j - 1].x + (poly[j].x - poly[j - 1].x) * t, y: poly[j - 1].y + (poly[j].y - poly[j - 1].y) * t });
  }
  return out;
}

const cache = new Map<string, Pt[]>();

/** Tracé de base (sans embranchement). */
export function layoutPoints(layout: Pick<BoardLayout, 'shape' | 'seed'>, n: number): Pt[] {
  const key = `${layout.shape}:${layout.seed}:${n}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const r = rng(layout.seed);
  let poly: Pt[];
  if (layout.shape === 'spirale') poly = spiral(r);
  else if (layout.shape === 'boucle') poly = flower(r);
  else if (layout.shape === 'carre') poly = squareSpiral(r);
  else if (layout.shape === 'double') poly = doubleSpiral(r);
  else {
    const vertical = layout.shape === 'colonnes';
    // Rangées assez longues pour que l'embranchement (12 cases) tienne en ligne droite.
    const rows = 4;
    const len = 12.6;
    const waves = 1 + Math.floor(r() * 3);
    const wave = 0.1 + r() * 0.35;
    poly = laces(rows, len, 2.05, wave, waves);
    if (vertical) poly = poly.map((p) => ({ x: p.y, y: -p.x }));
    // départ en bas de l'écran
    else poly = poly.map((p) => ({ x: p.x, y: -p.y }));
  }
  if (r() < 0.5) poly = poly.map((p) => ({ x: -p.x, y: p.y })); // miroir
  let pts = resample(poly, n);
  const step = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  pts = pts.map((p) => ({ x: (p.x - cx) / step, y: (p.y - cy) / step }));
  cache.set(key, pts);
  return pts;
}

export function layoutBounds(pts: Pt[]) {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

// ───────────────────────── Embranchement ─────────────────────────

/** Longueur de l'embranchement en cases (fork → merge). */
export const BRANCH_SPAN = 12;
const LANE_OFFSET = [0.62, 0.52, 0.44];

function normalAt(pts: Pt[], i: number): Pt {
  const a = pts[Math.max(0, i - 1)];
  const b = pts[Math.min(pts.length - 1, i + 1)];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = Math.hypot(dx, dy) || 1;
  return { x: -dy / l, y: dx / l };
}

/** Points des deux chemins entre fork et merge (chill d'un côté, crazy de l'autre). */
function lanes(pts: Pt[], fork: number, merge: number, off: number) {
  const chill: Pt[] = [];
  const crazy: Pt[] = [];
  for (let i = fork + 1; i < merge; i++) {
    const t = (i - fork) / (merge - fork);
    const k = off * Math.min(1, 2.6 * Math.sin(Math.PI * t));
    const n = normalAt(pts, i);
    chill.push({ x: pts[i].x + n.x * k, y: pts[i].y + n.y * k });
    crazy.push({ x: pts[i].x - n.x * k, y: pts[i].y - n.y * k });
  }
  return { chill, crazy };
}

/** Plus petite distance entre une case des chemins et une autre case (≥ 0.78 = lisible). */
export function clearance(pts: Pt[], fork: number, merge: number, off: number): number {
  const { chill, crazy } = lanes(pts, fork, merge, off);
  const lanePts = [...chill, ...crazy];
  const others = [...pts.slice(0, fork + 1), ...pts.slice(merge)];
  let min = Infinity;
  const d = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
  for (const p of lanePts) for (const o of others) min = Math.min(min, d(p, o) + (o === pts[fork] || o === pts[merge] ? 0.2 : 0));
  for (let i = 0; i < chill.length; i++) min = Math.min(min, d(chill[i], crazy[i]));
  for (const L of [chill, crazy]) for (let i = 1; i < L.length; i++) min = Math.min(min, d(L[i], L[i - 1]));
  return min;
}

/** Longueurs d'embranchement essayées (de la plus longue à la plus courte). */
const SPANS = [BRANCH_SPAN, 11, 10];

/** Choisit où placer l'embranchement (vers le milieu, là où les deux chemins ont la place). */
export function chooseFork(layout: Pick<BoardLayout, 'shape' | 'seed'>, n: number): { fork: number; merge: number; ok: boolean } {
  const pts = layoutPoints(layout, n);
  const starts = Array.from({ length: 25 }, (_, i) => 12 + i).sort((a, b) => Math.abs(a - 23) - Math.abs(b - 23));
  for (const span of SPANS) {
    for (const off of LANE_OFFSET) {
      for (const f of starts) {
        if (f + span > n - 8) continue;
        if (clearance(pts, f, f + span, off) >= 0.78) return { fork: f, merge: f + span, ok: true };
      }
    }
  }
  return { fork: 23, merge: 23 + BRANCH_SPAN, ok: false };
}

/** Géométrie complète : `main` (60 cases, embranchement = chemin chill) + `alt` (chemin crazy). */
export function boardGeometry(layout: BoardLayout, n: number): { main: Pt[]; alt: Pt[] } {
  const pts = layoutPoints(layout, n);
  const off = LANE_OFFSET.find((o) => clearance(pts, layout.fork, layout.merge, o) >= 0.78) ?? LANE_OFFSET[LANE_OFFSET.length - 1];
  const { chill, crazy } = lanes(pts, layout.fork, layout.merge, off);
  const main = pts.map((p, i) => (i > layout.fork && i < layout.merge ? chill[i - layout.fork - 1] : p));
  return { main, alt: crazy };
}

/** Index dans l'embranchement ? */
export const inBranch = (layout: BoardLayout, i: number) => i > layout.fork && i < layout.merge;
