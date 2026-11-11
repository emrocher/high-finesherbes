/** Prise de photo avec la caméra frontale (fallback : sélection de fichier). */
import { useEffect, useRef, useState } from 'react';
import { resizeToDataUrl } from '../lib/image';

export function CameraCapture({ onCapture, onCancel }: { onCapture: (dataUrl: string) => void; onCancel: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 640 }, audio: false });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch {
        setError('Caméra indisponible (autorisation refusée ou page non sécurisée en HTTP). Choisis une photo à la place.');
      }
    })();
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, []);

  const snap = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext('2d')!;
    // Effet miroir comme à l'écran.
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(v, 0, 0);
    onCapture(await resizeToDataUrl(c, 256));
  };

  const timed = () => {
    let n = 3;
    setCountdown(n);
    const t = setInterval(() => {
      n--;
      if (n === 0) {
        clearInterval(t);
        setCountdown(null);
        void snap();
      } else setCountdown(n);
    }, 700);
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = async () => onCapture(await resizeToDataUrl(String(r.result), 256));
    r.readAsDataURL(f);
  };

  return (
    <div className="space-y-3">
      {!error ? (
        <div className="relative mx-auto aspect-square w-full max-w-xs overflow-hidden rounded-full border border-club-green">
          <video ref={videoRef} playsInline muted className="h-full w-full -scale-x-100 object-cover" />
          {countdown !== null && (
            <div className="absolute inset-0 grid place-items-center bg-black/30 font-display text-7xl font-bold">{countdown}</div>
          )}
        </div>
      ) : (
        <p className="rounded-2xl border border-night-600 p-3 text-sm text-white/60">{error}</p>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        {!error && <button type="button" className="btn-primary" onClick={timed}>Photo (3 s)</button>}
        <label className="btn-ghost cursor-pointer">
          Galerie
          <input type="file" accept="image/*" capture="user" className="hidden" onChange={onFile} />
        </label>
        <button type="button" className="btn-ghost" onClick={onCancel}>Annuler</button>
      </div>
    </div>
  );
}
