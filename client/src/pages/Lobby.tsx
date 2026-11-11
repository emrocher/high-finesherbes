/** Lobby : code + QR, joueurs en temps réel, réglages de l'hôte, lancement. */
import { knownAlbums, useRememberAlbum } from '../lib/albums';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BOARD_INTENSITIES, MAX_PLAYERS, MIN_PLAYERS, TOLERANCES } from '@shared/constants';
import type { Profile, RoomView } from '@shared/types';
import { Avatar, Overlay } from '../components/Common';
import { Pawn } from '../components/Pawn';
import { call, send } from '../lib/socket';
import { clearSession, loadAvatar, saveAvatar, saveProfile } from '../lib/session';
import { useGame } from '../lib/store';
import { ProfileEditor } from './ProfileSetup';

export const joinUrl = (code: string) => `${window.location.origin}/join/${code}`;

export function Lobby({ view }: { view: RoomView }) {
  const nav = useNavigate();
  const me = view.players.find((p) => p.id === view.me)!;
  const isHost = view.hostId === view.me;
  const [prize, setPrize] = useState(view.settings.prize);
  const [editing, setEditing] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = joinUrl(view.code);

  // Envoi du prix avec un léger délai (pas à chaque touche).
  useEffect(() => {
    if (!isHost || prize === view.settings.prize) return;
    const t = setTimeout(() => send('host:settings', { prize }), 400);
    return () => clearTimeout(t);
  }, [prize, isHost, view.settings.prize]);
  useEffect(() => {
    if (!isHost) setPrize(view.settings.prize);
  }, [view.settings.prize, isHost]);

  const start = async () => {
    setError(null);
    const a = await call('host:start');
    if (!a.ok) setError(a.error ?? 'Erreur');
  };

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'High et fines herbes', text: `Rejoins ma table ${view.code}`, url });
      else {
        await navigator.clipboard.writeText(url);
        useGame.getState().pushToast('Lien copié !', '📋');
      }
    } catch {
      /* annulé */
    }
  };

  const leave = () => {
    if (!confirm('Quitter la partie ?')) return;
    send('room:leave');
    clearSession();
    useGame.setState({ view: null });
    nav('/');
  };

  const saveProfileEdit = async (profile: Profile, avatar: string | null) => {
    saveProfile(profile);
    saveAvatar(avatar);
    const a = await call('profile:update', { profile, avatar });
    if (a.ok) setEditing(false);
  };

  return (
    <div className="mx-auto max-w-md space-y-4 px-4 pb-28 pt-5">
      <header className="flex items-center justify-between">
        <button className="text-sm text-white/50" onClick={leave}>← Quitter</button>
        <a className="chip" href={`/board/${view.code}`} target="_blank" rel="noreferrer">Écran plateau ↗</a>
      </header>

      <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card py-6 text-center">
        <p className="eyebrow">Code de la table</p>
        <button className="mt-3 font-mono text-5xl tracking-[0.3em] text-club-green" onClick={() => setShowQr(true)}>
          {view.code}
        </button>
        <div className="mt-3 flex justify-center gap-2">
          <button className="btn-ghost py-2 text-sm" onClick={() => setShowQr(true)}>QR code</button>
          <button className="btn-ghost py-2 text-sm" onClick={share}>Partager le lien</button>
        </div>
      </motion.section>

      <section className="card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="eyebrow">Membres</h2>
          <span className="chip">{view.players.length}/{MAX_PLAYERS}</span>
        </div>
        <ul className="space-y-2">
          <AnimatePresence>
            {view.players.map((p) => (
              <motion.li key={p.id} layout initial={{ x: -30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 30, opacity: 0 }}
                className="flex items-center gap-3 border-t border-night-600 py-2 first:border-0">
                <Avatar player={p} code={view.code} size={44} />
                <Pawn profile={p.profile} size={38} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 truncate font-display font-medium">
                    {p.isHost && <span title="Hôte">👑</span>}
                    {p.profile.name}
                    {p.id === view.me && <span className="text-xs text-white/40">(toi)</span>}
                  </div>
                  <div className="truncate text-xs text-white/50">
                    {TOLERANCES.find((t) => t.id === p.profile.tolerance)?.emoji} {TOLERANCES.find((t) => t.id === p.profile.tolerance)?.label}
                    {!p.connected && ' · 📡 déconnecté'}
                  </div>
                </div>
                {isHost && p.id !== view.me && (
                  <button className="rounded-lg border border-night-600 px-2 py-1 text-xs text-white/60"
                    onClick={() => confirm(`Exclure ${p.profile.name} ?`) && send('host:kick', { playerId: p.id })}>Exclure</button>
                )}
                {p.id === view.me && <button className="rounded-lg border border-night-600 px-2 py-1 text-xs" onClick={() => setEditing(true)}>Modifier</button>}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        {view.players.length < MIN_PLAYERS && <p className="mt-3 text-center text-sm text-white/50">En attente d’au moins {MIN_PLAYERS} joueurs…</p>}
      </section>

      <section className="card space-y-3">
        <h2 className="eyebrow">L’enjeu du gagnant</h2>
        {isHost ? (
          <input className="input" maxLength={120} placeholder="Ex : les autres paient le prochain kebab 🥙" value={prize} onChange={(e) => setPrize(e.target.value)} />
        ) : (
          <p className="text-lg">{view.settings.prize || <span className="text-white/40">L’hôte n’a pas encore défini de prix…</span>}</p>
        )}
        <label className={`flex items-center justify-between gap-3 border-t border-night-600 pt-3 ${isHost ? 'cursor-pointer' : 'opacity-70'}`}>
          <span>
            <span className="block font-medium">Mode sans conso</span>
            <span className="block text-xs text-white/50">Toutes les cases fumette deviennent des gages et défis</span>
          </span>
          <input type="checkbox" className="h-6 w-6 accent-[#3ccf86]" disabled={!isHost} checked={view.settings.soberMode}
            onChange={(e) => send('host:settings', { soberMode: e.target.checked })} />
        </label>
      </section>

      <section className="card space-y-3">
        <h2 className="eyebrow">Intensité du plateau</h2>
        <div className="grid grid-cols-2 gap-2">
          {BOARD_INTENSITIES.map((it) => {
            const on = view.settings.intensity === it.id;
            return (
              <button key={it.id} disabled={!isHost}
                className={`rounded-xl border p-3 text-left transition ${on ? 'border-club-green bg-club-green/10' : 'border-night-600'} ${!isHost && !on ? 'opacity-40' : ''}`}
                onClick={() => send('host:settings', { intensity: it.id })}>
                <span className="block font-display font-medium">{it.emoji} {it.label}</span>
                <span className="block text-xs text-white/50">{it.desc}</span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-white/40">Le plateau change de forme et de cases à chaque partie.</p>
      </section>

      <AlbumPicker view={view} isHost={isHost} />

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-night-950 via-night-950/90 to-transparent px-4 pt-6">
        <div className="mx-auto max-w-md">
          {error && <p className="mb-2 text-center text-sm text-rose-300">{error}</p>}
          {isHost ? (
            <button className="btn-green w-full py-4 text-lg" disabled={view.players.length < MIN_PLAYERS} onClick={start}>Lancer la partie</button>
          ) : (
            <div className="rounded-xl border border-night-600 p-4 text-center text-white/60">En attente que l’hôte lance la partie…</div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {showQr && (
          <Overlay onClose={() => setShowQr(false)}>
            <div className="card text-center">
              <p className="mb-3 text-white/70">Scanne pour rejoindre <b>{view.code}</b></p>
              <div className="mx-auto w-fit rounded-2xl bg-white p-4"><QRCodeSVG value={url} size={240} /></div>
              <p className="mt-3 break-all text-xs text-white/40">{url}</p>
              <button className="btn-ghost mt-4 w-full" onClick={() => setShowQr(false)}>Fermer</button>
            </div>
          </Overlay>
        )}
        {editing && (
          <Overlay>
            <div className="card">
              <ProfileEditor initial={me.profile} initialAvatar={loadAvatar()} submitLabel="Enregistrer" onSubmit={saveProfileEdit} onCancel={() => setEditing(false)} />
            </div>
          </Overlay>
        )}
      </AnimatePresence>
    </div>
  );
}

/** L'hôte peut continuer l'album d'une partie précédente de la soirée. */
function AlbumPicker({ view, isHost }: { view: RoomView; isHost: boolean }) {
  const [err, setErr] = useState<string | null>(null);
  useRememberAlbum(view);
  const others = knownAlbums().filter((a) => a.id !== view.album?.id);
  if (!view.album) return null;
  return (
    <section className="card space-y-2">
      <h2 className="eyebrow">📒 Album photo de la soirée</h2>
      <p className="text-lg text-white">{view.album.name}</p>
      <p className="text-xs text-white/50">Les cases 📸 du début et de la fin ajoutent une photo. Elles restent dans l’album après la partie, avec la date et le lieu.</p>
      {isHost && others.length > 0 && (
        <label className="block border-t border-night-600 pt-3 text-sm">
          <span className="text-white/60">Vous avez déjà joué ce soir ? Continuer un album :</span>
          <select className="input mt-2" value="" onChange={async (e) => {
            if (!e.target.value) return;
            const r = await call('host:album', { albumId: e.target.value });
            setErr(r.ok ? null : r.error ?? 'Impossible');
          }}>
            <option value="">Nouvel album (actuel)</option>
            {others.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
      )}
      {err && <p className="text-sm text-white">⚠️ {err}</p>}
    </section>
  );
}
