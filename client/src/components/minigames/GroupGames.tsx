/**
 * Mini-jeux où tout le monde participe sur son téléphone :
 * Portrait express, Réflexe, Qui pourrait…, Calcul, Estimation, Mémoire, Émojis mimés, Esprit commun.
 */
import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { Avatar, playerName, useCountdown } from '../Common';
import { DrawingCanvas, type DrawingHandle } from '../DrawingCanvas';
import { sfx, vibrate } from '../../lib/sounds';
import type { GameProps } from './MinigameView';

const Waiting = ({ mg }: { mg: GameProps['mg'] }) => (
  <p className="text-center text-white/60">Envoyé. En attente des autres ({mg.submitted.length}/{mg.expected.length})</p>
);

const hasSubmitted = (mg: GameProps['mg'], me: string | null) => !!me && mg.submitted.includes(me);
const canSubmit = (mg: GameProps['mg'], me: string | null) => !!me && mg.expected.includes(me) && !mg.submitted.includes(me);

// ───────────────────────── Portrait express ─────────────────────────

export function PortraitGame({ mg, me, act, view }: GameProps) {
  const ref = useRef<DrawingHandle>(null);
  const left = useCountdown(mg.endsAt);
  const sent = useRef(false);
  const assignments = mg.data.assignments as Record<string, string>;
  const targetId = me ? assignments[me] : null;
  const target = view.players.find((p) => p.id === targetId);

  const submit = () => {
    if (sent.current || !ref.current) return;
    sent.current = true;
    act({ kind: 'drawing', dataUrl: ref.current.getDataUrl(320) });
  };
  // Envoi automatique à la fin du chrono.
  useEffect(() => {
    if (mg.phase === 'play' && left <= 1 && mg.endsAt && canSubmit(mg, me)) submit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);

  if (mg.phase === 'vote') return <PortraitGallery mg={mg} me={me} act={act} view={view} isActive={false} />;
  if (!me) {
    return <p className="card text-center text-xl">Tout le monde dessine un portrait… ({mg.submitted.length}/{mg.expected.length})</p>;
  }
  if (hasSubmitted(mg, me) || sent.current) return <Waiting mg={mg} />;
  return (
    <div className="space-y-3">
      <div className="card flex items-center gap-3 py-2">
        {target && <Avatar player={target} code={view.code} size={48} />}
        <p className="font-display text-lg">Dessine <b className="text-club-green">{target?.profile.name ?? '???'}</b></p>
      </div>
      <DrawingCanvas ref={ref} />
      <button className="btn-green w-full" onClick={submit}>Envoyer mon dessin</button>
    </div>
  );
}

function PortraitGallery({ mg, me, act, view }: GameProps) {
  const gallery = (mg.data.gallery as { authorId: string; targetId: string }[]) ?? [];
  const votes = (mg.data.votes as Record<string, number>) ?? {};
  const voting = mg.phase === 'vote' && canSubmit(mg, me);
  return (
    <div className="space-y-3">
      {mg.phase === 'vote' && (
        <p className="text-center text-lg">{voting ? 'Vote pour le meilleur portrait (pas le tien)' : `Votes : ${mg.submitted.length}/${mg.expected.length}`}</p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {gallery.map((g) => {
          const mine = g.authorId === me;
          return (
            <motion.button key={g.authorId} whileTap={{ scale: 0.98 }} disabled={!voting || (mine && gallery.length > 1)}
              onClick={() => act({ kind: 'votePlayer', playerId: g.authorId })}
              className={`overflow-hidden rounded-xl border bg-night-800 text-left ${mg.mySubmission === g.authorId ? 'border-club-green' : 'border-night-600'}`}>
              <img src={`/api/drawing/${view.code}/${mg.id}/${g.authorId}`} alt="" className="aspect-square w-full object-cover" />
              <div className="p-2 text-xs">
                <div>Portrait de <b>{playerName(view.players, g.targetId)}</b></div>
                <div className="text-white/50">par {playerName(view.players, g.authorId)}{mg.phase === 'result' ? ` · ${votes[g.authorId] ?? 0} vote(s)` : ''}</div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

// ───────────────────────── Réflexe ─────────────────────────

export function ReflexeGame({ mg, me, act }: GameProps) {
  const goAt = mg.data.goAt as number | null;
  const seenAt = useRef<number | null>(null);
  const [myTime, setMyTime] = useState<number | null>(null);
  const [early, setEarly] = useState(false);

  useEffect(() => {
    if (goAt && seenAt.current === null) {
      seenAt.current = performance.now();
      sfx.go();
      vibrate(100);
    }
  }, [goAt]);

  if (!me) {
    return (
      <div className={`card grid h-64 place-items-center text-center font-display text-5xl ${goAt ? 'bg-club-green text-night-950' : ''}`}>
        {goAt ? `Tapez (${mg.submitted.length}/${mg.expected.length})` : 'Attendez…'}
      </div>
    );
  }
  if (hasSubmitted(mg, me) || myTime !== null || early) {
    return (
      <div className="card text-center font-display text-3xl">
        {early ? 'Trop tôt. Faux départ.' : `${myTime ?? '…'} ms`}
        <p className="mt-2 font-sans text-base text-white/50">En attente des autres…</p>
      </div>
    );
  }
  const tap = () => {
    if (!goAt || seenAt.current === null) {
      setEarly(true);
      act({ kind: 'tap', reactionMs: 0, early: true });
      return;
    }
    const ms = Math.round(performance.now() - seenAt.current);
    setMyTime(ms);
    act({ kind: 'tap', reactionMs: ms, early: false });
  };
  return (
    <button onPointerDown={tap}
      className={`grid h-[55vh] w-full place-items-center rounded-3xl border font-display text-5xl font-semibold ${goAt ? 'border-club-green bg-club-green text-night-950' : 'border-night-600 bg-night-800 text-white/50'}`}>
      {goAt ? 'TAPE' : 'Attends…'}
    </button>
  );
}

// ───────────────────────── Qui pourrait… ─────────────────────────

export function QuiPourraitGame({ mg, me, act, view }: GameProps) {
  return (
    <div className="space-y-4">
      <p className="card text-center font-display text-2xl font-semibold leading-snug">{String(mg.data.question)}</p>
      {canSubmit(mg, me) ? (
        <div className="grid grid-cols-2 gap-2">
          {view.players.map((p) => (
            <button key={p.id} onClick={() => act({ kind: 'votePlayer', playerId: p.id })}
              className="flex items-center gap-2 rounded-xl border border-night-600 p-2 hover:border-club-green">
              <Avatar player={p} code={view.code} size={36} />
              <span className="truncate font-medium">{p.profile.name}</span>
            </button>
          ))}
        </div>
      ) : (
        <Waiting mg={mg} />
      )}
      <p className="text-center text-xs text-white/40">Vote anonyme — seul le total est révélé</p>
    </div>
  );
}

// ───────────────────────── Calcul ─────────────────────────

export function CalculGame({ mg, me, act }: GameProps) {
  const qs = mg.data.questions as string[];
  const [ans, setAns] = useState<string[]>(qs.map(() => ''));
  if (!canSubmit(mg, me)) return me ? <Waiting mg={mg} /> : <QuestionsBoard qs={qs} />;
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); act({ kind: 'answer', value: ans }); }}>
      {qs.map((q, i) => (
        <label key={i} className="flex items-center gap-3 rounded-2xl bg-white/5 p-2 pl-4">
          <span className="flex-1 font-display text-2xl">{q} =</span>
          <input className="input w-28 text-center text-2xl" inputMode="numeric" value={ans[i]} autoFocus={i === 0}
            onChange={(e) => setAns(ans.map((a, j) => (j === i ? e.target.value.replace(/[^0-9-]/g, '') : a)))} />
        </label>
      ))}
      <button className="btn-green w-full">Valider</button>
    </form>
  );
}

const QuestionsBoard = ({ qs }: { qs: string[] }) => (
  <div className="card grid grid-cols-1 gap-2 text-center font-display text-4xl">{qs.map((q) => <div key={q}>{q} = ?</div>)}</div>
);

// ───────────────────────── Estimation ─────────────────────────

export function EstimationGame({ mg, me, act }: GameProps) {
  const [v, setV] = useState('');
  return (
    <div className="space-y-4">
      <p className="card text-center font-display text-2xl font-bold leading-snug">{String(mg.data.question)}</p>
      {canSubmit(mg, me) ? (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v) act({ kind: 'answer', value: v }); }}>
          <input className="input text-center text-2xl" inputMode="decimal" placeholder={String(mg.data.unit || 'ta réponse')} value={v}
            onChange={(e) => setV(e.target.value)} autoFocus />
          <button className="btn-green">OK</button>
        </form>
      ) : me && <Waiting mg={mg} />}
    </div>
  );
}

// ───────────────────────── Mémoire ─────────────────────────

export function MemoireGame({ mg, me, act }: GameProps) {
  const [seq, setSeq] = useState<string[]>([]);
  const showing = mg.data.showing as boolean;
  const sequence = mg.data.sequence as string[] | undefined;
  const options = mg.data.options as string[];
  const len = mg.data.length as number;

  if (showing && sequence) {
    return (
      <div className="card text-center">
        <p className="mb-3 text-white/60">Mémorise !</p>
        <div className="flex flex-wrap justify-center gap-2 text-5xl">
          {sequence.map((e, i) => (
            <motion.span key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.1 }}>{e}</motion.span>
          ))}
        </div>
      </div>
    );
  }
  if (!canSubmit(mg, me)) return me ? <Waiting mg={mg} /> : <p className="card text-center text-3xl">À vous de reproduire la séquence…</p>;
  return (
    <div className="space-y-4">
      <div className="card flex min-h-[72px] flex-wrap items-center justify-center gap-2 text-4xl">
        {Array.from({ length: len }, (_, i) => <span key={i} className="grid h-12 w-12 place-items-center rounded-xl bg-white/5">{seq[i] ?? ''}</span>)}
      </div>
      <div className="grid grid-cols-5 gap-2 text-4xl">
        {options.map((e) => (
          <button key={e} className="rounded-2xl bg-white/10 py-3 active:scale-90" disabled={seq.length >= len} onClick={() => setSeq([...seq, e])}>{e}</button>
        ))}
      </div>
      <div className="flex gap-2">
        <button className="btn-ghost" onClick={() => setSeq(seq.slice(0, -1))}>↩️</button>
        <button className="btn-green flex-1" disabled={seq.length !== len} onClick={() => act({ kind: 'answer', value: seq })}>Valider</button>
      </div>
    </div>
  );
}

