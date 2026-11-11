/** Vue joueur (mobile) pendant la partie. */
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { RoomView } from '@shared/types';
import { BoardView, useBoardMode } from '../components/BoardView';
import { FullscreenButton } from '../components/FullscreenButton';
import { CardDecks } from '../components/cards/CardDecks';
import { Overlay } from '../components/Common';
import { Dice3D, useShake } from '../components/Dice3D';
import { MinigameView } from '../components/minigames/MinigameView';
import { PendingCard } from '../components/PendingCard';
import { LogList, PlayersStrip, TurnBanner } from '../components/Players';
import { call, send } from '../lib/socket';
import { clearSession } from '../lib/session';
import { isMuted, setMuted, sfx, vibrate } from '../lib/sounds';
import { useGame } from '../lib/store';
import { TileLegend } from './BoardScreen';

export function GameView({ view }: { view: RoomView }) {
  const nav = useNavigate();
  const me = view.players.find((p) => p.id === view.me)!;
  const myTurn = view.currentPlayerId === view.me;
  const canRoll = myTurn && view.turnStep === 'roll' && !view.pending && !view.minigame;
  const [fullView, setFullView] = useState(false);
  const [menu, setMenu] = useState(false);
  const [muted, setMutedState] = useState(isMuted());
  const rolling = useRef(false);
  const isHost = view.hostId === view.me;
  const board = useBoardMode();

  // Petit signal quand c'est mon tour.
  const lastTurnNonce = useRef<number>(-1);
  useEffect(() => {
    if (canRoll && lastTurnNonce.current !== view.turnNonce) {
      lastTurnNonce.current = view.turnNonce;
      sfx.turn();
      vibrate([60, 60, 60]);
    }
  }, [canRoll, view.turnNonce]);

  const roll = async () => {
    if (!canRoll || rolling.current) return;
    rolling.current = true;
    await call('game:roll', { nonce: view.turnNonce });
    rolling.current = false;
  };
  const shake = useShake(roll, canRoll && !me.jailed);

  const leave = () => {
    if (!confirm('Quitter la partie en cours ?')) return;
    send('room:leave');
    clearSession();
    useGame.setState({ view: null });
    nav('/');
  };

  const roll_ = view.lastRoll;

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col gap-3 px-4 pb-6 pt-3">
      {/* Barre du haut */}
      <header className="flex items-center gap-2">
        <div className="min-w-0 flex-1 truncate rounded-xl border border-night-600 px-3 py-1.5 text-sm">
          <span className="mr-2 text-[10px] uppercase tracking-[0.2em] text-club-green">Enjeu</span>
          <span className="text-white/80">{view.settings.prize || 'La gloire éternelle'}</span>
        </div>
        <span className="chip shrink-0">Jokers {me.jokers}</span>
        <button className="chip shrink-0" onClick={() => setMenu(true)}>☰</button>
      </header>

      <TurnBanner view={view} />

      {/* Plateau (zoom sur mon pion ou vue complète) + tas de cartes à côté */}
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1 overflow-hidden rounded-2xl border border-night-600 bg-night-950">
          <BoardView view={view} mode={board.mode} focusId={fullView ? null : me.id} sound soundFor={me.id} className="h-[46vh] w-full" />
          <div className="absolute right-2 top-2 flex gap-1.5">
            <FullscreenButton label={false} />
            <button className="chip bg-night-900/80 text-xs" onClick={board.toggle}>{board.mode === '3d' ? '2D' : '3D'}</button>
            <button className="chip bg-night-900/80 text-xs" onClick={() => setFullView(!fullView)}>{fullView ? 'Mon pion' : 'Tout le plateau'}</button>
          </div>
          <div className="pointer-events-none absolute bottom-2 left-2 chip bg-night-900/80 text-xs">Case {me.position}/59</div>
          {board.mode === '3d' && <div className="pointer-events-none absolute bottom-2 right-2 text-[10px] text-white/35">Glisse pour tourner · touche une case</div>}
        </div>
        <div className="flex w-[64px] shrink-0 items-center justify-center">
          <CardDecks view={view} width={44} />
        </div>
      </div>

      {/* Zone d'action */}
      <section className="card flex flex-col items-center gap-2 py-3">
        <Dice3D value={roll_?.raw ?? null} rollId={roll_?.id ?? null} size={70} />
        {roll_ && roll_.value !== roll_.raw && <p className="text-sm text-white/60">→ compte pour {roll_.value}</p>}
        {canRoll ? (
          me.jailed ? (
            <div className="w-full space-y-2 text-center">
              <p className="text-sm text-white/70">🔒 En prison ({me.jailTurns}/3) : fais un 6 ou relève un défi</p>
              <div className="grid grid-cols-2 gap-2">
                <button className="btn-primary" onClick={roll}>Tenter le 6</button>
                <button className="btn-ghost" onClick={() => send('game:jailChallenge', { nonce: view.turnNonce })}>Défi d’évasion</button>
              </div>
            </div>
          ) : (
            <div className="w-full space-y-2 text-center">
              <button className="btn-primary w-full py-4 text-lg" onClick={roll}>Lancer le dé</button>
              {shake.needsRequest ? (
                <button className="text-xs text-white/50 underline" onClick={shake.request}>Activer « secouer pour lancer »</button>
              ) : shake.permission === 'granted' ? (
                <p className="text-xs text-white/50">…ou secoue ton téléphone</p>
              ) : null}
            </div>
          )
        ) : (
          <p className="text-center text-sm text-white/60">
            {view.turnStep === 'moving' ? '🚶 Déplacement…' : myTurn ? '⏳ Résolution de la case…' : `⏳ ${view.players.find((p) => p.id === view.currentPlayerId)?.profile.name ?? '…'} joue`}
          </p>
        )}
      </section>

      <PlayersStrip view={view} />

      <section className="card">
        <h3 className="eyebrow mb-3">Journal</h3>
        <LogList view={view} />
      </section>

      {/* Carte d'effet */}
      <AnimatePresence>
        {view.pending && !view.minigame && (
          <Overlay key={view.pending.id}>
            <PendingCard view={view} />
          </Overlay>
        )}
      </AnimatePresence>

      {/* Mini-jeu plein écran */}
      <AnimatePresence>
        {view.minigame && (
          <motion.div key={view.minigame.id} className="fixed inset-0 z-50 overflow-y-auto bg-night-950"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <MinigameView view={view} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Menu */}
      <AnimatePresence>
        {menu && (
          <Overlay onClose={() => setMenu(false)}>
            <div className="card space-y-3">
              <h2 className="font-display text-xl font-bold">Menu</h2>
              <button className="btn-ghost w-full" onClick={() => { setMuted(!muted); setMutedState(!muted); }}>
                {muted ? 'Son coupé' : 'Son activé'}
              </button>
              <a className="btn-ghost w-full" href={`/board/${view.code}`} target="_blank" rel="noreferrer">Ouvrir l’écran plateau</a>
              {isHost && (
                <button className="btn-ghost w-full" onClick={() => { if (confirm('Forcer le passage au joueur suivant ?')) send('host:skip'); setMenu(false); }}>
                  Débloquer : passer le tour (hôte)
                </button>
              )}
              <details className="rounded-2xl bg-white/5 p-3">
                <summary className="cursor-pointer font-semibold">Légende des cases</summary>
                <div className="mt-2"><TileLegend /></div>
              </details>
              <button className="btn-danger w-full" onClick={leave}>Quitter la partie</button>
              <button className="btn-ghost w-full" onClick={() => setMenu(false)}>Fermer</button>
            </div>
          </Overlay>
        )}
      </AnimatePresence>
    </div>
  );
}
