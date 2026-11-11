/** Bandeau du joueur dont c'est le tour + liste compacte des joueurs. */
import { AnimatePresence, motion } from 'framer-motion';
import type { PublicPlayer, RoomView } from '@shared/types';
import { send } from '../lib/socket';
import { Avatar } from './Common';
import { Pawn } from './Pawn';

export function TurnBanner({ view, big = false }: { view: RoomView; big?: boolean }) {
  const p = view.players.find((x) => x.id === view.currentPlayerId);
  if (!p) return null;
  const mine = p.id === view.me;
  return (
    <AnimatePresence mode="wait">
      <motion.div key={`${p.id}-${view.turnNonce > 0 ? p.stats.turns : 0}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="flex items-center gap-3 rounded-2xl border border-night-600 bg-night-800 p-3">
        <Avatar player={p} code={view.code} size={big ? 72 : 48} ring />
        <div className="min-w-0 flex-1">
          <div className="eyebrow">{mine ? 'À toi de jouer' : 'Au tour de'}</div>
          <div className={`truncate font-display font-semibold ${big ? 'text-3xl' : 'text-lg'} ${mine ? 'text-club-green' : 'text-white'}`}>
            {p.profile.name}
          </div>
          {p.profile.catchphrase && <div className={`truncate italic text-white/70 ${big ? 'text-lg' : 'text-sm'}`}>« {p.profile.catchphrase} »</div>}
        </div>
        <Pawn profile={p.profile} size={big ? 64 : 44} />
      </motion.div>
    </AnimatePresence>
  );
}

function StatusIcons({ p }: { p: PublicPlayer }) {
  return (
    <span className="flex gap-0.5 text-xs">
      {p.jailed && <span title="En prison">🔒</span>}
      {p.silenced && <span title="Silence">😶</span>}
      {p.mirror && <span title="Miroir actif">🪞</span>}
      {p.turboNext && <span title="Turbo">⚡</span>}
      {p.slowNext && <span title="Escargot">🐌</span>}
      {!p.connected && <span title="Déconnecté">📡</span>}
    </span>
  );
}

export function PlayersStrip({ view, vertical = false }: { view: RoomView; vertical?: boolean }) {
  const sorted = [...view.players].sort((a, b) => b.position - a.position);
  return (
    <div className={vertical ? 'space-y-2' : 'no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1'}>
      {sorted.map((p, i) => {
        const cur = p.id === view.currentPlayerId;
        return (
          <motion.div layout key={p.id}
            className={`flex shrink-0 items-center gap-2 rounded-xl border bg-night-800 p-2 ${cur ? 'border-club-green/60' : 'border-night-600'} ${vertical ? '' : 'min-w-[150px]'}`}>
            <span className="w-4 text-center text-xs text-white/40">{i + 1}</span>
            <Avatar player={p} code={view.code} size={vertical ? 44 : 34} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <span className="truncate font-medium text-white">{p.profile.name}</span>
                {p.isHost && <span className="text-xs">👑</span>}
                <StatusIcons p={p} />
              </div>
              <div className="text-xs text-white/50">Case {p.position} · 🃏{p.jokers}</div>
            </div>
            {p.silenced && view.me && p.id !== view.me && (
              <button className="rounded-lg border border-white/30 px-2 py-1 text-[11px]" onClick={() => send('silence:report', { playerId: p.id })}>
                A parlé
              </button>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}

export function LogList({ view, max = 6 }: { view: RoomView; max?: number }) {
  return (
    <ul className="space-y-1 text-sm text-white/60">
      {view.log.slice(-max).reverse().map((l, i) => (
        <motion.li key={l.id} initial={{ opacity: 0 }} animate={{ opacity: 1 - i * 0.12 }}>{l.text}</motion.li>
      ))}
    </ul>
  );
}