// ───────────────────────── Émojis mimés ─────────────────────────

export function EmojiMimeGame({ mg, me, act, view, isActive }: GameProps) {
  const [seq, setSeq] = useState<string[]>([]);
  const stage = mg.data.stage as 'mime' | 'answer';
  const step = mg.data.step as number;
  const len = mg.data.length as number;
  const options = mg.data.options as string[];
  const who = playerName(view.players, mg.activeId);
  const dots = (
    <div className="flex justify-center gap-2">
      {Array.from({ length: len }, (_, i) => (
        <span key={i} className={`h-3 w-3 rounded-full ${i < step ? 'bg-club-green' : i === step && stage === 'mime' ? 'bg-white' : 'bg-white/15'}`} />
      ))}
    </div>
  );

  if (stage === 'mime') {
    const secret = (mg.secret?.seq as string[] | undefined) ?? null;
    if (isActive && secret) {
      const last = step >= len - 1;
      return (
        <div className="space-y-4">
          <div className="card space-y-3 text-center">
            <p className="text-sm uppercase tracking-widest text-white/50">Mime l’émoji {step + 1}/{len} · sans un bruit</p>
            <motion.p key={step} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-8xl">{secret[step]}</motion.p>
            {dots}
            <p className="text-xs text-white/40">Toute la suite : {secret.join(' ')}</p>
          </div>
          <p className="text-center text-sm text-white/50">Ne montre pas ton écran.</p>
          <button className="btn-green w-full text-xl" onClick={() => act({ kind: 'done' })}>{last ? 'Fini, à eux d’écrire !' : 'Émoji suivant →'}</button>
        </div>
      );
    }
    return (
      <div className="card space-y-4 text-center">
        <div className="mono-emoji text-5xl">🙊</div>
        <p className="font-display text-2xl">{who} mime l’émoji {Math.min(step + 1, len)}/{len}</p>
        {dots}
        <p className="text-white/60">Retenez bien la suite dans l’ordre : il faudra la réécrire !</p>
      </div>
    );
  }

  if (isActive || !me) {
    return <p className="card text-center text-xl">Les autres réécrivent la suite d’émojis… ({mg.submitted.length}/{mg.expected.length})</p>;
  }
  if (!canSubmit(mg, me)) return <Waiting mg={mg} />;
  return (
    <div className="space-y-4">
      <p className="text-center text-white/70">Réécris les émojis mimés par {who}, dans l’ordre</p>
      <div className="card flex min-h-[72px] flex-wrap items-center justify-center gap-2 text-4xl">
        {Array.from({ length: len }, (_, i) => <span key={i} className="grid h-12 w-12 place-items-center rounded-xl bg-white/5">{seq[i] ?? ''}</span>)}
      </div>
      <div className="grid grid-cols-4 gap-2 text-4xl">
        {options.map((e) => (
          <button key={e} className="rounded-2xl bg-white/10 py-3 active:scale-90 disabled:opacity-30" disabled={seq.length >= len || seq.includes(e)} onClick={() => setSeq([...seq, e])}>{e}</button>
        ))}
      </div>
      <div className="flex gap-2">
        <button className="btn-ghost" onClick={() => setSeq(seq.slice(0, -1))}>↩️</button>
        <button className="btn-green flex-1" disabled={seq.length !== len} onClick={() => act({ kind: 'answer', value: seq })}>Valider</button>
      </div>
    </div>
  );
}

