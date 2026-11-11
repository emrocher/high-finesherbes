/**
 * Création du profil avant de créer/rejoindre une partie.
 * `ProfileEditor` est réutilisé dans le lobby pour modifier son profil.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ACCESSORIES, PAWN_COLORS, PAWN_SHAPES, SIGNATURE_SOUNDS, TOLERANCES } from '@shared/constants';
import type { Profile, SessionInfo } from '@shared/types';
import { CameraCapture } from '../components/CameraCapture';
import { DrawingCanvas, type DrawingHandle } from '../components/DrawingCanvas';
import { Pawn } from '../components/Pawn';
import { call } from '../lib/socket';
import { loadAvatar, loadProfile, saveAvatar, saveProfile, saveSession } from '../lib/session';
import { playSignature } from '../lib/sounds';

const CATCHPHRASES = [
  'Accrochez-vous, j’arrive.', 'Le sage a parlé.', 'Je suis venu, j’ai vu, j’ai roulé.', 'Pas de panique, tout est sous contrôle.',
  'C’est l’heure du show !', 'Tranquille, posé, détente.',
];

const randomProfile = (): Profile => ({
  name: '',
  shape: PAWN_SHAPES[Math.floor(Math.random() * PAWN_SHAPES.length)].id,
  color: PAWN_COLORS[Math.floor(Math.random() * PAWN_COLORS.length)],
  accessory: 'lunettes',
  catchphrase: CATCHPHRASES[Math.floor(Math.random() * CATCHPHRASES.length)],
  sound: 'bulles',
  tolerance: 'normal',
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card space-y-3">
      <h2 className="eyebrow">{title}</h2>
      {children}
    </section>
  );
}

interface EditorProps {
  initial: Profile;
  initialAvatar: string | null;
  submitLabel: string;
  busy?: boolean;
  error?: string | null;
  onSubmit(p: Profile, avatar: string | null): void;
  onCancel?(): void;
}

export function ProfileEditor({ initial, initialAvatar, submitLabel, busy, error, onSubmit, onCancel }: EditorProps) {
  const [p, setP] = useState<Profile>(initial);
  const [avatar, setAvatar] = useState<string | null>(initialAvatar);
  const [avatarMode, setAvatarMode] = useState<'none' | 'camera' | 'draw'>('none');
  const drawRef = useRef<DrawingHandle>(null);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }));

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (p.name.trim()) onSubmit({ ...p, name: p.name.trim() }, avatar); }}>
      {/* Aperçu */}
      <div className="sticky top-0 z-20 -mx-4 flex items-center gap-4 border-b border-night-600 bg-night-950 px-4 py-3">
        <motion.div key={`${p.shape}${p.color}${p.accessory}`} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
          <Pawn profile={p} size={84} />
        </motion.div>
        {avatar && <img src={avatar} alt="" className="h-16 w-16 rounded-full border-2 object-cover" style={{ borderColor: p.color }} />}
        <div className="min-w-0">
          <div className="truncate font-display text-2xl font-semibold">{p.name || 'Ton pseudo'}</div>
          <div className="truncate text-sm italic text-white/60">« {p.catchphrase || '…'} »</div>
        </div>
      </div>

      <Section title="Pseudo">
        <input className="input" maxLength={16} placeholder="Ex : Bob Marlou" value={p.name} onChange={(e) => set('name', e.target.value)} autoFocus />
      </Section>

      <Section title="Forme du pion">
        <div className="grid grid-cols-5 gap-2">
          {PAWN_SHAPES.map((s) => (
            <button key={s.id} type="button" onClick={() => set('shape', s.id)} title={s.label}
              className={`grid aspect-square place-items-center rounded-2xl border transition ${p.shape === s.id ? 'border-club-green' : 'border-night-600'}`}>
              <Pawn profile={{ ...p, shape: s.id, accessory: 'aucun' }} size={44} />
            </button>
          ))}
        </div>
      </Section>

      <Section title="Couleur">
        <div className="flex flex-wrap gap-2">
          {PAWN_COLORS.map((c) => (
            <button key={c} type="button" onClick={() => set('color', c)} aria-label={c}
              className={`h-9 w-9 rounded-full border-2 ${p.color === c ? 'border-white' : 'border-transparent'}`}
              style={{ background: c }} />
          ))}
          <label className="relative grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-dashed border-white/30 text-sm text-white/60">
            +
            <input type="color" className="absolute inset-0 opacity-0" value={p.color} onChange={(e) => set('color', e.target.value)} />
          </label>
        </div>
      </Section>

      <Section title="Accessoire">
        <div className="grid grid-cols-4 gap-2">
          {ACCESSORIES.map((a) => (
            <button key={a.id} type="button" onClick={() => set('accessory', a.id)}
              className={`flex flex-col items-center rounded-2xl border p-1.5 text-[11px] transition ${p.accessory === a.id ? 'border-club-green' : 'border-night-600'}`}>
              <Pawn profile={{ ...p, accessory: a.id }} size={46} />
              <span className="mt-0.5 leading-tight text-white/70">{a.label}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Avatar">
        <AnimatePresence mode="wait">
          {avatarMode === 'camera' ? (
            <motion.div key="cam" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <CameraCapture onCapture={(d) => { setAvatar(d); setAvatarMode('none'); }} onCancel={() => setAvatarMode('none')} />
            </motion.div>
          ) : avatarMode === 'draw' ? (
            <motion.div key="draw" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2">
              <p className="text-sm text-white/60">Dessine ton avatar</p>
              <DrawingCanvas ref={drawRef} />
              <div className="flex gap-2">
                <button type="button" className="btn-ghost flex-1" onClick={() => setAvatarMode('none')}>Annuler</button>
                <button type="button" className="btn-primary flex-1"
                  onClick={() => { if (drawRef.current && !drawRef.current.isEmpty()) setAvatar(drawRef.current.getDataUrl(256)); setAvatarMode('none'); }}>
                  Valider
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div key="choice" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-wrap items-center gap-2">
              {avatar && <img src={avatar} alt="avatar" className="h-14 w-14 rounded-full object-cover" />}
              <button type="button" className="btn-ghost text-base" onClick={() => setAvatarMode('camera')}>Photo</button>
              <button type="button" className="btn-ghost text-base" onClick={() => setAvatarMode('draw')}>Dessiner</button>
              {avatar && <button type="button" className="btn-ghost text-base" onClick={() => setAvatar(null)}>Retirer</button>}
              {!avatar && <span className="text-sm text-white/40">Optionnel — sinon on affiche ton pion</span>}
            </motion.div>
          )}
        </AnimatePresence>
      </Section>

      <Section title="Phrase d’entrée (affichée à ton tour)">
        <input className="input" maxLength={80} value={p.catchphrase} onChange={(e) => set('catchphrase', e.target.value)} placeholder="Ex : Place au roi du canap’ 👑" />
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
          {CATCHPHRASES.map((c) => (
            <button key={c} type="button" className="chip shrink-0 text-xs" onClick={() => set('catchphrase', c)}>{c}</button>
          ))}
        </div>
      </Section>

      <Section title="Son signature (quand tu avances)">
        <div className="grid grid-cols-2 gap-2">
          {SIGNATURE_SOUNDS.map((s) => (
            <button key={s.id} type="button" onClick={() => { set('sound', s.id); playSignature(s.id); }}
              className={`rounded-2xl border px-3 py-2.5 text-left text-sm transition ${p.sound === s.id ? 'border-club-green text-club-green' : 'border-night-600'}`}>
              {s.label}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Niveau de tolérance">
        <div className="grid gap-2">
          {TOLERANCES.map((t) => (
            <button key={t.id} type="button" onClick={() => set('tolerance', t.id)}
              className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${p.tolerance === t.id ? 'border-club-green' : 'border-night-600'}`}>
              <span className="mono-emoji text-2xl">{t.emoji}</span>
              <span>
                <span className="block font-display font-semibold">{t.label}</span>
                <span className="block text-xs text-white/60">{t.desc}</span>
              </span>
            </button>
          ))}
        </div>
      </Section>

      {error && <p className="rounded-2xl bg-rose-500/20 p-3 text-center text-rose-200">{error}</p>}
      <div className="safe-bottom sticky bottom-0 -mx-4 flex gap-2 border-t border-night-600 bg-night-950 px-4 pt-4">
        {onCancel && <button type="button" className="btn-ghost" onClick={onCancel}>Annuler</button>}
        <button className="btn-primary flex-1 py-4 text-lg" disabled={!p.name.trim() || busy}>{busy ? '…' : submitLabel}</button>
      </div>
    </form>
  );
}

export function ProfileSetup({ mode, code }: { mode: 'create' | 'join'; code?: string }) {
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (profile: Profile, avatar: string | null) => {
    setBusy(true);
    setError(null);
    saveProfile(profile);
    saveAvatar(avatar);
    const a = mode === 'create'
      ? await call<SessionInfo>('room:create', { profile, avatar })
      : await call<SessionInfo>('room:join', { code, profile, avatar });
    setBusy(false);
    if (!a.ok || !a.data) return setError(a.error ?? 'Erreur');
    saveSession(a.data);
    nav(`/room/${a.data.code}`, { replace: true });
  };

  return (
    <div className="mx-auto max-w-md px-4 pb-6 pt-4">
      <div className="mb-2 flex items-center justify-between">
        <button className="text-white/60" onClick={() => nav('/')}>← Accueil</button>
        <span className="chip">{mode === 'create' ? 'Nouvelle table' : `Table ${code}`}</span>
      </div>
      <p className="eyebrow mt-4">Carte de membre</p>
      <h1 className="mb-4 mt-2 text-4xl text-white"><span className="wordmark">Ton personnage</span></h1>
      <ProfileEditor initial={loadProfile() ?? randomProfile()} initialAvatar={loadAvatar()}
        submitLabel={mode === 'create' ? 'Ouvrir la table' : 'Entrer'} busy={busy} error={error} onSubmit={submit} />
    </div>
  );
}
