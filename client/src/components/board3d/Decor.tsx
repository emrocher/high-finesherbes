/**
 * Décor du jardin autour du chemin : plants de weed, bongs, joints géants,
 * briquets et feuilles tombées. Placement pseudo-aléatoire selon la graine
 * du plateau → identique sur tous les écrans, différent à chaque partie.
 */
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from '@shared/layout';

// ───────────────────────── géométries ─────────────────────────

/** Foliole dentelée (pointe vers +Y). */
function leafletShape(len: number, wid: number) {
  const s = new THREE.Shape();
  const teeth = 9;
  s.moveTo(0, 0);
  const side = (dir: 1 | -1) => {
    const pts: [number, number][] = [];
    for (let i = 1; i <= teeth * 2; i++) {
      const t = i / (teeth * 2);
      const w = wid * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.9) * (i % 2 ? 1 : 0.72);
      pts.push([dir * w, len * t]);
    }
    return pts;
  };
  for (const [x, y] of side(1)) s.lineTo(x, y);
  s.lineTo(0, len);
  for (const [x, y] of side(-1).reverse()) s.lineTo(x, y);
  s.lineTo(0, 0);
  return s;
}

/** Feuille de cannabis à 7 folioles, à plat dans le plan XY (base à l'origine). */
function fanLeafGeometry(size = 1): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const angles = [-78, -52, -26, 0, 26, 52, 78];
  const lens = [0.42, 0.68, 0.9, 1, 0.9, 0.68, 0.42];
  angles.forEach((a, i) => {
    const g = new THREE.ShapeGeometry(leafletShape(lens[i] * size, 0.09 * size), 1);
    g.rotateZ((-a * Math.PI) / 180);
    parts.push(g);
  });
  const stem = new THREE.PlaneGeometry(0.03 * size, 0.35 * size);
  stem.translate(0, -0.17 * size, 0);
  parts.push(stem);
  const merged = mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
  merged.computeVertexNormals();
  return merged;
}

/** Plant complet : feuilles (une géométrie) + tige et têtes (une autre). */
function plantGeometries() {
  const fan = fanLeafGeometry(0.62);
  const leaves: THREE.BufferGeometry[] = [];
  // Étages de grandes feuilles presque à plat, chaque étage tourné (port en étoile du cannabis).
  const tiers = [0.45, 0.85, 1.22];
  tiers.forEach((h, ti) => {
    const n = 3;
    const scale = 1.15 - ti * 0.22;
    for (let k = 0; k < n; k++) {
      const g = fan.clone();
      g.scale(scale, scale, scale);
      g.translate(0, 0.12, 0); // décolle la feuille de la tige
      g.rotateX(-Math.PI / 2 + 0.32); // presque horizontale, légèrement relevée
      g.rotateY((k / n) * Math.PI * 2 + ti * 1.05);
      g.translate(0, h, 0);
      leaves.push(g);
    }
  });
  // petites feuilles au sommet
  for (let k = 0; k < 4; k++) {
    const g = fan.clone();
    g.scale(0.45, 0.45, 0.45);
    g.rotateX(-Math.PI / 2 + 0.9);
    g.rotateY((k / 4) * Math.PI * 2 + 0.4);
    g.translate(0, 1.5, 0);
    leaves.push(g);
  }
  const stem = new THREE.CylinderGeometry(0.025, 0.055, 1.6, 6).toNonIndexed();
  stem.translate(0, 0.8, 0);
  const cola = new THREE.ConeGeometry(0.11, 0.36, 7).toNonIndexed();
  cola.translate(0, 1.66, 0);
  const buds: THREE.BufferGeometry[] = [stem, cola];
  for (let k = 0; k < 4; k++) {
    const b = new THREE.IcosahedronGeometry(0.07, 0).toNonIndexed();
    b.translate(Math.cos(k * 1.7) * 0.1, 1.05 + k * 0.13, Math.sin(k * 1.7) * 0.1);
    buds.push(b);
  }
  return {
    leaves: mergeGeometries(leaves)!,
    wood: mergeGeometries(buds.map((g) => { g.deleteAttribute('uv'); return g; }))!,
  };
}

// ───────────────────────── placement ─────────────────────────

type Kind = 'plant' | 'leaf' | 'bong' | 'joint' | 'lighter' | 'grinder';
interface Item { kind: Kind; x: number; z: number; rot: number; s: number; tint: number }

