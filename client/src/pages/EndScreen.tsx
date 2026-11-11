/** Fin de partie : podium animé, confettis, trophée, awards, certificat, revanche. */
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BOARD_INTENSITIES } from '@shared/constants';
import type { BoardIntensity, RoomView } from '@shared/types';
import { Avatar, playerName } from '../components/Common';
import { Pawn } from '../components/Pawn';
import { download, makeCertificate } from '../lib/certificate';
import { send } from '../lib/socket';
import { clearSession } from '../lib/session';
import { sfx } from '../lib/sounds';
import { useGame } from '../lib/store';

export function EndScreen({ view, spectator = false }: { view: RoomView; spectator?: boolean }) {
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const winner = view.players.find((p) => p.id === view.winnerId);
  const ranked = view.ranking.map((id) => view.players.find((p) => p.id === id)).filter(Boolean) as RoomView['players'];
  const podium = [ranked[1], ranked[0], ranked[2]]; // 2e, 1er, 3e
  const isHost = !spectator && view.hostId === view.me;
  const sober = view.settings.soberMode;

  useEffect(() => {
    sfx.victory();
  }, [view.winnerId]);

  const certificate = async () => {
    if (!winner) return;
    setBusy(true);
    try {
      const stats = [
        sober ? `${winner.stats.gages} gages relevés` : `${winner.stats.taffes} taffes au compteur`,
        `${winner.stats.minigamesWon} mini-jeux gagnés · ${winner.stats.turns} tours`,
        `${winner.stats.sixes} six · ${winner.stats.prisonVisits} séjour(s) en prison`,
      ];
      const url = await makeCertificate({ player: winner, code: view.code, prize: view.settings.prize, stats });
      download(url, `certificat-high-et-fines-herbes-${winner.profile.name}.png`);
    } finally {
      setBusy(false);
    }
  };

  const leave = () => {
    send('room:leave');
    clearSession();
    useGame.setState({ view: null });
    nav('/');
  };

  const heights = ['h-28', 'h-40', 'h-20'];
  return (
    <div className={`mx-auto space-y-6 px-4 py-8 ${spectator ? 'max-w-5xl' : 'max-w-md'}`}>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} className="pt-6 text-center">
        <p className="eyebrow">Fin de partie</p>
        <h1 className="mt-4 text-5xl text-white"><span className="wordmark">{winner ? winner.profile.name : '—'}</span></h1>
        <div className="mx-auto mt-5 h-px w-16 bg-club-green" />
        {view.settings.prize && <p className="mt-5 text-white/70"><span className="mr-2 text-[10px] uppercase tracking-[0.2em] text-club-green">Remporte</span>{view.settings.prize}</p>}
      </motion.div>

      {/* Podium */}
      <div className="flex items-end justify-center gap-3">
        {podium.map((p, i) => p && (
          <motion.div key={p.id} className="flex w-28 flex-col items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            transition={{ delay: [0.5, 0.2, 0.8][i], duration: 0.5 }}>
                        <Avatar player={p} code={view.code} size={i === 1 ? 72 : 56} ring={i === 1} />
            <Pawn profile={p.profile} size={i === 1 ? 54 : 42} />
            <div className="mt-1 max-w-full truncate font-display font-medium">{p.profile.name}</div>
            <div className={`mt-2 grid w-full place-items-center rounded-t-lg border border-b-0 ${heights[i]} ${i === 1 ? 'border-club-green bg-club-green/10' : 'border-night-600 bg-night-800'}`}>
              <span className={`wordmark text-4xl ${i === 1 ? 'text-club-green' : 'text-white/60'}`}>{[2, 1, 3][i]}</span>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Awards */}
      {view.awards.length > 0 && (
        <section className="card space-y-2">
          <h2 className="eyebrow mb-1">Distinctions</h2>
          {view.awards.map((a, i) => (
            <motion.div key={a.title} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 + i * 0.1 }}
              className="flex items-center gap-3 border-t border-night-600 py-2 first:border-0">
              <span className="mono-emoji text-2xl">{a.emoji}</span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{a.title}</div>
                <div className="text-sm text-white/60">{playerName(view.players, a.playerId)} · {a.detail}</div>
              </div>
            </motion.div>
          ))}
        </section>
      )}

      {/* Stats détaillées */}
      <section className="card overflow-x-auto">
        <h2 className="eyebrow mb-3">Statistiques</h2>
        <table className="w-full text-sm">
          <thead className="text-white/50">
            <tr>
              <th className="text-left">Joueur</th>
              <th title={sober ? 'Gages' : 'Taffes'}>{sober ? '🎭' : '💨'}</th>
              <th title="Mini-jeux gagnés">🧠</th>
              <th title="Prison">🔒</th>
              <th title="Cases perdues">↩️</th>
              <th title="Jokers utilisés">🃏</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((p) => (
              <tr key={p.id} className="border-t border-white/5 text-center">
                <td className="py-1.5 text-left font-medium">{p.profile.name}</td>
                <td>{sober ? p.stats.gages : p.stats.taffes}</td>
                <td>{p.stats.minigamesWon}</td>
                <td>{p.stats.prisonVisits}</td>
                <td>{p.stats.stepsBack}</td>
                <td>{p.stats.jokersUsed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="flex flex-col gap-2">
        {view.album && (
          <a className="btn-ghost text-center" href={`/album/${view.album.id}`} target={spectator ? '_blank' : undefined} rel="noreferrer">
            📒 Album de la soirée · {view.album.count} photo{view.album.count > 1 ? 's' : ''}
          </a>
        )}
        <button className="btn-primary" disabled={busy || !winner} onClick={certificate}>{busy ? '…' : 'Télécharger le certificat'}</button>
        {isHost && (
          <label className="flex items-center justify-between gap-3 rounded-xl border border-night-600 px-3 py-2 text-sm">
            <span className="text-white/60">Intensité de la revanche</span>
            <select className="rounded-lg bg-night-900 px-2 py-1" value={view.settings.intensity}
              onChange={(e) => send('host:settings', { intensity: e.target.value as BoardIntensity })}>
              {BOARD_INTENSITIES.map((it) => <option key={it.id} value={it.id}>{it.emoji} {it.label}</option>)}
            </select>
          </label>
        )}
        {isHost && <button className="btn-ghost" onClick={() => send('host:rematch')}>Revanche (nouveau plateau)</button>}
        {!isHost && !spectator && <p className="text-center text-sm text-white/50">L’hôte peut lancer une revanche</p>}
        {!spectator && <button className="btn-ghost" onClick={leave}>Quitter</button>}
      </div>
    </div>
  );
}
