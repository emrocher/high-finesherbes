/**
 * Pioche manuelle : les deux tas sont posés devant le joueur, il touche le bon.
 * Mauvais tas → il tremble. Bon tas → la carte du dessus se soulève, puis le
 * serveur envoie la carte (PlayingCard la retourne).
 */
import { motion } from 'framer-motion';
import { useState } from 'react';
import type { PendingAction, RoomView } from '@shared/types';
import { send } from '../../lib/socket';
import { sfx, vibrate } from '../../lib/sounds';
import { Avatar } from '../Common';
import { CardBack } from './PlayingCard';

function BigPile({ deck, left, onPick, disabled, lifted, shakeKey, big }: {
  deck: 'sativa' | 'indica'; left: number; onPick: () => void; disabled: boolean; lifted: boolean; shakeKey: number; big?: boolean;
}) {
  const w = big ? 170 : 118;
  const h = w * 1.4;
  const layers = Math.max(3, Math.min(10, Math.ceil(left / 5)));
  return (
    <motion.button type="button" key={`${deck}-${shakeKey}`} disabled={disabled} onClick={onPick}
      animate={shakeKey ? { x: [0, -14, 12, -8, 6, 0] } : undefined} transition={{ duration: 0.45 }}
      className="group flex flex-col items-center gap-3 disabled:cursor-default">
      <div className="relative" style={{ width: w + layers * 2, height: h + layers * 2 }}>
        <div className="absolute rounded-xl bg-black/70 blur-lg" style={{ left: 6, top: 14, width: w, height: h }} />
        {Array.from({ length: layers - 1 }, (_, i) => (
          <div key={i} className="absolute" style={{ left: i * 2, top: (layers - 1 - i) * 2, width: w, height: h }}>
            <CardBack deck={deck} className="h-full w-full" style={{ fontSize: w * 0.3 }} />
          </div>
        ))}
        {/* carte du dessus : se soulève au survol, s'envole quand on pioche */}
        <motion.div className="absolute" style={{ left: (layers - 1) * 2, top: 0, width: w, height: h, transformOrigin: '50% 100%' }}
          animate={lifted ? { y: -h * 0.55, rotate: -8, scale: 1.12, boxShadow: '0 40px 50px -10px rgba(0,0,0,.9)' } : { y: 0, rotate: 0, scale: 1 }}
          whileHover={disabled || lifted ? undefined : { y: -10 }}
          transition={{ type: 'spring', stiffness: 220, damping: 18 }}>
          <CardBack deck={deck} className="h-full w-full" style={{ fontSize: w * 0.3 }} />
        </motion.div>
      </div>
      <div className="text-center">
        <div className={`font-serif ${big ? 'text-3xl' : 'text-2xl'} text-white`}>{deck === 'sativa' ? 'Sativa' : 'Indica'}</div>
        <div className="text-xs text-white/40">{deck === 'sativa' ? 'Façons de fumer' : 'Mini-jeux'} · {left} cartes</div>
      </div>
    </motion.button>
  );
}

