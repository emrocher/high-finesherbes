/**
 * Cadre commun des mini-jeux : en-tête + timer, intro (règles), écran de jeu
 * dédié, vote « réussi / raté », résultat. `me === null` = écran plateau.
 */
import { motion } from 'framer-motion';
import { useEffect, type ComponentType } from 'react';
import type { MinigameAction, MinigameType, MinigameView as MG, RoomView } from '@shared/types';
import { send } from '../../lib/socket';
import { sfx, useAlarm, vibrate } from '../../lib/sounds';
import { Avatar, TimerRing, playerName } from '../Common';
import { EmojiArt, PlayingCard } from '../cards/PlayingCard';
import { AccentGame, ActSecretGame, DefiGame, NiOuiGame } from './ActGames';
import { CalculGame, EmojiMimeGame, EspritGame, EstimationGame, GroupResultDetails, MemoireGame, PortraitGame, QuiPourraitGame, ReflexeGame } from './GroupGames';
import { DessinGame, PenduGame } from './WordGames';

export interface GameProps {
  view: RoomView;
  mg: MG;
  me: string | null;
  isActive: boolean;
  act(a: MinigameAction): void;
}

const GAMES: Record<MinigameType, ComponentType<GameProps>> = {
  mime: ActSecretGame,
  emojimime: EmojiMimeGame,
  motinterdit: ActSecretGame,
  defi: DefiGame,
  accent: AccentGame,
  nioui: NiOuiGame,
  pendu: PenduGame,
  dessin: DessinGame,
  portrait: PortraitGame,
  reflexe: ReflexeGame,
  quipourrait: QuiPourraitGame,
  calcul: CalculGame,
  estimation: EstimationGame,
  memoire: MemoireGame,
  espritcommun: EspritGame,
  imitation: ActSecretGame,
  pitch: DefiGame,
  histoire: DefiGame,
  choree: DefiGame,
  serieux: NiOuiGame,
};

const PLAY_SECONDS: Record<MinigameType, number> = {
  mime: 60, emojimime: 120, motinterdit: 60, defi: 60, accent: 30, nioui: 45, pendu: 90, dessin: 75,
  portrait: 33, reflexe: 10, quipourrait: 25, calcul: 35, estimation: 25, memoire: 25, espritcommun: 25,
  imitation: 60, pitch: 40, histoire: 45, choree: 30, serieux: 40,
};

const PURPOSE: Record<MG['purpose'], { label: string; cls: string }> = {
  indica: { label: 'Indica', cls: 'text-club-green' },
  chill: { label: 'Mode Chill', cls: 'text-club-green' },
  collectif: { label: '4:20 · collectif', cls: 'text-club-green' },
  prison: { label: 'Évasion', cls: 'text-white/60' },
};

export function MinigameView({ view, spectator = false }: { view: RoomView; spectator?: boolean }) {
  const mg = view.minigame!;
  const me = spectator ? null : view.me;
  const isActive = !!me && mg.activeId === me;
  const active = view.players.find((p) => p.id === mg.activeId);
  const act = (action: MinigameAction) => send('mg:action', { id: mg.id, action });
  const Game = GAMES[mg.type];
  const props: GameProps = { view, mg, me, isActive, act };
  const total = mg.phase === 'intro' ? 120 : mg.phase === 'vote' ? (mg.type === 'portrait' ? 25 : 20)
    : mg.type === 'emojimime' && mg.data.stage === 'answer' ? 45 : PLAY_SECONDS[mg.type];

  useAlarm(mg.phase === 'play' && mg.type !== 'reflexe' ? mg.endsAt : null);

  useEffect(() => {
    if (mg.phase === 'play') sfx.go();
    if (mg.phase === 'result' && mg.result) {
      const good = mg.result.success ?? (me ? (mg.result.deltas[me] ?? 0) > 0 : true);
      good ? sfx.success() : sfx.fail();
      if (!spectator) vibrate(good ? [40, 40, 120] : 300);
    }
  }, [mg.phase, mg.result, me, spectator]);

  return (
    <div className={`mx-auto flex min-h-full flex-col gap-4 p-4 ${spectator ? 'max-w-4xl' : 'max-w-md'}`}>
      <header className="flex items-center gap-3">
        <div className="mono-emoji text-4xl">{mg.emoji}</div>
        <div className="min-w-0 flex-1">
          <span className={`text-[11px] uppercase tracking-[0.25em] ${PURPOSE[mg.purpose].cls}`}>{PURPOSE[mg.purpose].label}</span>
          <h1 className={`truncate font-display font-semibold ${spectator ? 'text-5xl' : 'text-2xl'}`}>{mg.title}</h1>
          {active && (
            <div className="mt-0.5 flex items-center gap-1.5 text-sm text-white/70">
              <Avatar player={active} code={view.code} size={20} /> {isActive ? 'C’est toi qui joues !' : `Joué par ${active.profile.name}`}
            </div>
          )}
        </div>
        {mg.endsAt && mg.phase !== 'result' && <TimerRing endsAt={mg.endsAt} total={total} size={spectator ? 84 : 60} />}
      </header>

      {mg.phase === 'intro' && <Intro {...props} spectator={spectator} seconds={PLAY_SECONDS[mg.type]} />}
      {mg.phase === 'play' && <Game {...props} />}
      {mg.phase === 'vote' && (mg.type === 'portrait' ? <Game {...props} /> : <YesNoVote {...props} />)}
      {mg.phase === 'result' && <Result {...props} spectator={spectator} />}
    </div>
  );
}