export function scatter(seed: number, avoid: THREE.Vector3[], bounds: { minX: number; maxX: number; minZ: number; maxZ: number }): Item[] {
  const r = rng(seed ^ 0x5eed);
  const items: Item[] = [];
  const limits: Record<Kind, number> = { plant: 34, leaf: 60, bong: 8, joint: 9, lighter: 5, grinder: 4 };
  const count: Record<Kind, number> = { plant: 0, leaf: 0, bong: 0, joint: 0, lighter: 0, grinder: 0 };
  const near = (x: number, z: number) => {
    let m = Infinity;
    for (const p of avoid) m = Math.min(m, Math.hypot(p.x - x, p.z - z));
    return m;
  };
  const taken: { x: number; z: number; rad: number }[] = [];
  const free = (x: number, z: number, rad: number) => taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.rad + rad);
  const step = 0.9;
  for (let x = bounds.minX - 3; x <= bounds.maxX + 3; x += step) {
    for (let z = bounds.minZ - 3; z <= bounds.maxZ + 3; z += step) {
      const jx = x + (r() - 0.5) * step;
      const jz = z + (r() - 0.5) * step;
      const d = near(jx, jz);
      if (d < 1.25) continue; // pas sur le chemin
      const roll = r();
      let kind: Kind;
      if (d < 2.2) kind = roll < 0.42 ? 'leaf' : roll < 0.7 ? 'plant' : roll < 0.8 ? 'joint' : roll < 0.88 ? 'bong' : roll < 0.94 ? 'lighter' : 'grinder';
      else if (d < 4.5) kind = roll < 0.55 ? 'plant' : roll < 0.8 ? 'leaf' : roll < 0.9 ? 'bong' : 'joint';
      else if (roll < 0.35) kind = 'plant';
      else continue;
      if (count[kind] >= limits[kind]) continue;
      const rad = kind === 'plant' ? 0.75 : kind === 'bong' ? 0.6 : kind === 'joint' ? 0.8 : 0.3;
      if (!free(jx, jz, rad)) continue;
      if (r() > (kind === 'leaf' ? 0.5 : 0.62)) continue;
      taken.push({ x: jx, z: jz, rad });
      count[kind]++;
      items.push({ kind, x: jx, z: jz, rot: r() * Math.PI * 2, s: 0.75 + r() * 0.55, tint: r() });
    }
  }
  return items;
}

// ───────────────────────── rendu ─────────────────────────

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);

function Instanced({ geo, mat, items, place, shadows = true }: {
  geo: THREE.BufferGeometry; mat: THREE.Material; items: Item[];
  place: (it: Item, m: THREE.Matrix4, c: THREE.Color) => void; shadows?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const c = new THREE.Color();
    items.forEach((it, i) => {
      place(it, tmpM, c);
      mesh.setMatrixAt(i, tmpM);
      mesh.setColorAt(i, c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items, place]);
  if (!items.length) return null;
  return <instancedMesh ref={ref} args={[geo, mat, items.length]} castShadow={shadows} receiveShadow />;
}

function Bong({ it }: { it: Item }) {
  return (
    <group position={[it.x, 0, it.z]} rotation={[0, it.rot, 0]} scale={it.s * 0.9}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.32, 0.5, 20]} />
        <meshStandardMaterial color="#bff5d8" transparent opacity={0.38} roughness={0.08} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0.17, 0]}>
        <cylinderGeometry args={[0.18, 0.28, 0.3, 20]} />
        <meshStandardMaterial color="#2f8f63" transparent opacity={0.55} roughness={0.2} />
      </mesh>
      <mesh position={[0, 1.0, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.13, 1.1, 18, 1, true]} />
        <meshStandardMaterial color="#bff5d8" transparent opacity={0.35} roughness={0.05} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 1.56, 0]}><torusGeometry args={[0.115, 0.018, 8, 20]} /><meshStandardMaterial color="#3ccf86" /></mesh>
      <group position={[0.16, 0.42, 0]} rotation={[0, 0, -0.8]}>
        <mesh><cylinderGeometry args={[0.025, 0.025, 0.4, 8]} /><meshStandardMaterial color="#cfeee0" transparent opacity={0.5} /></mesh>
        <mesh position={[0, 0.23, 0]}><coneGeometry args={[0.07, 0.1, 12, 1, true]} /><meshStandardMaterial color="#9a9a9a" metalness={0.6} roughness={0.3} side={THREE.DoubleSide} /></mesh>
      </group>
    </group>
  );
}

