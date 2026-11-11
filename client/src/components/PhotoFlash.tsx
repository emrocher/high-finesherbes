/** Quand quelqu'un ajoute une photo à l'album, elle apparaît quelques secondes en polaroïd. */
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import type { AlbumPhoto, RoomView } from '@shared/types';
import { photoUrl, useRememberAlbum } from '../lib/albums';

export function PhotoFlash({ view, big }: { view: RoomView; big?: boolean }) {
  useRememberAlbum(view);
  const last = view.album?.last ?? null;
  const seen = useRef<string | null | undefined>(undefined);
  const [show, setShow] = useState<AlbumPhoto | null>(null);
  useEffect(() => {
    if (seen.current === undefined) { seen.current = last?.id ?? null; return; } // pas de pop-up à l'arrivée
    if (!last || last.id === seen.current) return;
    seen.current = last.id;
    setShow(last);
    const t = setTimeout(() => setShow(null), 6500);
    return () => clearTimeout(t);
  }, [last?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!view.album) return null;
  return (
    <AnimatePresence>
      {show && (
        <motion.div key={show.id} onClick={() => setShow(null)}
          initial={{ opacity: 0, scale: 0.6, rotate: -14, y: 60 }} animate={{ opacity: 1, scale: 1, rotate: -3, y: 0 }}
          exit={{ opacity: 0, scale: 0.4, x: 300, y: -200, rotate: 20 }} transition={{ type: 'spring', stiffness: 160, damping: 16 }}
          className={`fixed left-1/2 top-1/2 z-[60] -translate-x-1/2 -translate-y-1/2 bg-[#f4f1ea] p-3 pb-4 shadow-[0_30px_80px_rgba(0,0,0,.8)] ${big ? 'w-[min(34rem,80vw)]' : 'w-[78vw] max-w-sm'}`}>
          <img src={photoUrl(view.album.id, show.id)} alt="" className="aspect-[3/4] w-full object-cover" />
          <p className={`mt-3 text-center font-serif ${big ? 'text-3xl' : 'text-xl'} text-[#222]`}>📸 {show.by} · ajoutée à l’album</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
