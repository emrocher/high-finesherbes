/**
 * Plateau 3D « jardin » : un chemin de terre bordé de plants de weed, de bongs,
 * de joints géants et de feuilles. Les cases sont des pavés. Au milieu, le chemin
 * se sépare (Chill / Crazy) puis se rejoint. Échelles vertes = raccourcis,
 * traînées de fumée = toboggans. Forme + décor tirés par le serveur (view.layout).
 */
import { Billboard, Html, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { createElement, useEffect, useMemo, useRef, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as THREE from 'three';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import { DICE_ANIM_MS, JUMP_ANIM_MS, STEP_ANIM_MS } from '@shared/constants';
import { boardGeometry } from '@shared/layout';
import { TILE_INFO } from '@shared/tiles';
import type { BoardLayout, Lane, PublicPlayer, Tile } from '@shared/types';
import { playSignature, sfx } from '../../lib/sounds';
import { Pawn } from '../Pawn';
import { BigPlant, Decor, scatter } from './Decor';

const S = 1.55; // unités monde entre deux cases
const TOP = 0.16; // dessus des pavés

export interface Board3DProps {
  board: Tile[];
  alt: Tile[];
  layout: BoardLayout;
  players: PublicPlayer[];
  currentId: string | null;
  focusId?: string | null;
  sound?: boolean;
  soundFor?: string | null;
  className?: string;
}

// ───────────────────────── textures ─────────────────────────

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}


/** Texture de bruit (herbe, terre) répétable. */
function noiseTexture(base: string, dots: string[], density: number) {
  const t = canvasTex(256, 256, (c) => {
    c.fillStyle = base;
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < density; i++) {
      c.fillStyle = dots[i % dots.length];
      c.globalAlpha = 0.25 + Math.random() * 0.5;
      const r = Math.random() * 2.2 + 0.4;
      c.beginPath();
      c.arc(Math.random() * 256, Math.random() * 256, r, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Panneau en bois avec texte (départ, embranchement). */
function signTexture(lines: string[]) {
  return canvasTex(512, 256, (c) => {
    c.fillStyle = '#4a3423';
    c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 6; i++) {
      c.strokeStyle = 'rgba(0,0,0,0.25)';
      c.beginPath();
      c.moveTo(0, 30 + i * 40 + Math.random() * 10);
      c.bezierCurveTo(170, 20 + i * 40, 340, 50 + i * 40, 512, 30 + i * 40);
      c.stroke();
    }
    c.fillStyle = '#f2ecdf';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '700 92px "Cormorant Garamond", Georgia, serif';
    lines.forEach((l, i) => c.fillText(l, 256, 128 + (i - (lines.length - 1) / 2) * 96));
  });
}

/** Dessus d'une case : anneau couleur du type, pictogramme, numéro. */
function tileTexture(tile: Tile) {
  const info = TILE_INFO[tile.type];
  return canvasTex(256, 256, (c) => {
    // dalle de pierre sombre
    const g = c.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, '#20201d');
    g.addColorStop(1, '#0e0e0c');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.18)';
      c.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 3, 2 + Math.random() * 3);
    }
    c.strokeStyle = info.color;
    c.globalAlpha = tile.type === 'neutre' ? 0.3 : 0.95;
    c.lineWidth = tile.type === 'neutre' ? 4 : 9;
    c.beginPath();
    c.roundRect(18, 18, 220, 220, 26);
    c.stroke();
    c.globalAlpha = 1;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (/^[A-Z]$/.test(info.emoji)) {
      c.fillStyle = info.color;
      c.font = '700 150px "Cormorant Garamond", Georgia, serif';
      c.fillText(info.emoji, 128, 124);
    } else if (tile.type !== 'neutre') {
      if (tile.type !== 'photo') c.filter = 'grayscale(1) brightness(1.15)';
      c.font = `${info.emoji.length > 2 ? 70 : 108}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      c.fillText(info.emoji, 128, 128);
      c.filter = 'none';
    }
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.font = '600 26px Inter, sans-serif';
    c.textAlign = 'right';
    c.fillText(String(tile.index), 222, 216);
  });
}

/** Image du pion 2D (forme + couleur + accessoire) pour le billboard. */
function usePawnTexture(p: PublicPlayer) {
  const key = `${p.profile.shape}|${p.profile.color}|${p.profile.accessory}`;
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    let alive = true;
    const svg = renderToStaticMarkup(createElement(Pawn, { profile: p.profile, size: 256 })).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    const img = new Image();
    img.onload = () => {
      if (!alive) return;
      const t = canvasTex(256, 256, (c) => c.drawImage(img, 0, 0, 256, 256));
      setTex(t);
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return tex;
}

// ───────────────────────── géométrie ─────────────────────────

interface Geo {
  main: THREE.Vector3[]; // 60 cases (embranchement = chemin chill)
  alt: THREE.Vector3[]; // cases du chemin crazy
  fork: number;
  merge: number;
  mainCurve: THREE.CatmullRomCurve3;
  altCurve: THREE.CatmullRomCurve3;
  center: THREE.Vector3;
  size: { w: number; d: number };
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

const posAt = (g: Geo, i: number, lane: Lane | null) =>
  i > g.fork && i < g.merge && lane === 'crazy' ? g.alt[i - g.fork - 1] : g.main[Math.max(0, Math.min(g.main.length - 1, i))];

function useGeo(layout: BoardLayout, n: number): Geo {
  return useMemo(() => {
    const { main: m, alt: a } = boardGeometry(layout, n);
    const main = m.map((p) => new THREE.Vector3(p.x * S, 0, p.y * S));
    const alt = a.map((p) => new THREE.Vector3(p.x * S, 0, p.y * S));
    const d0 = main[0].clone().sub(main[1]).normalize();
    const dn = main[n - 1].clone().sub(main[n - 2]).normalize();
    const mainCurve = new THREE.CatmullRomCurve3(
      [main[0].clone().addScaledVector(d0, S * 0.7), ...main, main[n - 1].clone().addScaledVector(dn, S * 0.6)], false, 'centripetal');
    const altCurve = new THREE.CatmullRomCurve3([main[layout.fork], ...alt, main[layout.merge]], false, 'centripetal');
    const all = [...main, ...alt];
    const xs = all.map((t) => t.x);
    const zs = all.map((t) => t.z);
    const bounds = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
    return {
      main, alt, fork: layout.fork, merge: layout.merge, mainCurve, altCurve, bounds,
      center: new THREE.Vector3((bounds.minX + bounds.maxX) / 2, 0, (bounds.minZ + bounds.maxZ) / 2),
      size: { w: bounds.maxX - bounds.minX + S * 2.6, d: bounds.maxZ - bounds.minZ + S * 2.6 },
    };
  }, [layout.shape, layout.seed, layout.fork, layout.merge, n]);
}

// ───────────────────────── sol & chemin ─────────────────────────

function Ground({ geo, onClick }: { geo: Geo; onClick: () => void }) {
  const extent = Math.max(geo.size.w, geo.size.d);
  const tex = useMemo(() => {
    const t = noiseTexture('#0d1a10', ['#1b3a20', '#0a120b', '#24502b', '#13261a'], 2600);
    t.repeat.set(extent / 2.5, extent / 2.5);
    return t;
  }, [extent]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[geo.center.x, 0, geo.center.z]} receiveShadow onClick={onClick}>
      <circleGeometry args={[extent * 1.3, 64]} />
      <meshStandardMaterial map={tex} roughness={1} color="#9bb59f" />
    </mesh>
  );
}

/** Ruban de terre battue le long d'une courbe. */
function PathRibbon({ curve, width, color }: { curve: THREE.CatmullRomCurve3; width: number; color: string }) {
  const geo = useMemo(() => {
    const segs = Math.ceil(curve.getLength() * 6);
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const len = curve.getLength();
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      const side = new THREE.Vector3(-t.z, 0, t.x).normalize();
      const w = width * (0.92 + 0.08 * Math.sin(u * 47));
      for (const s of [-1, 1]) {
        pos.push(p.x + side.x * w * s, 0.025, p.z + side.z * w * s);
        uv.push((s + 1) / 2, (u * len) / 1.6);
      }
      if (i < segs) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, [curve, width]);
  const tex = useMemo(() => noiseTexture('#2a2118', ['#3d3124', '#1a140e', '#4a3c2c', '#5a5040'], 1800), []);
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial map={tex} color={color} roughness={1} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

// ───────────────────────── cases (pavés) ─────────────────────────

interface TileRef { tile: Tile; pos: THREE.Vector3; key: string }
interface Slab { top: THREE.BufferGeometry; sides: THREE.BufferGeometry; h: number }

const perp = (d: THREE.Vector3) => new THREE.Vector3(-d.z, 0, d.x).normalize();

/**
 * Dalles carrées collées les unes aux autres : chaque case va du milieu avec la
 * case précédente au milieu avec la suivante, sur toute la largeur du chemin.
 * En ligne droite ce sont des carrés, dans les virages des trapèzes (comme de vrais pavés).
 */
function buildSlabs(geo: Geo, tiles: TileRef[]): Map<string, Slab> {
  const all = tiles.map((t) => t.pos);
  const base = 0.47 * S; // demi-largeur ≈ demi-pas → cases presque carrées
  const seqs: { keys: (string | null)[]; pts: THREE.Vector3[]; lift: number }[] = [
    { keys: geo.main.map((_, i) => `m${i}`), pts: geo.main, lift: 0 },
    { keys: [null, ...geo.alt.map((_, k) => `c${geo.fork + 1 + k}`), null], pts: [geo.main[geo.fork], ...geo.alt, geo.main[geo.merge]], lift: 0.012 },
  ];
  const out = new Map<string, Slab>();
  for (const { keys, pts, lift } of seqs) {
    const n = pts.length;
    // demi-largeur max par case : ne jamais mordre sur une case voisine d'une autre rangée
    const hw = pts.map((p, j) => {
      let m = Infinity;
      for (const q of all) {
        if (q === p || q === pts[j - 1] || q === pts[j + 1]) continue;
        m = Math.min(m, q.distanceTo(p));
      }
      return Math.min(base, m / 2 - 0.05 * S);
    });
    // frontières entre cases (point milieu + direction perpendiculaire + demi-largeur commune)
    const bounds: { c: THREE.Vector3; n: THREE.Vector3; w: number }[] = [];
    for (let j = 0; j <= n; j++) {
      const a = pts[Math.max(0, j - 1)];
      const b = pts[Math.min(n - 1, j)];
      let c: THREE.Vector3;
      let d: THREE.Vector3;
      if (j === 0) { d = pts[1].clone().sub(pts[0]); c = pts[0].clone().addScaledVector(d, -0.5); }
      else if (j === n) { d = pts[n - 1].clone().sub(pts[n - 2]); c = pts[n - 1].clone().addScaledVector(d, 0.5); }
      else { d = b.clone().sub(a); c = a.clone().add(b).multiplyScalar(0.5); }
      bounds.push({ c, n: perp(d.normalize()), w: Math.min(hw[Math.max(0, j - 1)], hw[Math.min(n - 1, j)]) });
    }
    for (let j = 0; j < n; j++) {
      const key = keys[j];
      if (!key) continue;
      const center = pts[j];
      const b0 = bounds[j];
      const b1 = bounds[j + 1];
      const corner = (b: typeof b0, s: number) => b.c.clone().addScaledVector(b.n, b.w * s).sub(center);
      let quad = [corner(b0, -1), corner(b0, 1), corner(b1, 1), corner(b1, -1)];
      // joint fin entre les dalles
      quad = quad.map((v) => v.multiplyScalar(0.955));
      const h = TOP + lift;
      out.set(key, { ...slabGeometry(quad, h), h });
    }
  }
  return out;
}

/** Dessus (UV 0..1 pour la texture) + 4 côtés d'une dalle à 4 coins. */
function slabGeometry(q: THREE.Vector3[], h: number) {
  // orientation : on veut le dessus vers le haut
  const up = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).y > 0;
  const c = up ? q : [q[0], q[3], q[2], q[1]];
  const uv = up ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]];
  const top = new THREE.BufferGeometry();
  const tp: number[] = [];
  const tu: number[] = [];
  for (const i of [0, 1, 2, 0, 2, 3]) {
    tp.push(c[i].x, h + 0.001, c[i].z);
    tu.push(uv[i][0], uv[i][1]);
  }
  top.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3));
  top.setAttribute('uv', new THREE.Float32BufferAttribute(tu, 2));
  top.computeVertexNormals();
  const sp: number[] = [];
  for (let i = 0; i < 4; i++) {
    const a = c[i];
    const b = c[(i + 1) % 4];
    // quad vertical a→b, face vers l'extérieur
    sp.push(a.x, 0, a.z, b.x, h, b.z, a.x, h, a.z);
    sp.push(a.x, 0, a.z, b.x, 0, b.z, b.x, h, b.z);
  }
  const sides = new THREE.BufferGeometry();
  sides.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  sides.computeVertexNormals();
  return { top, sides };
}

function Tiles({ tiles, slabs, onPick, picked }: { tiles: TileRef[]; slabs: Map<string, Slab>; onPick: (k: string) => void; picked: string | null }) {
  const [fonts, setFonts] = useState(0);
  useEffect(() => { document.fonts?.ready.then(() => setFonts((f) => f + 1)); }, []);
  const tex = useMemo(() => tiles.map((t) => tileTexture(t.tile)), [tiles, fonts]);
  useEffect(() => () => tex.forEach((t) => t.dispose()), [tex]);
  const side = useMemo(() => new THREE.MeshStandardMaterial({ color: '#34322c', roughness: 0.9, side: THREE.DoubleSide }), []);
  return (
    <group>
      {tiles.map((t, i) => {
        const slab = slabs.get(t.key);
        if (!slab) return null;
        return (
          <group key={t.key} position={[t.pos.x, 0, t.pos.z]}
            onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onPick(t.key); }}
            onPointerOver={() => (document.body.style.cursor = 'pointer')}
            onPointerOut={() => (document.body.style.cursor = '')}>
            <mesh geometry={slab.sides} material={side} castShadow receiveShadow />
            <mesh geometry={slab.top} receiveShadow>
              <meshStandardMaterial map={tex[i]} roughness={0.7} emissive={picked === t.key ? '#1f8f5a' : '#000000'} emissiveIntensity={0.35} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

// ───────────────────────── panneaux ─────────────────────────

function Sign({ position, lines, rot = 0, h = 1.5 }: { position: THREE.Vector3; lines: string[]; rot?: number; h?: number }) {
  const tex = useMemo(() => signTexture(lines), [lines.join('|')]);
  return (
    <group position={position} rotation={[0, rot, 0]}>
      <mesh position={[0, h / 2, 0]} castShadow><cylinderGeometry args={[0.05, 0.06, h, 8]} /><meshStandardMaterial color="#3a2a1e" /></mesh>
      <mesh position={[0, h, 0.04]} castShadow>
        <boxGeometry args={[1.3, 0.62, 0.06]} />
        <meshStandardMaterial attach="material-0" color="#3a2a1e" />
        <meshStandardMaterial attach="material-1" color="#3a2a1e" />
        <meshStandardMaterial attach="material-2" color="#3a2a1e" />
        <meshStandardMaterial attach="material-3" color="#3a2a1e" />
        <meshStandardMaterial attach="material-4" map={tex} />
        <meshStandardMaterial attach="material-5" color="#3a2a1e" />
      </mesh>
    </group>
  );
}

/** Étiquette flottante au-dessus du milieu d'un chemin. */
function LaneLabel({ position, text, crazy }: { position: THREE.Vector3; text: string; crazy?: boolean }) {
  return (
    <Html position={[position.x, 1.1, position.z]} center distanceFactor={9} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
      <div className={`whitespace-nowrap rounded-full border px-3 py-1 font-serif text-lg ${crazy ? 'border-club-green bg-night-950/85 text-club-green' : 'border-white/30 bg-night-950/75 text-white/85'}`}>{text}</div>
    </Html>
  );
}

// ───────────────────────── échelles & toboggans ─────────────────────────

function arc(a: THREE.Vector3, b: THREE.Vector3, lift: number) {
  const mid = a.clone().add(b).multiplyScalar(0.5);
  mid.y += lift;
  return new THREE.QuadraticBezierCurve3(a, mid, b);
}

function Ladder({ from, to }: { from: THREE.Vector3; to: THREE.Vector3 }) {
  const parts = useMemo(() => {
    const a = from.clone().setY(TOP + 0.05);
    const b = to.clone().setY(TOP + 0.05);
    const lift = 1.1 + a.distanceTo(b) * 0.12;
    const side = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(0.2);
    const l = arc(a.clone().add(side), b.clone().add(side), lift);
    const r = arc(a.clone().sub(side), b.clone().sub(side), lift);
    const len = l.getLength();
    const rungs: { pos: THREE.Vector3; quat: THREE.Quaternion; len: number }[] = [];
    const n = Math.floor(len / 0.38);
    for (let i = 1; i < n; i++) {
      const pl = l.getPointAt(i / n);
      const pr = r.getPointAt(i / n);
      const dir = pr.clone().sub(pl);
      rungs.push({
        pos: pl.clone().add(pr).multiplyScalar(0.5),
        quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()),
        len: dir.length(),
      });
    }
    return { l: new THREE.TubeGeometry(l, 48, 0.04, 6), r: new THREE.TubeGeometry(r, 48, 0.04, 6), rungs };
  }, [from, to]);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3ccf86', roughness: 0.35, metalness: 0.4 }), []);
  return (
    <group>
      <mesh geometry={parts.l} material={mat} castShadow />
      <mesh geometry={parts.r} material={mat} castShadow />
      {parts.rungs.map((g, i) => (
        <mesh key={i} position={g.pos} quaternion={g.quat} material={mat}>
          <cylinderGeometry args={[0.028, 0.028, g.len, 6]} />
        </mesh>
      ))}
    </group>
  );
}

/** Toboggan = traînée de fumée qui fait redescendre. */
function SmokeSlide({ from, to }: { from: THREE.Vector3; to: THREE.Vector3 }) {
  const { tube, puffs } = useMemo(() => {
    const a = from.clone().setY(TOP + 0.15);
    const b = to.clone().setY(TOP + 0.1);
    const c = arc(a, b, 1.2 + a.distanceTo(b) * 0.08);
    const puffs = Array.from({ length: 9 }, (_, i) => ({ p: c.getPointAt((i + 0.5) / 9), r: 0.16 + ((i * 7) % 5) * 0.03 }));
    return { tube: new THREE.TubeGeometry(c, 60, 0.09, 8), puffs };
  }, [from, to]);
  return (
    <group>
      <mesh geometry={tube}><meshStandardMaterial color="#d9d9d9" transparent opacity={0.35} depthWrite={false} /></mesh>
      {puffs.map((p, i) => (
        <mesh key={i} position={p.p}><sphereGeometry args={[p.r, 12, 10]} /><meshStandardMaterial color="#efefef" transparent opacity={0.28} depthWrite={false} roughness={1} /></mesh>
      ))}
      <mesh position={to.clone().setY(TOP + 0.2)}><sphereGeometry args={[0.3, 14, 12]} /><meshStandardMaterial color="#efefef" transparent opacity={0.22} depthWrite={false} /></mesh>
    </group>
  );
}

// ───────────────────────── pions ─────────────────────────

interface Seg { t0: number; t1: number; a: number; b: number; h: number }
interface Anim { segs: Seg[]; rest: number }

const pawnProfile = [
  [0, 0], [0.3, 0], [0.31, 0.05], [0.24, 0.09], [0.15, 0.2], [0.12, 0.34], [0.19, 0.38], [0.2, 0.42], [0.1, 0.46], [0, 0.46],
].map(([x, y]) => new THREE.Vector2(x, y));

function PawnPiece({ p, isCurrent, groupRef, label }: { p: PublicPlayer; isCurrent: boolean; groupRef: (g: THREE.Group | null) => void; label: boolean }) {
  const tex = usePawnTexture(p);
  return (
    <group ref={groupRef}>
      <mesh castShadow>
        <latheGeometry args={[pawnProfile, 28]} />
        <meshStandardMaterial color={p.profile.color} roughness={0.35} metalness={0.1} transparent opacity={p.connected ? 1 : 0.4} />
      </mesh>
      {isCurrent && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[0.38, 0.46, 40]} />
          <meshBasicMaterial color="#3ccf86" />
        </mesh>
      )}
      <Billboard position={[0, 0.98, 0]}>
        {tex && (
          <mesh>
            <planeGeometry args={[1.05, 1.05]} />
            <meshBasicMaterial map={tex} transparent alphaTest={0.05} opacity={p.connected ? 1 : 0.45} />
          </mesh>
        )}
      </Billboard>
      {label && <Html position={[0, 1.62, 0]} center distanceFactor={7} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <div className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-[13px] font-medium ${isCurrent ? 'border-club-green bg-night-950 text-club-green' : 'border-night-600 bg-night-950/80 text-white/80'}`}>
          {p.jailed && '🔒 '}{p.silenced && '😶 '}{p.profile.name}
        </div>
      </Html>}
    </group>
  );
}