export function DrawPrompt({ view, pd, spectator }: { view: RoomView; pd: PendingAction; spectator?: boolean }) {
  const isTarget = !spectator && pd.targetId === view.me;
  const isHost = !spectator && view.hostId === view.me;
  const target = view.players.find((p) => p.id === pd.targetId);
  const want = pd.resolve.type === 'draw' ? pd.resolve.deck : 'sativa';
  const [lifted, setLifted] = useState(false);
  const [wrong, setWrong] = useState<{ deck: string; n: number } | null>(null);

  const pick = (deck: 'sativa' | 'indica') => {
    if (!isTarget || lifted) return;
    if (deck !== want) {
      setWrong((w) => ({ deck, n: (w?.n ?? 0) + 1 }));
      vibrate(120);
      sfx.fail();
      return;
    }
    setLifted(true);
    sfx.lift();
    vibrate(40);
    setTimeout(() => send('pending:draw', { id: pd.id, deck }), 650);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 py-4 text-center">
      <div>
        <p className="eyebrow">Pioche</p>
        <h2 className={`mt-2 font-serif ${spectator ? 'text-5xl' : 'text-3xl'} text-white`}>
          {isTarget ? `Pioche une carte ${want === 'sativa' ? 'Sativa' : 'Indica'}` : `${target?.profile.name ?? '…'} pioche une carte ${want === 'sativa' ? 'Sativa' : 'Indica'}`}
        </h2>
        {target && !isTarget && (
          <div className="mt-2 flex items-center justify-center gap-2 text-sm text-white/60"><Avatar player={target} code={view.code} size={22} /> Tous les regards sur la pioche…</div>
        )}
        {isTarget && <p className="mt-2 text-sm text-white/60">Touche le bon tas.</p>}
      </div>
      <div className="flex items-end justify-center gap-6 pt-10">
        {(['sativa', 'indica'] as const).map((d) => (
          <BigPile key={d} deck={d} left={view.decks[d].left} big={spectator} disabled={!isTarget}
            lifted={lifted && d === want} shakeKey={wrong?.deck === d ? wrong.n : 0} onPick={() => pick(d)} />
        ))}
      </div>
      <p className={`h-5 text-sm ${wrong ? 'text-white' : 'text-transparent'}`} key={wrong?.n}>Pas celle-là ! C’est la pioche {want === 'sativa' ? 'Sativa' : 'Indica'}.</p>
      {!isTarget && isHost && (
        <button className="text-xs text-white/40 underline" onClick={() => send('pending:draw', { id: pd.id, deck: want })}>Piocher à sa place (hôte)</button>
      )}
    </motion.div>
  );
}

export function LanePrompt({ view, pd, spectator }: { view: RoomView; pd: PendingAction; spectator?: boolean }) {
  const isTarget = !spectator && pd.targetId === view.me;
  const isHost = !spectator && view.hostId === view.me;
  const target = view.players.find((p) => p.id === pd.targetId);
  const crazySativa = view.alt.filter((t) => t.type === 'sativa').length;
  const chillSativa = view.board.slice(view.layout.fork + 1, view.layout.merge).filter((t) => t.type === 'sativa').length;
  const choose = (lane: 'chill' | 'crazy') => send('pending:lane', { id: pd.id, lane });
  const Opt = ({ lane }: { lane: 'chill' | 'crazy' }) => {
    const crazy = lane === 'crazy';
    const inner = (
      <>
        <span className="mono-emoji text-4xl">{crazy ? '🔥' : '🌱'}</span>
        <span className={`mt-2 font-serif ${spectator ? 'text-4xl' : 'text-3xl'} ${crazy ? 'text-club-green' : 'text-white'}`}>{crazy ? 'Crazy' : 'Chill'}</span>
        <span className="mt-1 text-sm text-white/60">{crazy ? `${crazySativa} cartes Sativa sur ${view.alt.length} cases` : `${chillSativa} carte${chillSativa > 1 ? 's' : ''} Sativa, de l’eau et du calme`}</span>
      </>
    );
    return isTarget ? (
      <button className={`flex flex-col items-center rounded-2xl border p-5 ${crazy ? 'border-club-green bg-club-green/10' : 'border-night-600 bg-night-800'} active:scale-[0.98]`} onClick={() => choose(lane)}>{inner}</button>
    ) : (
      <div className={`flex flex-col items-center rounded-2xl border p-5 ${crazy ? 'border-club-green/60' : 'border-night-600'}`}>{inner}</div>
    );
  };
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5 text-center">
      <div>
        <p className="eyebrow">Embranchement</p>
        <h2 className={`mt-2 font-serif ${spectator ? 'text-5xl' : 'text-3xl'} text-white`}>{isTarget ? 'Quel chemin tu prends ?' : `${target?.profile.name ?? '…'} choisit son chemin`}</h2>
        <p className="mt-2 text-sm text-white/50">Les deux chemins se rejoignent un peu plus loin.</p>
      </div>
      <div className="grid grid-cols-2 gap-3"><Opt lane="chill" /><Opt lane="crazy" /></div>
      {!isTarget && isHost && <button className="text-xs text-white/40 underline" onClick={() => choose('chill')}>Choisir Chill à sa place (hôte)</button>}
    </motion.div>
  );
}
