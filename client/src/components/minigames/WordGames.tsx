/** Pendu et Dessin express (dessin temps réel). */
import { motion } from 'framer-motion';
import { useCallback, useState } from 'react';
import type { Stroke } from '@shared/types';
import { send } from '../../lib/socket';
import { playerName } from '../Common';
import { DrawingCanvas, RemoteCanvas } from '../DrawingCanvas';
import type { GameProps } from './MinigameView';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function Gallows({ errors }: { errors: number }) {
  const parts = [
    <line key="1" x1="20" y1="130" x2="100" y2="130" />,
    <line key="2" x1="40" y1="130" x2="40" y2="15" />,
    <line key="3" x1="40" y1="15" x2="95" y2="15" />,
    <line key="4" x1="95" y1="15" x2="95" y2="35" />,
    <circle key="5" cx="95" cy="47" r="12" />,
    <line key="6" x1="95" y1="59" x2="95" y2="95" />,
    <g key="7"><line x1="95" y1="70" x2="78" y2="85" /><line x1="95" y1="70" x2="112" y2="85" /><line x1="95" y1="95" x2="82" y2="118" /><line x1="95" y1="95" x2="108" y2="118" /></g>,
  ];
  return (
    <svg viewBox="0 0 130 140" className="mx-auto h-32" stroke="#3ccf86" strokeWidth={2.5} strokeLinecap="round" fill="none">
      {parts.slice(0, errors)}
    </svg>
  );
}

export function PenduGame({ mg, me, act, view }: GameProps) {
  const d = mg.data as { mask: string[]; guessed: string[]; wrong: string[]; errors: number; maxErrors: number; category: string; last: { playerId: string; text: string; ok: boolean } | null };
  const [word, setWord] = useState('');
  const canPlay = !!me;
  return (
    <div className="space-y-4">
      <div className="card text-center">
        <p className="chip mx-auto mb-2 w-fit">{d.category}</p>
        <Gallows errors={d.errors} />
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {d.mask.map((c, i) => (
            <motion.span key={i} initial={false} animate={{ opacity: 1 }}
              className="grid h-11 w-8 place-items-end border-b border-white/40 font-display text-3xl font-semibold">
              {c === '_' ? '' : c}
            </motion.span>
          ))}
        </div>
        <p className="mt-3 text-sm text-white/60">Erreurs : {d.errors}/{d.maxErrors} {d.wrong.length > 0 && `· ${d.wrong.join(' ')}`}</p>
        {d.last && (
          <p className={`mt-1 text-sm ${d.last.ok ? 'text-club-green' : 'text-white/50'}`}>
            {playerName(view.players, d.last.playerId)} propose {d.last.text} {d.last.ok ? '· juste' : '· raté'}
          </p>
        )}
      </div>
      {canPlay && (
        <>
          <div className="grid grid-cols-7 gap-1.5">
            {ALPHABET.map((L) => {
              const used = d.guessed.includes(L);
              return (
                <button key={L} disabled={used} onClick={() => act({ kind: 'letter', letter: L })}
                  className={`rounded-lg border py-2.5 font-display text-lg font-medium ${used ? (d.mask.includes(L) ? 'border-club-green/50 text-club-green' : 'border-night-700 text-white/20') : 'border-night-600 hover:border-white/40'}`}>
                  {L}
                </button>
              );
            })}
          </div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (word.trim()) act({ kind: 'guess', text: word }); setWord(''); }}>
            <input className="input" placeholder="Le mot entier ? (−2 si faux)" value={word} onChange={(e) => setWord(e.target.value)} />
            <button className="btn-primary">OK</button>
          </form>
        </>
      )}
    </div>
  );
}

export function DessinGame({ mg, me, isActive, act, view }: GameProps) {
  const [guess, setGuess] = useState('');
  const guesses = (mg.data.guesses as { playerId: string; text: string; ok: boolean }[]) ?? [];
  const mask = (mg.data.mask as number[]) ?? [];
  const onSegment = useCallback((s: Stroke) => send('draw:stroke', { mgId: mg.id, stroke: s, partial: true }), [mg.id]);
  const onClear = useCallback(() => send('draw:clear', { mgId: mg.id }), [mg.id]);

  if (isActive && mg.secret) {
    return (
      <div className="space-y-3">
        <div className="card py-3 text-center">
          <span className="text-sm text-white/50">Dessine : </span>
          <span className="font-display text-2xl font-semibold text-club-green">{String(mg.secret.word)}</span>
        </div>
        <DrawingCanvas onSegment={onSegment} onClear={onClear} allowUndo={false} />
        <GuessList guesses={guesses} view={view} />
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="text-center">
        <span className="chip">{String(mg.data.category)}</span>
        <div className="mt-2 flex justify-center gap-3 font-display text-2xl tracking-widest text-white/60">
          {mask.map((n, i) => <span key={i}>{'_'.repeat(n).split('').join(' ')}</span>)}
        </div>
      </div>
      <RemoteCanvas mgId={mg.id} />
      {me && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (guess.trim()) act({ kind: 'guess', text: guess }); setGuess(''); }}>
          <input className="input" placeholder="Ta réponse…" value={guess} onChange={(e) => setGuess(e.target.value)} autoComplete="off" />
          <button className="btn-primary">➤</button>
        </form>
      )}
      <GuessList guesses={guesses} view={view} />
    </div>
  );
}

function GuessList({ guesses, view }: { guesses: { playerId: string; text: string; ok: boolean }[]; view: GameProps['view'] }) {
  if (!guesses.length) return null;
  return (
    <div className="card max-h-40 space-y-1 overflow-y-auto py-2 text-sm">
      {[...guesses].reverse().map((g, i) => (
        <div key={i} className={g.ok ? 'text-club-green' : 'text-white/70'}>
          <b>{playerName(view.players, g.playerId)}</b> : {g.text}
        </div>
      ))}
    </div>
  );
}
