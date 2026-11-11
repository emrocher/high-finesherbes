/**
 * Plein écran : touche F (partout, sauf quand on écrit dans un champ) et
 * bouton. Utilise l'API Fullscreen (préfixe webkit pour Safari).
 * iPhone : Safari ne permet pas le plein écran d'une page → bouton masqué.
 */
import { useEffect, useState } from 'react';

type Doc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> };
type El = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };

const doc = () => document as Doc;
export const isFullscreen = () => !!(doc().fullscreenElement ?? doc().webkitFullscreenElement);
export const canFullscreen = () => {
  const el = document.documentElement as El;
  return !!(el.requestFullscreen || el.webkitRequestFullscreen);
};

export async function toggleFullscreen() {
  try {
    if (isFullscreen()) await (doc().exitFullscreen?.() ?? doc().webkitExitFullscreen?.());
    else {
      const el = document.documentElement as El;
      await (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.());
    }
  } catch { /* refusé par le navigateur */ }
}

/** Écoute la touche F (à monter une seule fois, dans App). */
export function useFullscreenKey() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'f' && e.key !== 'F') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      e.preventDefault();
      void toggleFullscreen();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export function useIsFullscreen() {
  const [on, setOn] = useState(isFullscreen());
  useEffect(() => {
    const f = () => setOn(isFullscreen());
    document.addEventListener('fullscreenchange', f);
    document.addEventListener('webkitfullscreenchange', f);
    return () => {
      document.removeEventListener('fullscreenchange', f);
      document.removeEventListener('webkitfullscreenchange', f);
    };
  }, []);
  return on;
}