// ───────────────────────── Esprit commun ─────────────────────────

export function EspritGame({ mg, me, act }: GameProps) {
  const [v, setV] = useState('');
  return (
    <div className="space-y-4">
      <p className="card text-center font-display text-3xl font-bold text-club-green">{String(mg.data.theme)}</p>
      {canSubmit(mg, me) ? (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) act({ kind: 'answer', value: v }); }}>
          <input className="input text-xl" placeholder="Le premier mot qui te vient" value={v} onChange={(e) => setV(e.target.value)} autoFocus maxLength={30} />
          <button className="btn-green">OK</button>
        </form>
      ) : me && <Waiting mg={mg} />}
    </div>
  );
}

// ───────────────────────── Détails des résultats ─────────────────────────

export function GroupResultDetails({ mg, view, me, act, isActive }: GameProps) {
  const name = (id: string) => playerName(view.players, id);
  const d = mg.data;
  const rows = (entries: [string, string | number][]) => (
    <div className="mx-auto max-w-sm space-y-1 text-left">
      {entries.map(([id, v]) => (
        <div key={id} className="flex justify-between rounded-xl bg-white/5 px-3 py-1.5 text-sm">
          <span>{name(id)}</span><b>{v}</b>
        </div>
      ))}
    </div>
  );
  switch (mg.type) {
    case 'portrait':
      return <PortraitGallery mg={mg} me={me} act={act} view={view} isActive={isActive} />;
    case 'reflexe': {
      const t = (d.times as Record<string, number | null>) ?? {};
      return rows(Object.entries(t).sort((a, b) => (a[1] ?? 1e9) - (b[1] ?? 1e9)).map(([id, v]) => [id, v === null ? '—' : v < 0 ? 'Faux départ' : `${v} ms`]));
    }
    case 'quipourrait': {
      const c = (d.counts as Record<string, number>) ?? {};
      return rows(Object.entries(c).sort((a, b) => b[1] - a[1]).map(([id, v]) => [id, `${v} vote${v > 1 ? 's' : ''}`]));
    }
    case 'calcul': {
      const s = (d.scores as Record<string, number>) ?? {};
      return (
        <>
          <p className="text-sm text-white/50">{(d.questions as string[]).map((q, i) => `${q} = ${(d.solutions as number[])?.[i]}`).join(' · ')}</p>
          {rows(Object.entries(s).sort((a, b) => b[1] - a[1]).map(([id, v]) => [id, `${v}/5`]))}
        </>
      );
    }
    case 'estimation': {
      const a = (d.answers as Record<string, number>) ?? {};
      const sol = d.solution as number;
      return rows(Object.entries(a).sort((x, y) => Math.abs(x[1] - sol) - Math.abs(y[1] - sol)).map(([id, v]) => [id, `${v} (écart ${Math.abs(v - sol)})`]));
    }
    case 'memoire': {
      const s = (d.scores as Record<string, number>) ?? {};
      return rows(Object.entries(s).sort((a, b) => b[1] - a[1]).map(([id, v]) => [id, `${v}/6`]));
    }
    case 'emojimime': {
      const s = (d.scores as Record<string, number>) ?? {};
      const a = (d.answers as Record<string, string[]>) ?? {};
      const len = (d.length as number) ?? 5;
      return rows(Object.entries(s).sort((x, y) => y[1] - x[1]).map(([id, v]) => [id, `${(a[id] ?? []).join('') || '—'}  ${v}/${len}`]));
    }
    case 'espritcommun': {
      const a = (d.answers as Record<string, string>) ?? {};
      const m = (d.matched as string[]) ?? [];
      return rows(Object.entries(a).map(([id, v]) => [id, `${v}${m.includes(id) ? ' ✓' : ''}`]));
    }
    default:
      return null;
  }
}