function Intro({ mg, isActive, view, spectator, me, act, seconds }: GameProps & { spectator: boolean; seconds: number }) {
  const starterId = mg.activeId ?? view.currentPlayerId;
  const canStart = !!me && (me === starterId || me === view.hostId);
  const drawn = mg.purpose === 'indica' || mg.purpose === 'chill';
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={drawn ? 'space-y-4 text-center' : 'card space-y-4 text-center'}>
      {drawn ? (
        <PlayingCard deck="indica" kicker={mg.purpose === 'chill' ? 'Indica · mode Chill' : 'Indica'} title={mg.title} big={spectator}
          art={<EmojiArt emoji={mg.emoji} big={spectator} />}>
          {mg.rules}
        </PlayingCard>
      ) : (
        <p className={`${spectator ? 'text-3xl' : 'text-lg'} leading-snug`}>{mg.rules}</p>
      )}
      {mg.purpose !== 'collectif' && mg.purpose !== 'prison' && (
        <p className="text-sm text-white/50">Réussi : +2 cases et +1 joker · Raté : −1 case</p>
      )}
      {mg.purpose === 'collectif' && <p className="text-sm text-white/50">Les gagnants avancent de 2 cases et gagnent un joker</p>}
      {mg.purpose === 'prison' && <p className="text-sm text-white/50">Réussi : tu sors de prison et tu lances le dé !</p>}
      {isActive && mg.secret && <p className="font-display text-lg text-club-green">Ton secret arrive. Cache ton écran.</p>}
      {mg.type === 'emojimime' && !isActive && <p className="font-display text-lg text-club-green">Ouvrez grand les yeux : il faudra retenir les 5 émojis dans l’ordre !</p>}
      {!isActive && mg.activeId && <p className="text-white/60">Prépare-toi, {playerName(view.players, mg.activeId)} va jouer !</p>}
      {canStart ? (
        <button className="btn-green w-full py-4 text-lg" onClick={() => { sfx.go(); act({ kind: 'start' }); }}>
          {me === starterId ? 'Prêt·e ? Lancer le chrono' : 'Lancer le chrono (hôte)'} · {seconds} s
        </button>
      ) : (
        <p className="eyebrow">{playerName(view.players, starterId)} lance le chrono de {seconds} s quand c’est prêt</p>
      )}
    </motion.div>
  );
}

function YesNoVote({ mg, me, act, view }: GameProps) {
  const canVote = !!me && mg.expected.includes(me);
  const voted = mg.mySubmission !== null && mg.mySubmission !== undefined;
  const reveal = mg.data.reveal as string | undefined;
  return (
    <div className="card space-y-4 text-center">
      {reveal && (
        <div>
          <p className="text-sm text-white/50">C’était :</p>
          <p className="font-display text-3xl font-semibold text-club-green">{reveal}</p>
        </div>
      )}
      <p className="text-lg">{playerName(view.players, mg.activeId)} a-t-il/elle réussi ?</p>
      {canVote && !voted ? (
        <div className="grid grid-cols-2 gap-3">
          <button className="btn-green py-6 text-xl" onClick={() => act({ kind: 'vote', value: true })}>Réussi</button>
          <button className="btn-ghost py-6 text-xl" onClick={() => act({ kind: 'vote', value: false })}>Raté</button>
        </div>
      ) : (
        <p className="text-white/60">{voted ? 'Vote enregistré' : 'Les autres votent…'} ({mg.submitted.length}/{mg.expected.length})</p>
      )}
    </div>
  );
}

function Result(props: GameProps & { spectator: boolean }) {
  const { mg, view, spectator } = props;
  const r = mg.result!;
  const good = r.success ?? true;
  const deltas = Object.entries(r.deltas).filter(([, d]) => d !== 0);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}
      className="card space-y-4 text-center">
      <p className={`text-[11px] uppercase tracking-[0.3em] ${good ? 'text-club-green' : 'text-white/50'}`}>{r.success === null ? 'Résultat' : good ? 'Réussi' : 'Raté'}</p>
      <p className={`font-display font-semibold ${spectator ? 'text-4xl' : 'text-xl'}`}>{r.text}</p>
      {r.reveal && <p className="text-white/70">Réponse : <b className="text-club-green">{r.reveal}</b></p>}
      <GroupResultDetails {...props} />
      {deltas.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2">
          {deltas.map(([id, d]) => (
            <span key={id} className={`chip ${d > 0 ? 'border-club-green/50 text-club-green' : 'text-white/60'}`}>
              {playerName(view.players, id)} {d > 0 ? `+${d}` : d} {r.jokers[id] ? ` · joker +${r.jokers[id]}` : ''}
            </span>
          ))}
        </div>
      )}
    </motion.div>
  );
}
