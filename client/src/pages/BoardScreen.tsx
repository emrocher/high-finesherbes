/** Écran « plateau » (ordi / TV) : vue complète, spectateur, sans secrets. */
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { TILE_INFO } from '@shared/tiles';
import type { TileType } from '@shared/types';
import { BoardView, useBoardMode } from '../components/BoardView';
import { FullscreenButton } from '../components/FullscreenButton';
import { CardDecks } from '../components/cards/CardDecks';
import { Avatar } from '../components/Common';
import { Dice3D } from '../components/Dice3D';
import { MinigameView } from '../components/minigames/MinigameView';
import { Pawn } from '../components/Pawn';
import { PendingCard } from '../components/PendingCard';
import { PhotoFlash } from '../components/PhotoFlash';
import { LogList, PlayersStrip, TurnBanner } from '../components/Players';
import { socket } from '../lib/socket';
import { useGame } from '../lib/store';
import { joinUrl } from './Lobby';
import { Wordmark } from '../components/AgeGate';
import { Centered } from './RoomPage';
import { EndScreen } from './EndScreen';

export function TileLegend({ big = false }: { big?: boolean }) {
  const types = Object.keys(TILE_INFO).filter((t) => t !== 'start' && t !== 'finish' && t !== 'neutre') as TileType[];
  return (
    <div className={`grid gap-1.5 ${big ? 'grid-cols-3 text-sm' : 'grid-cols-2 text-xs'}`}>
      {types.map((t) => (
        <div key={t} className="flex items-center gap-1.5">
          <span className="mono-emoji grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs" style={{ border: `1px solid ${TILE_INFO[t].color}` }}>
            {/^[A-Z]$/.test(TILE_INFO[t].emoji) ? <span className="wordmark text-sm text-club-green">{TILE_INFO[t].emoji}</span> : TILE_INFO[t].emoji.slice(0, 2)}
          </span>
          <span className="min-w-0"><b>{TILE_INFO[t].label}</b> <span className="text-white/50">{TILE_INFO[t].short}</span></span>
        </div>
      ))}
    </div>
  );
}

export function BoardScreen() {
  const { code = '' } = useParams();
  const C = code.toUpperCase();
  const view = useGame((s) => (s.view?.code === C ? s.view : null));
  const boardMode = useBoardMode();

  useEffect(() => {
    useGame.setState({ watching: C, view: null });
    const watch = () => socket.emit('room:watch', { code: C }, (a) => !a.ok && useGame.getState().pushToast(a.error ?? 'Erreur', '⚠️'));
    // Les reconnexions sont gérées par resume() (lib/socket) via `watching`.
    if (socket.connected) watch();
    return () => {
      useGame.setState({ watching: null });
    };
  }, [C]);

  if (!view) return <Centered emoji="📺" title={`Connexion à la partie ${C}…`} text="Vérifie le code si rien ne se passe." />;

  if (view.phase === 'lobby') {
    return (
      <div className="relative grid min-h-[100dvh] items-center gap-10 p-10 lg:grid-cols-2">
        <FullscreenButton className="absolute right-6 top-6" />
        <div className="text-center">
          <p className="eyebrow">Club privé</p>
          <h1 className="mt-4 text-7xl text-white"><Wordmark /></h1>
          <div className="mx-auto mt-6 h-px w-20 bg-club-green" />
          <p className="mt-8 text-lg text-white/50">Scanne pour entrer</p>
          <div className="mx-auto mt-4 w-fit rounded-2xl bg-white p-4"><QRCodeSVG value={joinUrl(view.code)} size={280} /></div>
          <p className="mt-6 font-mono text-6xl tracking-[0.35em] text-club-green">{view.code}</p>
          <p className="mt-2 text-white/40">{joinUrl(view.code)}</p>
        </div>
        <div className="card space-y-4">
          <h2 className="eyebrow">Membres présents · {view.players.length}</h2>
          <div className="grid grid-cols-2 gap-3">
            <AnimatePresence>
              {view.players.map((p) => (
                <motion.div key={p.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-3 rounded-xl border border-night-600 p-3">
                  <Avatar player={p} code={view.code} size={56} />
                  <Pawn profile={p.profile} size={52} />
                  <span className="truncate font-display text-xl font-medium">{p.isHost && '👑 '}{p.profile.name}</span>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          {view.settings.prize && <p className="border-t border-night-600 pt-4 text-xl text-white/80"><span className="mr-3 text-xs uppercase tracking-[0.2em] text-club-green">Enjeu</span>{view.settings.prize}</p>}
          {view.settings.soberMode && <p className="chip w-fit">Mode sans conso</p>}
          <p className="text-white/40">En attente du lancement par l’hôte…</p>
        </div>
      </div>
    );
  }

  if (view.phase === 'ended') return <EndScreen view={view} spectator />;

  return (
    <div className="grid h-[100dvh] grid-cols-1 gap-4 overflow-hidden p-4 xl:grid-cols-[1fr_400px]">
      <div className="relative flex min-h-0 flex-col gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-3xl text-white"><Wordmark /></h1>
          <span className="chip">{view.code}</span>
          <div className="min-w-0 flex-1 truncate rounded-xl border border-night-600 px-4 py-1.5 text-lg text-white/80">
            <span className="mr-3 text-xs uppercase tracking-[0.2em] text-club-green">Enjeu</span>{view.settings.prize || 'La gloire éternelle'}
          </div>
        </div>
        <div className="flex min-h-0 flex-1 gap-4">
          <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-2xl border border-night-600 bg-night-950">
            <BoardView view={view} mode={boardMode.mode} sound className="h-full w-full" />
            <div className="absolute right-3 top-3 flex gap-2">
              <FullscreenButton />
              <button className="chip bg-night-900/80 text-xs" onClick={boardMode.toggle}>{boardMode.mode === '3d' ? 'Vue 2D' : 'Vue 3D'}</button>
            </div>
          </div>
          <div className="flex w-32 shrink-0 items-center justify-center">
            <CardDecks view={view} width={92} />
          </div>
        </div>
        {/* Carte / mini-jeu par-dessus le plateau */}
        <AnimatePresence>
          {(view.pending || view.minigame) && (
            <motion.div key={view.minigame?.id ?? view.pending?.id} className="absolute inset-0 top-14 z-20 grid place-items-center overflow-y-auto rounded-2xl bg-night-950/90 p-6"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className={view.minigame ? 'w-full' : 'w-full max-w-xl'}>
                {view.minigame ? <MinigameView view={view} spectator /> : <PendingCard view={view} spectator />}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <aside className="hidden min-h-0 flex-col gap-3 overflow-y-auto xl:flex">
        <TurnBanner view={view} big />
        <div className="card grid place-items-center py-2">
          <Dice3D value={view.lastRoll?.raw ?? null} rollId={view.lastRoll?.id ?? null} size={90} />
          {view.lastRoll && <p className="text-white/60">{view.players.find((p) => p.id === view.lastRoll!.playerId)?.profile.name} : {view.lastRoll.raw}{view.lastRoll.value !== view.lastRoll.raw && ` → ${view.lastRoll.value}`}</p>}
        </div>
        <div className="card"><PlayersStrip view={view} vertical /></div>
        <div className="card"><LogList view={view} max={8} /></div>
        <div className="card"><TileLegend /></div>
      </aside>
      <PhotoFlash view={view} big />
    </div>
  );
}