function Pawns({ players, geo, currentId, sound, soundFor, posOut, focused }: {
  players: PublicPlayer[]; geo: Geo; currentId: string | null; sound: boolean; soundFor?: string | null; focused: boolean;
  posOut: React.MutableRefObject<Record<string, THREE.Vector3>>;
}) {
  const anims = useRef<Record<string, Anim>>({});
  const handled = useRef<Record<string, number>>({});
  const groups = useRef<Record<string, THREE.Group | null>>({});
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    const now = performance.now();
    for (const p of players) {
      const moveId = p.move?.id ?? 0;
      if (handled.current[p.id] === undefined) {
        handled.current[p.id] = moveId;
        anims.current[p.id] = { segs: [], rest: p.position };
        continue;
      }
      if (p.move && moveId !== handled.current[p.id]) {
        handled.current[p.id] = moveId;
        const { path, jump, afterDice } = p.move;
        const start = now + (afterDice ? DICE_ANIM_MS : 0);
        const segs: Seg[] = jump
          ? [{ t0: start, t1: start + JUMP_ANIM_MS, a: path[0], b: path[path.length - 1], h: 2.6 }]
          : path.slice(1).map((b, i) => ({ t0: start + i * STEP_ANIM_MS, t1: start + (i + 1) * STEP_ANIM_MS, a: path[i], b, h: 0.55 }));
        anims.current[p.id] = { segs, rest: path[path.length - 1] };
        const withSound = sound && (!soundFor || soundFor === p.id);
        const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
        if (withSound && path[path.length - 1] > path[0]) at(start - now, () => playSignature(p.profile.sound));
        if (withSound && !jump) segs.forEach((s) => at(s.t1 - now, () => sfx.step()));
      } else {
        const a = anims.current[p.id];
        const busy = a?.segs.length && a.segs[a.segs.length - 1].t1 > now;
        if (!busy) anims.current[p.id] = { segs: [], rest: p.position };
      }
    }
  }, [players, sound, soundFor]);

  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const now = performance.now();
    const where: Record<string, { a: number; b: number; k: number; h: number }> = {};
    for (const p of players) {
      const an = anims.current[p.id] ?? { segs: [], rest: p.position };
      const seg = an.segs.find((s) => now >= s.t0 && now < s.t1);
      if (seg) where[p.id] = { a: seg.a, b: seg.b, k: (now - seg.t0) / (seg.t1 - seg.t0), h: seg.h };
      else if (an.segs.length && now < an.segs[0].t0) where[p.id] = { a: an.segs[0].a, b: an.segs[0].a, k: 0, h: 0 };
      else where[p.id] = { a: an.rest, b: an.rest, k: 0, h: 0 };
    }
    // regroupement par case réelle (chemin compris) pour décaler les pions
    const byTile = new Map<string, string[]>();
    const keyOf = (p: PublicPlayer, i: number) => (i > geo.fork && i < geo.merge && p.lane === 'crazy' ? `c${i}` : `m${i}`);
    for (const p of players) {
      const w = where[p.id];
      const k = keyOf(p, w.k > 0.5 ? w.b : w.a);
      byTile.set(k, [...(byTile.get(k) ?? []), p.id]);
    }
    for (const p of players) {
      const g = groups.current[p.id];
      if (!g) continue;
      const w = where[p.id];
      const A = posAt(geo, w.a, p.lane);
      const B = posAt(geo, w.b, p.lane);
      const e = w.k < 0.5 ? 2 * w.k * w.k : 1 - Math.pow(-2 * w.k + 2, 2) / 2;
      tmp.lerpVectors(A, B, e);
      const grp = byTile.get(keyOf(p, w.k > 0.5 ? w.b : w.a)) ?? [p.id];
      if (grp.length > 1) {
        const ang = (grp.indexOf(p.id) / grp.length) * Math.PI * 2;
        tmp.x += Math.cos(ang) * 0.34;
        tmp.z += Math.sin(ang) * 0.34;
      }
      tmp.y = TOP + Math.sin(Math.PI * w.k) * w.h;
      g.position.lerp(tmp, w.h ? 1 : 0.25);
      const sq = w.h ? 1 + Math.sin(Math.PI * w.k) * 0.12 : 1;
      g.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      (posOut.current[p.id] ??= new THREE.Vector3()).copy(g.position);
    }
  });

  return (
    <>
      {players.map((p) => (
        <PawnPiece key={p.id} p={p} isCurrent={p.id === currentId} label={!focused || p.id === currentId} groupRef={(g) => { groups.current[p.id] = g; }} />
      ))}
    </>
  );
}

