/** Carte d'effet (taffe, Sativa, choix d'un joueur, timer…), affichée à tous. */
import { motion } from 'framer-motion';
import { useEffect } from 'react';
import { TILE_INFO } from '@shared/tiles';
import type { RoomView } from '@shared/types';
import { send } from '../lib/socket';
import { sfx, vibrate } from '../lib/sounds';
import { Avatar, TimerRing, playerName } from './Common';
import { EmojiArt, Intensity, PlayingCard } from './cards/PlayingCard';
import { SativaArt } from './cards/SativaArt';
import { DrawPrompt, LanePrompt } from './cards/DrawPrompt';
import { PhotoPrompt } from './PhotoPrompt';
import { useAlarm } from '../lib/sounds';

export function PendingCard({ view, spectator = false }: { view: RoomView; spectator?: boolean }) {
  const pd = view.pending!;
  const me = view.players.find((p) => p.id === view.me);
  const isTarget = !spectator && pd.targetId === view.me;
  const isHost = !spectator && view.hostId === view.me;
  const target = view.players.find((p) => p.id === pd.targetId);
  const tile = TILE_INFO[pd.tileType];

  useEffect(() => {
    sfx.card();
    if (isTarget) vibrate(80);
  }, [pd.id, isTarget]);

  const canValidate = isTarget || (pd.kind === 'timer' && view.currentPlayerId === view.me);
  useAlarm(pd.kind === 'timer' ? pd.endsAt : null);

  if (pd.kind === 'draw') return <DrawPrompt view={view} pd={pd} spectator={spectator} />;
  if (pd.kind === 'chooseLane') return <LanePrompt view={view} pd={pd} spectator={spectator} />;
  if (pd.kind === 'photo') return <PhotoPrompt view={view} pd={pd} spectator={spectator} />;

  const sativa = pd.deck === 'sativa';
  return (
    <motion.div key={pd.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} className="text-center">
      <PlayingCard
        deck={sativa ? 'sativa' : 'case'}
        kicker={sativa ? 'Sativa' : tile.label}
        title={pd.title}
        big={spectator}
        art={sativa ? <SativaArt art={pd.art} className="block w-full" /> : <EmojiArt emoji={pd.emoji} big={spectator} />}
        footer={
          <>
            {pd.intensity && <Intensity n={pd.intensity} />}
            {pd.badge && <span className="rounded-full border border-[#1f8f5a]/50 px-2 py-0.5 text-[#1f8f5a]">{pd.badge}</span>}
          </>
        }
      >
        {pd.text}
      </PlayingCard>
      {target && (
        <div className="mt-4 flex items-center justify-center gap-2 text-sm text-white/70">
          <Avatar player={target} code={view.code} size={26} /> {isTarget ? 'Pour toi !' : `Pour ${target.profile.name}`}
        </div>
      )}

      {pd.kind === 'timer' && pd.endsAt && (
        <div className="mt-4 flex justify-center">
          <TimerRing endsAt={pd.endsAt} total={(pd.duration ?? 30_000) / 1000} size={90} />
        </div>
      )}
      {pd.kind === 'timer' && !pd.endsAt && (
        <div className="mt-4">
          {canValidate ? (
            <button className="btn-green w-full py-4 text-lg" onClick={() => send('pending:start', { id: pd.id })}>
              Prêts ? Lancer le chrono ({Math.round((pd.duration ?? 30_000) / 1000)} s)
            </button>
          ) : (
            <p className="text-sm text-white/50">Chrono de {Math.round((pd.duration ?? 30_000) / 1000)} s : {playerName(view.players, view.currentPlayerId)} le lance quand tout le monde est prêt.</p>
          )}
        </div>
      )}

      {pd.kind === 'choosePlayer' && isTarget && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          {pd.choices!.map((id) => {
            const p = view.players.find((x) => x.id === id)!;
            return (
              <button key={id} className="flex items-center gap-2 rounded-xl border border-night-600 p-2 text-left hover:border-club-green"
                onClick={() => send('pending:choose', { id: pd.id, playerId: id })}>
                <Avatar player={p} code={view.code} size={36} />
                <span className="truncate font-medium">{p.profile.name}</span>
              </button>
            );
          })}
        </div>
      )}
      {pd.kind === 'choosePlayer' && !isTarget && (
        <p className="mt-4 text-white/50">{playerName(view.players, pd.targetId)} choisit…</p>
      )}

      {pd.kind !== 'choosePlayer' && !spectator && (
        <div className="mt-5 flex flex-col gap-2">
          {canValidate && (pd.kind !== 'timer' || pd.endsAt) && (
            <button className="btn-green" onClick={() => send('pending:done', { id: pd.id })}>
              {pd.kind === 'timer' ? 'Terminé, on continue' : pd.kind === 'info' ? 'OK' : 'C’est fait'}
            </button>
          )}
          {isTarget && pd.skippable && (
            <button className="btn-ghost" disabled={!me || me.jokers <= 0} onClick={() => send('pending:joker', { id: pd.id })}>
              Je passe (joker {me?.jokers ?? 0} restant{(me?.jokers ?? 0) > 1 ? 's' : ''})
            </button>
          )}
          {!canValidate && isHost && (
            <button className="text-xs text-white/40 underline" onClick={() => send('pending:done', { id: pd.id })}>Valider à sa place (hôte)</button>
          )}
          {!canValidate && !isHost && pd.kind !== 'timer' && <p className="text-sm text-white/50">En attente de {target?.profile.name}…</p>}
        </div>
      )}
    </motion.div>
  );
}
