/**
 * Case photo : la personne sur la case prend une photo avec l'appareil du
 * téléphone, directement dans l'app. La photo part dans l'album de la soirée.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import type { PendingAction, RoomView } from '@shared/types';
import { call, send } from '../lib/socket';
import { sfx, vibrate } from '../lib/sounds';
import { Avatar } from './Common';

const MAX_SIDE = 1600;

/** Dessine une source (vidéo / image) dans un JPEG ≤ 1600 px. */
function toJpeg(src: HTMLVideoElement | HTMLImageElement, mirror: boolean): string {
  const w = (src as HTMLVideoElement).videoWidth || (src as HTMLImageElement).naturalWidth;
  const h = (src as HTMLVideoElement).videoHeight || (src as HTMLImageElement).naturalHeight;
  const k = Math.min(1, MAX_SIDE / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const ctx = c.getContext('2d')!;
  if (mirror) {
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(src, 0, 0, c.width, c.height);
  let q = 0.86;
  let out = c.toDataURL('image/jpeg', q);
  while (out.length > 3_500_000 && q > 0.4) out = c.toDataURL('image/jpeg', (q -= 0.12));
  return out;
}

function useGeo(enabled: boolean) {
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    if (!enabled || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (p) => setPos({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setPos(null),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60_000 },
    );
  }, [enabled]);
  return pos;
}

function Camera({ onShot, onFallback }: { onShot: (dataUrl: string) => void; onFallback: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('environment');
  const [ready, setReady] = useState(false);
  const [flash, setFlash] = useState(false);
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let alive = true;
    setReady(false);
    if (!navigator.mediaDevices?.getUserMedia) { onFallback(); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false })
      .then((s) => {
        if (!alive) { s.getTracks().forEach((t) => t.stop()); return; }
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play().then(() => setReady(true));
        }
      })
      .catch(() => alive && onFallback());
    return () => { alive = false; stream?.getTracks().forEach((t) => t.stop()); };
  }, [facing]); // eslint-disable-line react-hooks/exhaustive-deps

  const shoot = () => {
    if (!video.current || !ready) return;
    setFlash(true);
    sfx.shutter();
    vibrate(30);
    const data = toJpeg(video.current, facing === 'user');
    setTimeout(() => onShot(data), 180);
  };
  const timer = () => {
    let n = 3;
    setCount(n);
    const t = setInterval(() => {
      n--;
      if (n <= 0) { clearInterval(t); setCount(null); shoot(); } else { setCount(n); sfx.tick(); }
    }, 1000);
  };

  return (
    <div className="space-y-3">
      <div className="relative mx-auto h-[46dvh] max-w-full overflow-hidden rounded-2xl border border-night-600 bg-black" style={{ aspectRatio: '3 / 4' }}>
        <video ref={video} playsInline muted className="h-full w-full object-cover" style={{ transform: facing === 'user' ? 'scaleX(-1)' : undefined }} />
        {!ready && <div className="absolute inset-0 grid place-items-center text-sm text-white/50">Ouverture de l’appareil photo…</div>}
        <AnimatePresence>
          {count !== null && (
            <motion.div key={count} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 grid place-items-center font-serif text-[9rem] text-white drop-shadow-lg">{count}</motion.div>
          )}
        </AnimatePresence>
        {flash && <motion.div initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.5 }} className="absolute inset-0 bg-white" />}
      </div>
      <div className="flex items-center justify-between gap-3">
        <button className="btn-ghost px-4" onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))} aria-label="Changer de caméra">⟲ Caméra</button>
        <button onClick={shoot} disabled={!ready || count !== null} aria-label="Prendre la photo"
          className="grid h-20 w-20 place-items-center rounded-full border-4 border-white/90 disabled:opacity-40">
          <span className="h-14 w-14 rounded-full bg-white active:scale-90" />
        </button>
        <button className="btn-ghost px-4" onClick={timer} disabled={!ready || count !== null}>⏱ 3 s</button>
      </div>
    </div>
  );
}