function Joint({ it }: { it: Item }) {
  return (
    <group position={[it.x, 0.07, it.z]} rotation={[0, it.rot, 0]} scale={it.s}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.075, 0.035, 1.1, 14]} />
        <meshStandardMaterial color="#f2eee4" roughness={0.9} />
      </mesh>
      <mesh position={[-0.6, -0.005, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.036, 0.036, 0.12, 12]} />
        <meshStandardMaterial color="#c8b48a" roughness={0.9} />
      </mesh>
      <mesh position={[0.56, 0.005, 0]}>
        <sphereGeometry args={[0.07, 12, 10]} />
        <meshStandardMaterial color="#ff6a3a" emissive="#ff4a1a" emissiveIntensity={1.6} />
      </mesh>
      {[0, 1, 2].map((k) => (
        <mesh key={k} position={[0.6 + k * 0.05, 0.18 + k * 0.2, (k % 2 ? 0.05 : -0.04)]}>
          <sphereGeometry args={[0.07 + k * 0.035, 10, 8]} />
          <meshStandardMaterial color="#e8e8e8" transparent opacity={0.22 - k * 0.05} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function Lighter({ it }: { it: Item }) {
  const color = ['#3ccf86', '#ececec', '#c98f8f', '#7fb2cf'][Math.floor(it.tint * 4)];
  return (
    <group position={[it.x, 0, it.z]} rotation={[Math.PI / 2, 0, it.rot]} scale={it.s}>
      <mesh position={[0, 0, -0.06]} castShadow><boxGeometry args={[0.16, 0.42, 0.11]} /><meshStandardMaterial color={color} roughness={0.35} /></mesh>
      <mesh position={[0, 0.25, -0.06]}><boxGeometry args={[0.16, 0.09, 0.11]} /><meshStandardMaterial color="#b9b9b9" metalness={0.8} roughness={0.25} /></mesh>
    </group>
  );
}

function Grinder({ it }: { it: Item }) {
  return (
    <group position={[it.x, 0, it.z]} scale={it.s}>
      <mesh position={[0, 0.1, 0]} castShadow><cylinderGeometry args={[0.24, 0.24, 0.2, 24]} /><meshStandardMaterial color="#2c2c2c" metalness={0.7} roughness={0.3} /></mesh>
      <mesh position={[0, 0.21, 0]}><cylinderGeometry args={[0.245, 0.245, 0.03, 24]} /><meshStandardMaterial color="#3ccf86" metalness={0.5} roughness={0.3} /></mesh>
    </group>
  );
}

export function Decor({ items }: { items: Item[] }) {
  const g = useMemo(() => ({ plant: plantGeometries(), fan: fanLeafGeometry(1) }), []);
  const mats = useMemo(() => ({
    leaves: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, side: THREE.DoubleSide }),
    wood: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }),
    fallen: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, side: THREE.DoubleSide }),
  }), []);
  const plants = useMemo(() => items.filter((i) => i.kind === 'plant'), [items]);
  const leaves = useMemo(() => items.filter((i) => i.kind === 'leaf'), [items]);

  const placePlant = useMemo(() => (it: Item, m: THREE.Matrix4, c: THREE.Color) => {
    tmpQ.setFromAxisAngle(up, it.rot);
    m.compose(tmpP.set(it.x, 0, it.z), tmpQ, tmpS.setScalar(it.s * 1.15));
    c.setHSL(0.33 + it.tint * 0.05, 0.6, 0.32 + it.tint * 0.1);
  }, []);
  const placeWood = useMemo(() => (it: Item, m: THREE.Matrix4, c: THREE.Color) => {
    placePlant(it, m, c);
    c.setHSL(0.3, 0.35, 0.3 + it.tint * 0.1);
  }, [placePlant]);
  const placeLeaf = useMemo(() => (it: Item, m: THREE.Matrix4, c: THREE.Color) => {
    tmpQ.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, it.rot));
    m.compose(tmpP.set(it.x, 0.015 + it.tint * 0.01, it.z), tmpQ, tmpS.setScalar(0.32 + it.s * 0.18));
    c.setHSL(0.3 + it.tint * 0.08, 0.45, 0.2 + it.tint * 0.12);
  }, []);

  return (
    <group>
      <Instanced geo={g.plant.leaves} mat={mats.leaves} items={plants} place={placePlant} />
      <Instanced geo={g.plant.wood} mat={mats.wood} items={plants} place={placeWood} />
      <Instanced geo={g.fan} mat={mats.fallen} items={leaves} place={placeLeaf} shadows={false} />
      {items.filter((i) => i.kind === 'bong').map((it, k) => <Bong key={`b${k}`} it={it} />)}
      {items.filter((i) => i.kind === 'joint').map((it, k) => <Joint key={`j${k}`} it={it} />)}
      {items.filter((i) => i.kind === 'lighter').map((it, k) => <Lighter key={`l${k}`} it={it} />)}
      {items.filter((i) => i.kind === 'grinder').map((it, k) => <Grinder key={`g${k}`} it={it} />)}
    </group>
  );
}

/** Un grand plant « trophée » (arrivée). */
export function BigPlant({ position, scale = 2.2 }: { position: [number, number, number]; scale?: number }) {
  const g = useMemo(() => plantGeometries(), []);
  return (
    <group position={position} scale={scale}>
      <mesh geometry={g.leaves} castShadow><meshStandardMaterial color="#2f9a5e" roughness={0.65} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={g.wood} castShadow><meshStandardMaterial color="#5f8f4a" roughness={0.8} /></mesh>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.32, 0.24, 0.3, 20]} />
        <meshStandardMaterial color="#3a2a1e" roughness={0.9} />
      </mesh>
    </group>
  );
}
