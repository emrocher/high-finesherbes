/**
 * Canvas de dessin tactile.
 * - Mode local (avatar, portrait) : undo/clear, export via ref.getDataUrl().
 * - Mode temps réel (Dessin express) : chaque segment est émis via onSegment.
 * RemoteCanvas affiche en direct les traits reçus par socket.
 */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Stroke } from '@shared/types';
import { socket } from '../lib/socket';

const RES = 600; // résolution interne (carré)
const COLORS = ['#ffffff', '#0b0614', '#f43f5e', '#f97316', '#facc15', '#5cff9d', '#22c55e', '#5ce1ff', '#3b82f6', '#b86bff', '#ff5cc8', '#a16207'];
const SIZES = [4, 10, 22];
const BG = '#141414';

export interface DrawingHandle {
  getDataUrl(size?: number): string;
  isEmpty(): boolean;
}

function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke) {
  if (!s.points.length) return;
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.lineWidth = s.size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (s.points.length === 1) {
    ctx.beginPath();
    ctx.arc(s.points[0][0] * RES, s.points[0][1] * RES, s.size / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(s.points[0][0] * RES, s.points[0][1] * RES);
  for (const [x, y] of s.points.slice(1)) ctx.lineTo(x * RES, y * RES);
  ctx.stroke();
}

function redraw(canvas: HTMLCanvasElement | null, strokes: Stroke[], bg = BG) {
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, RES, RES);
  strokes.forEach((s) => drawStroke(ctx, s));
}

interface Props {
  /** Temps réel : émis toutes les ~50 ms avec les nouveaux points du trait courant. */
  onSegment?: (s: Stroke) => void;
  onClear?: () => void;
  allowUndo?: boolean;
  disabled?: boolean;
  className?: string;
}

export const DrawingCanvas = forwardRef<DrawingHandle, Props>(function DrawingCanvas(
  { onSegment, onClear, allowUndo = true, disabled, className },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const current = useRef<Stroke | null>(null);
  const pendingPts = useRef<[number, number][]>([]);
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(SIZES[1]);
  const [eraser, setEraser] = useState(false);
  const [, force] = useState(0);

  useEffect(() => redraw(canvasRef.current, strokes.current), []);

  useImperativeHandle(ref, () => ({
    getDataUrl(out = 320) {
      const c = document.createElement('canvas');
      c.width = out;
      c.height = out;
      c.getContext('2d')!.drawImage(canvasRef.current!, 0, 0, out, out);
      return c.toDataURL('image/jpeg', 0.8);
    },
    isEmpty: () => strokes.current.length === 0,
  }));

  // Envoi groupé des points (temps réel) toutes les 50 ms.
  useEffect(() => {
    if (!onSegment) return;
    const t = setInterval(() => {
      if (current.current && pendingPts.current.length) {
        onSegment({ ...current.current, points: pendingPts.current });
        pendingPts.current = [];
      }
    }, 50);
    return () => clearInterval(t);
  }, [onSegment]);

  const pos = (e: React.PointerEvent): [number, number] => {
    const r = canvasRef.current!.getBoundingClientRect();
    return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))];
  };

  const down = (e: React.PointerEvent) => {
    if (disabled) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    const p = pos(e);
    current.current = { id: Math.random().toString(36).slice(2, 10), color: eraser ? BG : color, size: eraser ? 36 : size, points: [p] };
    pendingPts.current = [p];
    strokes.current.push(current.current);
    drawStroke(canvasRef.current!.getContext('2d')!, current.current);
  };
  const move = (e: React.PointerEvent) => {
    const s = current.current;
    if (!s) return;
    const p = pos(e);
    const ctx = canvasRef.current!.getContext('2d')!;
    const last = s.points[s.points.length - 1];
    s.points.push(p);
    pendingPts.current.push(p);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.size;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(last[0] * RES, last[1] * RES);
    ctx.lineTo(p[0] * RES, p[1] * RES);
    ctx.stroke();
  };
  const up = () => {
    if (current.current && onSegment && pendingPts.current.length) {
      onSegment({ ...current.current, points: pendingPts.current });
    }
    pendingPts.current = [];
    current.current = null;
    force((n) => n + 1);
  };

  const undo = () => {
    strokes.current.pop();
    redraw(canvasRef.current, strokes.current);
    force((n) => n + 1);
  };
  const clear = () => {
    strokes.current = [];
    redraw(canvasRef.current, strokes.current);
    onClear?.();
    force((n) => n + 1);
  };

  return (
    <div className={className}>
      <canvas ref={canvasRef} width={RES} height={RES} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        className="aspect-square w-full touch-none rounded-xl border border-night-600" />
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {COLORS.map((c) => (
          <button key={c} type="button" onClick={() => { setColor(c); setEraser(false); }} aria-label={`Couleur ${c}`}
            className={`h-7 w-7 rounded-full border-2 transition ${!eraser && color === c ? 'scale-110 border-white' : 'border-white/20'}`} style={{ background: c }} />
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2">
        {SIZES.map((s) => (
          <button key={s} type="button" onClick={() => { setSize(s); setEraser(false); }}
            className={`grid h-9 w-9 place-items-center rounded-xl ${!eraser && size === s ? 'bg-white/20' : 'bg-white/5'}`}>
            <span className="rounded-full bg-white" style={{ width: s / 1.6 + 3, height: s / 1.6 + 3 }} />
          </button>
        ))}
        <button type="button" onClick={() => setEraser(!eraser)} className={`h-9 rounded-xl px-3 text-sm ${eraser ? 'bg-white/20' : 'bg-white/5'}`}>🧽 Gomme</button>
        {allowUndo && <button type="button" onClick={undo} className="h-9 rounded-xl bg-white/5 px-3 text-sm">↩️</button>}
        <button type="button" onClick={clear} className="h-9 rounded-xl bg-white/5 px-3 text-sm">🗑️</button>
      </div>
    </div>
  );
});

/** Affiche en direct le dessin d'un autre joueur (Dessin express). */
export function RemoteCanvas({ mgId, className }: { mgId: string; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Map<string, Stroke>>(new Map());

  const render = useCallback(() => redraw(canvasRef.current, [...strokes.current.values()]), []);

  useEffect(() => {
    strokes.current = new Map();
    render();
    const onStroke = (p: { mgId: string; stroke: Stroke }) => {
      if (p.mgId !== mgId) return;
      const ex = strokes.current.get(p.stroke.id);
      const ctx = canvasRef.current?.getContext('2d');
      if (ex) {
        // Trace uniquement le nouveau segment (raccord avec le dernier point).
        const seg = { ...p.stroke, points: [ex.points[ex.points.length - 1], ...p.stroke.points] };
        ex.points.push(...p.stroke.points);
        if (ctx) drawStroke(ctx, seg);
      } else {
        strokes.current.set(p.stroke.id, { ...p.stroke, points: [...p.stroke.points] });
        if (ctx) drawStroke(ctx, p.stroke);
      }
    };
    const onClear = (p: { mgId: string }) => {
      if (p.mgId !== mgId) return;
      strokes.current = new Map();
      render();
    };
    const onSync = (p: { mgId: string; strokes: Stroke[] }) => {
      if (p.mgId !== mgId) return;
      strokes.current = new Map(p.strokes.map((s) => [s.id, { ...s, points: [...s.points] }]));
      render();
    };
    socket.on('draw:stroke', onStroke);
    socket.on('draw:clear', onClear);
    socket.on('draw:sync', onSync);
    return () => {
      socket.off('draw:stroke', onStroke);
      socket.off('draw:clear', onClear);
      socket.off('draw:sync', onSync);
    };
  }, [mgId, render]);

  return <canvas ref={canvasRef} width={RES} height={RES} className={`aspect-square w-full rounded-2xl border border-white/10 ${className ?? ''}`} />;
}
