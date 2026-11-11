/** Accueil : créer, rejoindre, ouvrir l'écran plateau, reprendre une partie. */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CODE_LENGTH } from '@shared/constants';
import { Wordmark } from '../components/AgeGate';
import { loadSession } from '../lib/session';
import { knownAlbums } from '../lib/albums';

export function Home() {
  const nav = useNavigate();
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<'join' | 'board' | null>(null);
  const session = loadSession();
  const albums = knownAlbums();
  const clean = code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, CODE_LENGTH);

  const go = () => {
    if (clean.length !== CODE_LENGTH) return;
    nav(mode === 'board' ? `/board/${clean}` : `/join/${clean}`);
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-sm flex-col justify-between px-6 py-12">
      <div className="pt-[8vh] text-center">
        <p className="eyebrow">Club privé · 2 à 10 membres</p>
        <h1 className="mt-6 text-6xl leading-[1.02] text-white"><Wordmark /></h1>
        <div className="mx-auto mt-7 h-px w-16 bg-club-green" />
        <p className="mt-7 text-sm leading-relaxed text-white/50">
          Le jeu de plateau entre amis.<br />Un téléphone par joueur, un écran pour le plateau.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {session && (
          <button className="btn-ghost justify-between" onClick={() => nav(`/room/${session.code}`)}>
            <span>Reprendre la partie</span>
            <span className="font-mono tracking-widest text-club-green">{session.code}</span>
          </button>
        )}
        <button className="btn-primary py-4" onClick={() => nav('/create')}>Ouvrir une table</button>
        {albums.length > 0 && !mode && (
          <details className="rounded-xl border border-night-600 px-4 py-3">
            <summary className="cursor-pointer text-sm text-white/70">📒 Albums photo des soirées ({albums.length})</summary>
            <ul className="mt-2 divide-y divide-night-700">
              {albums.map((a) => (
                <li key={a.id}><button className="flex w-full justify-between py-2 text-left text-sm" onClick={() => nav(`/album/${a.id}`)}>
                  <span className="text-white">{a.name}</span><span className="text-white/40">{new Date(a.seenAt).toLocaleDateString('fr-FR')}</span>
                </button></li>
              ))}
            </ul>
          </details>
        )}
        {mode === null ? (
          <div className="grid grid-cols-2 gap-3">
            <button className="btn-ghost" onClick={() => setMode('join')}>Rejoindre</button>
            <button className="btn-ghost" onClick={() => setMode('board')}>Écran plateau</button>
          </div>
        ) : (
          <form className="card space-y-3" onSubmit={(e) => { e.preventDefault(); go(); }}>
            <label className="eyebrow block">
              {mode === 'join' ? 'Code de la table' : 'Code à afficher sur ce grand écran'}
            </label>
            <input autoFocus className="input text-center font-mono text-3xl uppercase tracking-[0.5em]" placeholder="·····"
              value={clean} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" autoComplete="off" />
            <div className="flex gap-2">
              <button type="button" className="btn-ghost flex-1" onClick={() => setMode(null)}>Retour</button>
              <button className="btn-primary flex-1" disabled={clean.length !== CODE_LENGTH}>{mode === 'join' ? 'Entrer' : 'Afficher'}</button>
            </div>
          </form>
        )}
        <p className="mt-4 text-center text-[11px] leading-relaxed text-white/30">
          Réservé aux majeurs. Chaque carte peut être refusée avec un joker. Mode sans conso disponible. Buvez de l’eau.
        </p>
      </div>
    </div>
  );
}
