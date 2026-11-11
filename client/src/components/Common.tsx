/** Petits composants partagés : fond fumée, avatar, timer, toasts, overlay. */
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState, type ReactNode } from 'react';
import type { PublicPlayer } from '@shared/types';
import { avatarUrl } from '../lib/image';
import { serverNow, useGame } from '../lib/store';
import { Pawn } from './Pawn';

/** (Ancien fond fumée animé — retiré dans la charte « club privé ».) */
export function SmokeBackground() {
  return null;
}

/** Photo/dessin du joueur si dispo, sinon son pion. */
export function Avatar({ player, size = 48, code, ring }: { player: PublicPlayer; size?: number; code: string; ring?: boolean }) {
  const [broken, setBroken] = useState(false);
  const style = { width: size, height: size, boxShadow: ring ? `0 0 0 2px #050505, 0 0 0 3px ${player.profile.color}` : undefined };
  if (player.avatarV > 0 && !broken) {
    return (
      <img src={avatarUrl(code, player.id, player.avatarV)} alt={player.profile.name} onError={() => setBroken(true)}
        className="shrink-0 rounded-full object-cover" style={{ ...style, border: `1px solid ${player.profile.color}` }} />
    );
  }
  return (
    <div className="grid shrink-0 place-items-center rounded-full bg-night-700" style={style}>
      <Pawn profile={player.profile} size={size * 0.9} />
    </div>
  );
}

/** Secondes restantes jusqu'à `endsAt` (heure serveur), rafraîchi 4×/s. */
export function useCountdown(endsAt: number | null | undefined): number {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!endsAt) return setLeft(0);
    const tick = () => setLeft(Math.max(0, Math.ceil((endsAt - serverNow()) / 1000)));
    tick();
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, [endsAt]);
  return left;
}

export function TimerRing({ endsAt, total, size = 56 }: { endsAt: number | null | undefined; total: number; size?: number }) {
  const left = useCountdown(endsAt);
  const r = size / 2 - 4;
  const C = 2 * Math.PI * r;
  const pct = total > 0 ? Math.min(1, left / total) : 0;
  const color = left <= 5 ? '#ececec' : '#3ccf86';
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#222" strokeWidth={2} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - pct)} style={{ transition: 'stroke-dashoffset .25s linear, stroke .3s' }} />
      </svg>
      <span className="absolute font-display text-base font-medium tabular-nums" style={{ color }}>{left}</span>
    </div>
  );
}

export function Toasts() {
  const toasts = useGame((s) => s.toasts);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div key={t.id} initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
            exit={{ opacity: 0, y: -20 }} className="max-w-md rounded-xl border border-night-600 bg-night-800 px-4 py-2 text-sm">
            {t.emoji && <span className="mr-2">{t.emoji}</span>}
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function ConnectionBadge() {
  const connected = useGame((s) => s.connected);
  if (connected) return null;
  return (
    <div className="fixed bottom-3 left-1/2 z-[100] -translate-x-1/2 rounded-full border border-night-600 bg-night-800 px-4 py-1.5 text-sm text-white/80">
      Reconnexion…
    </div>
  );
}

export function Overlay({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  return (
    <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-black/90 p-3 sm:items-center"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="max-h-[92vh] w-full max-w-lg overflow-y-auto" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
        exit={{ y: 24, opacity: 0 }} transition={{ duration: 0.25, ease: 'easeOut' }} onClick={(e) => e.stopPropagation()}>
        {children}
      </motion.div>
    </motion.div>
  );
}

export const playerName = (players: PublicPlayer[], id: string | null | undefined) =>
  players.find((p) => p.id === id)?.profile.name ?? '???';