// ───────────────────────── caméra ─────────────────────────

function CameraRig({ geo, focusId, pawnPos }: { geo: Geo; focusId?: string | null; pawnPos: React.MutableRefObject<Record<string, THREE.Vector3>> }) {
  const { camera, size, controls } = useThree() as unknown as { camera: THREE.PerspectiveCamera; size: { width: number; height: number }; controls: OrbitImpl | null };
  const lastUser = useRef(0);
  const first = useRef(true);
  const tilt = 0.95; // ~54° au-dessus de l'horizon

  useEffect(() => {
    if (!controls) return;
    const onStart = () => { lastUser.current = performance.now(); };
    controls.addEventListener('start', onStart);
    controls.addEventListener('change', () => { if (performance.now() - lastUser.current < 200) lastUser.current = performance.now(); });
    return () => controls.removeEventListener('start', onStart);
  }, [controls]);

  // Tout plateau visible : distance calculée selon la taille et le cadrage.
  const overview = useMemo(() => {
    const aspect = size.width / Math.max(1, size.height);
    const vfov = (camera.fov * Math.PI) / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const dW = geo.size.w / 2 / Math.tan(hfov / 2);
    const dH = (geo.size.d * Math.sin(tilt) * 0.95 + 1.6) / 2 / Math.tan(vfov / 2);
    return Math.max(dW, dH) * 1.04 + geo.size.d * Math.cos(tilt) * 0.35;
  }, [geo, size, camera.fov]);

  const target = useMemo(() => new THREE.Vector3(), []);
  const want = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    if (!controls) return;
    const idle = performance.now() - lastUser.current > 7000;
    if (!idle && !first.current) return;
    const focus = focusId ? pawnPos.current[focusId] : null;
    let dist: number;
    if (focus) {
      target.set(focus.x, TOP, focus.z);
      dist = Math.min(9, overview);
    } else {
      target.copy(geo.center);
      dist = overview;
    }
    want.set(target.x, target.y + Math.sin(tilt) * dist, target.z + Math.cos(tilt) * dist);
    const k = first.current ? 1 : 1 - Math.exp(-dt * 2.5);
    controls.target.lerp(target, k);
    camera.position.lerp(want, k);
    controls.update();
    first.current = false;
  });
  return null;
}

