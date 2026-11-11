/**
 * Mini-jeux « IRL » : le joueur actif fait quelque chose, les autres jugent.
 * Mime, Mot interdit, Imitation, Défi live, Accent, Ni oui ni non.
 */
import { motion } from 'framer-motion';
import { playerName } from '../Common';
import type { GameProps } from './MinigameView';

const DoneButton = ({ act, label = 'J’ai fini' }: Pick<GameProps, 'act'> & { label?: string }) => (
  <button className="btn-green w-full text-xl" onClick={() => act({ kind: 'done' })}>{label}</button>
);

/** Mime / Imitation / Mot interdit : secret visible uniquement par l'acteur. */
export function ActSecretGame({ mg, isActive, act, view, me }: GameProps) {
  const who = playerName(view.players, mg.activeId);
  if (isActive && mg.secret) {
    const s = mg.secret as { word?: string; category?: string; forbidden?: string[] };
    return (
      <div className="space-y-4">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card border-club-green/50 text-center">
          <p className="text-sm uppercase tracking-widest text-white/50">
            {mg.type === 'mime' ? `Mime : ${s.category}` : mg.type === 'imitation' ? 'Imite (sans dire son nom)' : 'Fais deviner'}
          </p>
          <p className="mt-3 font-display text-4xl font-semibold text-club-green">{s.word}</p>
          {s.forbidden && (
            <div className="mt-4 space-y-1">
              <p className="eyebrow">Mots interdits</p>
              {s.forbidden.map((f) => <p key={f} className="font-display text-2xl text-white/70 line-through decoration-1">{f}</p>)}
            </div>
          )}
        </motion.div>
        <p className="text-center text-sm text-white/50">Ne montre pas ton écran.</p>
        <DoneButton act={act} label="Ils ont trouvé" />
      </div>
    );
  }
  const verb = mg.type === 'mime' ? 'mime' : mg.type === 'imitation' ? 'imite quelqu’un' : 'fait deviner un mot';
  return (
    <div className="card space-y-3 text-center">
      <div className="mono-emoji text-5xl">{mg.emoji}</div>
      <p className="font-display text-2xl">{who} {verb} !</p>
      {mg.type === 'mime' && <p className="chip mx-auto w-fit">Catégorie : {String(mg.data.category)}</p>}
      <p className="text-white/60">{me ? 'Devinez à voix haute' : 'Devinez à voix haute !'}</p>
    </div>
  );
}

export function DefiGame({ mg, isActive, act, view }: GameProps) {
  return (
    <div className="space-y-4">
      <div className="card text-center">
        <p className="text-sm uppercase tracking-widest text-white/50">
          {mg.data.label ? `${String(mg.data.label)}${isActive ? '' : ` · ${playerName(view.players, mg.activeId)}`}` : isActive ? 'Ton défi' : `Défi de ${playerName(view.players, mg.activeId)}`}
        </p>
        <p className="mt-3 font-display text-3xl font-bold leading-tight text-white">{String(mg.data.text)}</p>
      </div>
      {isActive && <DoneButton act={act} label="Défi terminé" />}
    </div>
  );
}

export function AccentGame({ mg, isActive, act, view }: GameProps) {
  return (
    <div className="space-y-4">
      <div className="card space-y-3 text-center">
        <p className="text-sm text-white/60">{isActive ? 'Lis à voix haute avec l’accent' : `${playerName(view.players, mg.activeId)} lit avec l’accent`}</p>
        <p className="font-display text-3xl font-bold text-club-green">{String(mg.data.accent)}</p>
        <p className="rounded-2xl bg-white/5 p-4 text-xl italic">« {String(mg.data.phrase)} »</p>
      </div>
      {isActive && <DoneButton act={act} label="J’ai fini" />}
    </div>
  );
}

export function NiOuiGame({ mg, isActive, act, view, me }: GameProps) {
  const who = playerName(view.players, mg.activeId);
  if (isActive) {
    return (
      <div className="card space-y-3 text-center">
        <div className="mono-emoji text-5xl">{mg.type === 'serieux' ? '😐' : '🙊'}</div>
        <p className="font-display text-3xl font-bold">{mg.type === 'serieux' ? 'Garde ton sérieux' : 'Ni oui, ni non !'}</p>
        <p className="text-white/60">{mg.type === 'serieux' ? `${String(mg.data.text)} Pas un sourire !` : 'Réponds à toutes leurs questions sans jamais dire « oui » ni « non ». Tiens bon !'}</p>
      </div>
    );
  }
  return (
    <div className="space-y-4 text-center">
      <p className="text-lg">{mg.type === 'serieux' ? <>Faites rire <b>{who}</b> (sans toucher) !</> : <>Posez des questions pièges à <b>{who}</b> !</>}</p>
      {me && (
        <motion.button whileTap={{ scale: 0.97 }} className="mx-auto grid h-48 w-48 place-items-center rounded-full border border-club-green font-display text-3xl font-semibold tracking-[0.2em] text-club-green active:bg-club-green active:text-night-950"
          onClick={() => act({ kind: 'buzz' })}>
          BUZZ
        </motion.button>
      )}
      <p className="text-sm text-white/50">{mg.type === 'serieux' ? 'Appuie au premier sourire' : 'Appuie dès qu’il/elle dit oui ou non'}</p>
    </div>
  );
}
