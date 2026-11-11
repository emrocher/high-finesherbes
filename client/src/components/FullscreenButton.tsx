import { canFullscreen, toggleFullscreen, useIsFullscreen } from '../lib/fullscreen';

/** Bouton plein écran (raccourci : touche F). Masqué si le navigateur ne sait pas faire. */
export function FullscreenButton({ className = '', label = true }: { className?: string; label?: boolean }) {
  const on = useIsFullscreen();
  if (!canFullscreen()) return null;
  return (
    <button className={`chip bg-night-900/80 text-xs ${className}`} onClick={() => void toggleFullscreen()} title="Plein écran (touche F)">
      {on ? '⤡' : '⤢'}{label && <span className="ml-1">{on ? 'Quitter le plein écran' : 'Plein écran'} <kbd className="ml-1 rounded border border-white/20 px-1 text-[10px] text-white/50">F</kbd></span>}
    </button>
  );
}