// ───────────────────────── scène ─────────────────────────

function Scene({ board, alt, layout, players, currentId, focusId, sound = false, soundFor }: Board3DProps) {
  const geo = useGeo(layout, board.length);
  const pawnPos = useRef<Record<string, THREE.Vector3>>({});
  const [picked, setPicked] = useState<string | null>(null);
  const extent = Math.max(geo.size.w, geo.size.d);

  const tiles = useMemo<TileRef[]>(() => [
    ...board.map((tile, i) => ({ tile, pos: geo.main[i], key: `m${i}` })),
    ...alt.map((tile, k) => ({ tile, pos: geo.alt[k], key: `c${tile.index}` })),
  ], [board, alt, geo]);
  const slabs = useMemo(() => buildSlabs(geo, tiles), [geo, tiles]);
  const pickedTile = tiles.find((t) => t.key === picked);

  const decor = useMemo(() => {
    const avoid: THREE.Vector3[] = [];
    for (const c of [geo.mainCurve, geo.altCurve]) {
      const n = Math.ceil(c.getLength() / 0.5);
      for (let i = 0; i <= n; i++) avoid.push(c.getPointAt(i / n));
    }
    return scatter(layout.seed, avoid, geo.bounds);
  }, [geo, layout.seed]);

  // Panneaux : départ, embranchement, étiquettes des chemins
  const forkPos = geo.main[geo.fork];
  const forkDir = geo.main[geo.fork + 1].clone().add(geo.alt[0]).multiplyScalar(0.5).sub(forkPos).normalize();
  const signAt = forkPos.clone().addScaledVector(forkDir, -0.2).add(new THREE.Vector3(-forkDir.z, 0, forkDir.x).multiplyScalar(1.05));
  const mid = Math.floor((geo.merge - geo.fork - 1) / 2);
  const chillMid = geo.main[geo.fork + 1 + mid];
  const crazyMid = geo.alt[mid];
  const startDir = geo.main[0].clone().sub(geo.main[1]).normalize();
  const finish = geo.main[geo.main.length - 1];
  const finDir = finish.clone().sub(geo.main[geo.main.length - 2]).normalize();

  return (
    <>
      <color attach="background" args={['#050505']} />
      <fog attach="fog" args={['#050505', extent * 1.5, extent * 3]} />
      <hemisphereLight args={['#e6fff0', '#0b140d', 0.6]} />
      <directionalLight position={[geo.center.x - extent * 0.3, extent * 0.9, geo.center.z + extent * 0.5]} intensity={1.7} castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}
        shadow-camera-left={-extent} shadow-camera-right={extent} shadow-camera-top={extent} shadow-camera-bottom={-extent} shadow-camera-far={extent * 4} />
      <pointLight position={[finish.x, 3.5, finish.z]} intensity={8} distance={10} color="#3ccf86" />

      <Ground geo={geo} onClick={() => setPicked(null)} />
      <PathRibbon curve={geo.mainCurve} width={0.84} color="#b9a78f" />
      <PathRibbon curve={geo.altCurve} width={0.8} color="#8fbf9a" />
      <Decor items={decor} />
      <BigPlant position={[finish.x + finDir.x * 1.5, 0, finish.z + finDir.z * 1.5]} />

      <Tiles tiles={tiles} slabs={slabs} onPick={(k) => setPicked((p) => (p === k ? null : k))} picked={picked} />
      <Sign position={geo.main[0].clone().addScaledVector(startDir, 1.1).add(new THREE.Vector3(-startDir.z, 0, startDir.x).multiplyScalar(0.9))} lines={['Départ']} />
      <Sign position={signAt} lines={['← Chill', 'Crazy →']} rot={0} h={1.6} />
      <LaneLabel position={chillMid} text="🌱 Chemin Chill" />
      <LaneLabel position={crazyMid} text="🔥 Chemin Crazy" crazy />

      {board.filter((t) => t.to !== undefined).map((t) => (t.to! > t.index
        ? <Ladder key={`l${t.index}`} from={geo.main[t.index]} to={geo.main[t.to!]} />
        : <SmokeSlide key={`s${t.index}`} from={geo.main[t.index]} to={geo.main[t.to!]} />))}
      <Pawns players={players} geo={geo} currentId={currentId} sound={sound} soundFor={soundFor} posOut={pawnPos} focused={!!focusId} />

      {pickedTile && (
        <Html position={[pickedTile.pos.x, TOP + 0.4, pickedTile.pos.z]} center zIndexRange={[20, 10]}>
          <div className="w-52 -translate-y-14 rounded-xl border border-night-600 bg-night-950/95 p-3 text-center shadow-xl">
            <p className="text-[10px] uppercase tracking-[0.25em] text-club-green">
              Case {pickedTile.tile.index}{pickedTile.key.startsWith('c') ? ' · chemin Crazy' : pickedTile.tile.index > geo.fork && pickedTile.tile.index < geo.merge ? ' · chemin Chill' : ''}
            </p>
            <p className="mt-1 font-serif text-xl text-white">{TILE_INFO[pickedTile.tile.type].label}</p>
            <p className="mt-1 text-xs leading-snug text-white/60">
              {TILE_INFO[pickedTile.tile.type].short}
              {pickedTile.tile.to !== undefined && ` → case ${pickedTile.tile.to}`}
            </p>
          </div>
        </Html>
      )}

      <OrbitControls makeDefault enableDamping dampingFactor={0.12} maxPolarAngle={1.32} minDistance={3}
        maxDistance={extent * 3} target={geo.center} />
      <CameraRig geo={geo} focusId={focusId} pawnPos={pawnPos} />
    </>
  );
}

export default function Board3D(props: Board3DProps) {
  return (
    <div className={props.className} style={{ touchAction: 'none' }}>
      <Canvas shadows dpr={[1, 2]} camera={{ fov: 38, near: 0.1, far: 400, position: [0, 20, 20] }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onPointerMissed={() => (document.body.style.cursor = '')}>
        <Scene {...props} />
      </Canvas>
    </div>
  );
}
