/** Album photo d'une soirée : toutes les photos des cases photo, avec date, heure et lieu. */
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Album, AlbumPhoto } from '@shared/types';
import { Overlay } from '../components/Common';
import { photoUrl, rememberAlbum } from '../lib/albums';

const fmtDay = (t: number) => new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtTime = (t: number) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

export function AlbumPage() {
  const { id = '' } = useParams();
  const [album, setAlbum] = useState<Album | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<AlbumPhoto | null>(null);
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState({ name: '', place: '' });

  const load = () => fetch(`/api/album/${id}`).then(async (r) => {
    if (!r.ok) throw new Error('Album introuvable');
    const a = (await r.json()) as Album;
    setAlbum(a);
    rememberAlbum(a);
  }).catch((e) => setError(e.message));
  useEffect(() => { void load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const groups = useMemo(() => {
    const m = new Map<number, AlbumPhoto[]>();
    for (const p of album?.photos ?? []) m.set(p.game, [...(m.get(p.game) ?? []), p]);
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [album]);

  const save = async () => {
    const r = await fetch(`/api/album/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) });
    if (r.ok) { setAlbum(await r.json()); setEdit(false); }
  };
  const remove = async (p: AlbumPhoto) => {
    if (!confirm('Supprimer cette photo de l’album pour tout le monde ?')) return;
    await fetch(`/api/album/${id}/${p.id}`, { method: 'DELETE' });
    setOpen(null);
    void load();
  };
  const share = async () => {
    const url = location.href;
    try {
      if (navigator.share) await navigator.share({ title: album?.name, url });
      else { await navigator.clipboard.writeText(url); alert('Lien copié'); }
    } catch { /* annulé */ }
  };

  if (error) {
    return (
      <div className="grid min-h-[100dvh] place-items-center p-6 text-center">
        <div className="space-y-4"><div className="mono-emoji text-4xl">📒</div><h1 className="font-serif text-3xl">{error}</h1><Link className="btn-ghost" to="/">Accueil</Link></div>
      </div>
    );
  }
  if (!album) return <div className="grid min-h-[100dvh] place-items-center text-white/50">Ouverture de l’album…</div>;

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-8">
      <header className="mb-8 space-y-3 text-center">
        <Link to="/" className="eyebrow">← High et fines herbes</Link>
        {edit ? (
          <div className="mx-auto max-w-sm space-y-2">
            <input className="input text-center" maxLength={60} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Nom de la soirée" />
            <input className="input text-center" maxLength={80} value={draft.place} onChange={(e) => setDraft({ ...draft, place: e.target.value })} placeholder="Lieu (ex : chez Léa, Lyon)" />
            <div className="flex gap-2"><button className="btn-ghost flex-1" onClick={() => setEdit(false)}>Annuler</button><button className="btn-green flex-1" onClick={save}>Enregistrer</button></div>
          </div>
        ) : (
          <>
            <h1 className="font-serif text-5xl text-white">{album.name}</h1>
            <p className="text-sm text-white/60">
              {fmtDay(album.createdAt)}{album.place ? ` · 📍 ${album.place}` : ''}
            </p>
            <p className="text-xs text-white/40">
              {album.photos.length} photo{album.photos.length > 1 ? 's' : ''} · {album.games} partie{album.games > 1 ? 's' : ''}
              {album.people.length ? ` · avec ${album.people.join(', ')}` : ''}
            </p>
            <div className="flex justify-center gap-2 pt-1">
              <button className="btn-ghost px-4 py-2 text-sm" onClick={() => { setDraft({ name: album.name, place: album.place ?? '' }); setEdit(true); }}>Renommer / lieu</button>
              <button className="btn-ghost px-4 py-2 text-sm" onClick={share}>Partager le lien</button>
            </div>
          </>
        )}
      </header>

      {!album.photos.length && (
        <p className="py-16 text-center text-white/50">Pas encore de photo. Tombez sur une case 📸 pendant la partie !</p>
      )}

      {groups.map(([game, photos]) => (
        <section key={game} className="mb-10">
          <h2 className="eyebrow mb-4">Partie {game}</h2>
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((p, i) => (
              <motion.button key={p.id} onClick={() => setOpen(p)} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }} whileHover={{ rotate: 0, scale: 1.03 }}
                className="bg-[#f4f1ea] p-2 pb-3 text-left shadow-xl" style={{ rotate: `${((p.takenAt % 7) - 3) * 0.7}deg` }}>
                <img src={photoUrl(album.id, p.id)} alt="" loading="lazy" className="aspect-[3/4] w-full object-cover" />
                <div className="mt-2 px-1 font-serif text-[15px] leading-tight text-[#222]">
                  📸 {p.by} · {p.tile === 'debut' ? 'début' : 'fin'} de partie
                </div>
                <div className="px-1 text-[11px] text-[#666]">{fmtTime(p.takenAt)}{p.place ? ` · ${p.place}` : ''}</div>
              </motion.button>
            ))}
          </div>
        </section>
      ))}

      <AnimatePresence>
        {open && (
          <Overlay onClose={() => setOpen(null)}>
            <div className="space-y-3">
              <img src={photoUrl(album.id, open.id)} alt="" className="max-h-[70vh] w-full rounded-lg object-contain" />
              <div className="text-center">
                <p className="font-serif text-2xl text-white">Photo de {open.by}</p>
                <p className="text-sm text-white/60">{fmtDay(open.takenAt)} à {fmtTime(open.takenAt)}{open.place ? ` · 📍 ${open.place}` : ''}</p>
                <p className="text-xs text-white/40">Partie {open.game} · case photo du {open.tile === 'debut' ? 'début' : 'fin'}</p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <a className="btn-ghost text-center" href={photoUrl(album.id, open.id)} download={`${album.name} - ${open.by}.jpg`}>Télécharger</a>
                <button className="btn-ghost" onClick={() => remove(open)}>Supprimer</button>
                <button className="btn-green" onClick={() => setOpen(null)}>Fermer</button>
              </div>
            </div>
          </Overlay>
        )}
      </AnimatePresence>
    </div>
  );
}
