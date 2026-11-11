/**
 * Plateau SVG en serpentin (6 rangées × 10 cases), ambiance néon.
 * Anime les pions case par case selon `player.move` (fourni par le serveur).
 * `focusId` → vue zoomée qui suit ce pion (mobile).
 */
import { motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DICE_ANIM_MS, JUMP_ANIM_MS, STEP_ANIM_MS } from '@shared/constants';
import { TILE_INFO } from '@shared/tiles';
import { boardGeometry } from '@shared/layout';
import type { BoardLayout, Lane, PublicPlayer, Tile } from '@shared/types';
import { playSignature, sfx } from '../lib/sounds';
import { Pawn } from './Pawn';

const U = 100; // px entre deux cases
const R = 33;

/** Lisse une suite de points (Catmull-Rom → Bézier). */
function smooth(pts: [number, number][]) {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

/** Position SVG de chaque case (chemin principal + chemin crazy). */
function usePositions(layout: BoardLayout, n: number) {
  return useMemo(() => {
    const g = boardGeometry(layout, n);
    const pts = g.main.map((p) => [p.x * U, p.y * U] as [number, number]);
    const alt = g.alt.map((p) => [p.x * U, p.y * U] as [number, number]);
    const all = [...pts, ...alt];
    const xs = all.map((p) => p[0]);
    const ys = all.map((p) => p[1]);
    const box = { x: Math.min(...xs) - 70, y: Math.min(...ys) - 70, w: Math.max(...xs) - Math.min(...xs) + 140, h: Math.max(...ys) - Math.min(...ys) + 140 };
    return { pts, alt, box, track: smooth(pts), altTrack: smooth([pts[layout.fork], ...alt, pts[layout.merge]]) };
  }, [layout.shape, layout.seed, layout.fork, layout.merge, n]);
}

interface Disp {
  pos: number;
  jumping: boolean;
}

interface Props {
  board: Tile[];
  alt: Tile[];
  layout: BoardLayout;
  players: PublicPlayer[];
  currentId: string | null;
  focusId?: string | null;
  sound?: boolean; // jouer les sons de déplacement (écran plateau / joueur concerné)
  soundFor?: string | null; // ne jouer que pour ce joueur
  className?: string;
}

export function Board({ board, alt, layout, players, currentId, focusId, sound = false, soundFor, className }: Props) {
  const [disp, setDisp] = useState<Record<string, Disp>>({});
  const handled = useRef<Record<string, number>>({});
  const animating = useRef<Set<string>>(new Set());
  const timers = useRef<number[]>([]);
  const { pts, alt: altPts, box, track, altTrack } = usePositions(layout, board.length);
  const tileXY = (i: number, lane: Lane | null = null) =>
    i > layout.fork && i < layout.merge && lane === 'crazy' ? altPts[i - layout.fork - 1] : pts[Math.min(i, pts.length - 1)];

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Démarre les animations quand un nouvel indice de mouvement arrive.
  useEffect(() => {
    for (const p of players) {
      const moveId = p.move?.id ?? 0;
      if (handled.current[p.id] === undefined) {
        handled.current[p.id] = moveId;
        setDisp((d) => ({ ...d, [p.id]: { pos: p.position, jumping: false } }));
        continue;
      }
      if (p.move && moveId !== handled.current[p.id]) {
        handled.current[p.id] = moveId;
        const { path, jump, afterDice } = p.move;
        animating.current.add(p.id);
        const start = afterDice ? DICE_ANIM_MS : 0;
        const withSound = sound && (!soundFor || soundFor === p.id);
        const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
        if (withSound && path[path.length - 1] > path[0]) at(start, () => playSignature(p.profile.sound));
        if (jump) {
          at(start, () => setDisp((d) => ({ ...d, [p.id]: { pos: path[path.length - 1], jumping: true } })));
          at(start + JUMP_ANIM_MS, () => {
            setDisp((d) => ({ ...d, [p.id]: { pos: path[path.length - 1], jumping: false } }));
            animating.current.delete(p.id);
          });
        } else {
          path.slice(1).forEach((pos, i) =>
            at(start + (i + 1) * STEP_ANIM_MS, () => {
              if (withSound) sfx.step();
              setDisp((d) => ({ ...d, [p.id]: { pos, jumping: false } }));
            }));
          at(start + path.length * STEP_ANIM_MS, () => animating.current.delete(p.id));
        }
      } else if (!animating.current.has(p.id)) {
        // Resynchronisation (revanche, reconnexion…)
        setDisp((d) => (d[p.id]?.pos === p.position ? d : { ...d, [p.id]: { pos: p.position, jumping: false } }));
      }
    }
  }, [players, sound, soundFor]);

  // Groupement des pions par case pour les décaler.
  const byTile = new Map<number, string[]>();
  for (const p of players) {
    const pos = disp[p.id]?.pos ?? p.position;
    const k = pos > layout.fork && pos < layout.merge && p.lane === 'crazy' ? pos + 1000 : pos;
    byTile.set(k, [...(byTile.get(k) ?? []), p.id]);
  }

  const focus = focusId ? players.find((p) => p.id === focusId) : null;
  const viewBox = useMemo(() => {
    if (!focus) return `${box.x} ${box.y} ${box.w} ${box.h}`;
    const [fx, fy] = tileXY(disp[focus.id]?.pos ?? focus.position, focus.lane);
    return `${fx - 230} ${fy - 190} 460 380`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, disp, box]);

  return (
    <motion.svg className={className} viewBox={viewBox} animate={{ viewBox }} transition={{ duration: 0.5, ease: 'easeInOut' }}
      preserveAspectRatio="xMidYMid meet">
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" fill="#8c8c8c" />
        </marker>
      </defs>

      {/* Chemin : un simple filet */}
      <path d={track} fill="none" stroke="#1c1c1c" strokeWidth={30} strokeLinecap="round" strokeLinejoin="round" />
      <path d={track} fill="none" stroke="#2c2c2c" strokeWidth={1.5} strokeLinecap="round" />
      <path d={altTrack} fill="none" stroke="#14301f" strokeWidth={30} strokeLinecap="round" strokeLinejoin="round" />
      <path d={altTrack} fill="none" stroke="#1f8f5a" strokeWidth={1.5} strokeDasharray="5 6" strokeLinecap="round" />
      {(() => {
        const m = Math.floor(altPts.length / 2);
        const c = pts[layout.fork + 1 + m];
        const z = altPts[m];
        return (
          <>
            <text x={c[0] + (c[0] - z[0]) * 0.9} y={c[1] + (c[1] - z[1]) * 0.9 + 4} textAnchor="middle" fontSize={15} fill="#ffffffaa" fontFamily="'Cormorant Garamond', serif">Chill</text>
            <text x={z[0] + (z[0] - c[0]) * 0.9} y={z[1] + (z[1] - c[1]) * 0.9 + 4} textAnchor="middle" fontSize={15} fill="#3ccf86" fontFamily="'Cormorant Garamond', serif">Crazy</text>
          </>
        );
      })()}

      {/* Raccourcis (vert) / toboggans (gris) */}
      {board.filter((t) => t.to !== undefined).map((t) => {
        const [x0, y0] = tileXY(t.index);
        const [x1, y1] = tileXY(t.to!);
        const up = t.to! > t.index;
        const mx = (x0 + x1) / 2 + (up ? 60 : -60) * Math.sign(x1 - x0 || 1);
        const my = (y0 + y1) / 2;
        return (
          <path key={`l${t.index}`} d={`M${x0} ${y0} Q${mx} ${my} ${x1} ${y1}`} fill="none"
            stroke={up ? '#3ccf86' : '#5a5a5a'} strokeWidth={1.5} strokeDasharray="6 6" markerEnd="url(#arrow)" />
        );
      })}

      {/* Cases */}
      {[...board.map((t) => ({ t, lane: null as Lane | null })), ...alt.map((t) => ({ t, lane: 'crazy' as Lane }))].map(({ t, lane }) => {
        const [x, y] = tileXY(t.index, lane);
        const info = TILE_INFO[t.type];
        const big = t.type === 'start' || t.type === 'finish';
        const r = big ? R + 6 : R;
        return (
          <g key={`${lane ?? 'm'}${t.index}`}>
            <circle cx={x} cy={y} r={r} fill="#0b0b0b" stroke={info.color} strokeWidth={t.type === 'neutre' ? 1 : 1.5} />
            {t.type !== 'neutre' && (/^[A-Z]$/.test(info.emoji) ? (
              <text x={x} y={y + 11} textAnchor="middle" fontSize={32} fill={info.color}
                fontFamily="'Cormorant Garamond', Georgia, serif" fontWeight={600}>{info.emoji}</text>
            ) : (
              <text x={x} y={y + (big ? 10 : 9)} textAnchor="middle" fontSize={info.emoji.length > 2 ? 16 : big ? 28 : 24} className="mono-emoji">
                {info.emoji}
              </text>
            ))}
            <text x={x} y={y - r - 5} textAnchor="middle" fontSize={10} fill="#ffffff40" fontFamily="Inter">{t.index}</text>
          </g>
        );
      })}

      {/* Pions */}
      {players.map((p) => {
        const d = disp[p.id] ?? { pos: p.position, jumping: false };
        const group = byTile.get(d.pos > layout.fork && d.pos < layout.merge && p.lane === 'crazy' ? d.pos + 1000 : d.pos) ?? [p.id];
        const k = group.indexOf(p.id);
        const n = group.length;
        const angle = (k / Math.max(1, n)) * Math.PI * 2;
        const off = n > 1 ? 20 : 0;
        const [tx, ty] = tileXY(d.pos, p.lane);
        const x = tx + Math.cos(angle) * off;
        const y = ty + Math.sin(angle) * off - 24;
        const isCur = p.id === currentId;
        const size = 58;
        return (
          <motion.g key={p.id} initial={false}
            animate={{ x: x - size / 2, y: y - size / 2, scale: d.jumping ? [1, 1.4, 1] : 1 }}
            transition={d.jumping ? { duration: JUMP_ANIM_MS / 1000, ease: 'easeInOut' } : { duration: 0.22, ease: 'easeOut' }}
            style={{ opacity: p.connected ? 1 : 0.45 }}>
            {isCur && <ellipse cx={size / 2} cy={size - 2} rx={18} ry={5} fill="none" stroke="#3ccf86" strokeWidth={1.5} />}
            <g>
              <Pawn profile={p.profile} size={size} />
            </g>
            {p.jailed && <text x={size - 6} y={14} fontSize={18}>🔒</text>}
            {p.silenced && <text x={-4} y={14} fontSize={18}>😶</text>}
          </motion.g>
        );
      })}
    </motion.svg>
  );
}