export function PhotoPrompt({ view, pd, spectator }: { view: RoomView; pd: PendingAction; spectator?: boolean }) {
  const isTarget = !spectator && pd.targetId === view.me;
  const isHost = !spectator && view.hostId === view.me;
  const target = view.players.find((p) => p.id === pd.targetId);
  const [open, setOpen] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [shot, setShot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const geo = useGeo(isTarget && open);
  const file = useRef<HTMLInputElement>(null);

  const fromFile = (f: File | undefined) => {
    if (!f) return;
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => { setShot(toJpeg(img, false)); URL.revokeObjectURL(url); };
    img.src = url;
  };

  const upload = async () => {
    if (!shot) return;
    setBusy(true);
    setErr(null);
    const res = await call('pending:photo', { id: pd.id, image: shot, ...(geo ?? {}) });
    setBusy(false);
    if (!res.ok) setErr(res.error ?? 'Envoi impossible');
    else sfx.success();
  };

  if (!isTarget) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4 py-6 text-center">
        <p className="eyebrow">Case photo</p>
        <div className="mono-emoji text-6xl">📸</div>
        <h2 className={`font-serif ${spectator ? 'text-5xl' : 'text-3xl'} text-white`}>{target?.profile.name ?? '…'} prend une photo</h2>
        {target && <div className="flex items-center justify-center gap-2 text-sm text-white/60"><Avatar player={target} code={view.code} size={22} /> Souriez, ça part dans l’album de la soirée !</div>}
        {isHost && <button className="text-xs text-white/40 underline" onClick={() => send('pending:done', { id: pd.id })}>Passer la photo (hôte)</button>}
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div className="text-center">
        <p className="eyebrow">Case photo · album « {view.album?.name ?? 'de la soirée'} »</p>
        <h2 className="mt-2 font-serif text-3xl text-white">{pd.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-white/60">{pd.text}</p>
      </div>

      {shot ? (
        <div className="space-y-3">
          <motion.div initial={{ rotate: -4, scale: 0.9 }} animate={{ rotate: -1.5, scale: 1 }} className="mx-auto w-[86%] bg-[#f4f1ea] p-3 pb-10 shadow-2xl">
            <img src={shot} alt="Ta photo" className="w-full" />
          </motion.div>
          {err && <p className="text-center text-sm text-white">⚠️ {err}</p>}
          <div className="grid grid-cols-2 gap-3">
            <button className="btn-ghost" disabled={busy} onClick={() => setShot(null)}>Reprendre</button>
            <button className="btn-green" disabled={busy} onClick={upload}>{busy ? 'Envoi…' : 'Ajouter à l’album'}</button>
          </div>
          <p className="text-center text-xs text-white/40">{geo ? '📍 Le lieu sera ajouté à la photo' : 'Date et heure enregistrées avec la photo'}</p>
        </div>
      ) : open && !fallback ? (
        <Camera onShot={setShot} onFallback={() => setFallback(true)} />
      ) : (
        <div className="space-y-3">
          <button className="btn-green w-full py-5 text-lg" onClick={() => { setOpen(true); if (fallback) file.current?.click(); }}>
            📸 Ouvrir l’appareil photo
          </button>
          {fallback && <p className="text-center text-xs text-white/50">Appareil photo intégré indisponible : on passe par celui du téléphone.</p>}
        </div>
      )}
      <input ref={file} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => fromFile(e.target.files?.[0])} />
      {fallback && open && !shot && (
        <button className="btn-ghost w-full" onClick={() => file.current?.click()}>Choisir / prendre une photo</button>
      )}
      {!shot && <button className="w-full text-center text-xs text-white/40 underline" onClick={() => send('pending:done', { id: pd.id })}>Pas de photo cette fois</button>}
    </motion.div>
  );
}
