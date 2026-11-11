/**
 * Carte à jouer « réaliste » : papier crème, double filet vert, index dans
 * les coins, dos vert à croisillons. Arrive face cachée puis se retourne.
 */
import { motion } from 'framer-motion';
import type { ReactNode } from 'react';

export type DeckKind = 'sativa' | 'indica' | 'case';

const LETTER: Record<DeckKind, string> = { sativa: 'S', indica: 'I', case: '◆' };

/** Dos de carte (tas, carte qui vole, verso). */
export function CardBack({ deck, className = '', style }: { deck: DeckKind; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`pcard-back grid place-items-center ${className}`} style={style}>
      <div className="grid aspect-[3/4] w-[46%] place-items-center rounded-[50%] border border-[#e9e1cf]/70 bg-[#0f3d28]">
        <span className="pcard-corner text-[#e9e1cf]" style={{ fontSize: '1.9em' }}>{LETTER[deck]}</span>
      </div>
    </div>
  );
}

interface Props {
  deck: DeckKind;
  kicker: string; // « Sativa », « Indica », nom de la case…
  title: string;
  art: ReactNode;
  children?: ReactNode; // texte de la carte
  footer?: ReactNode; // ligne du bas (intensité, cible…)
  big?: boolean; // écran plateau
  flip?: boolean; // animation de retournement à l'arrivée
}

export function PlayingCard({ deck, kicker, title, art, children, footer, big, flip = true }: Props) {
  const corner = (
    <div className="pcard-corner flex flex-col items-center">
      <span className={big ? 'text-3xl' : 'text-2xl'}>{LETTER[deck]}</span>
      <span className="mt-0.5 text-[9px] tracking-[0.2em]">✦</span>
    </div>
  );
  return (
    <div style={{ perspective: 1400 }} className={`mx-auto w-full ${big ? 'max-w-[520px]' : 'max-w-[340px]'}`}>
      <motion.div
        initial={flip ? { rotateY: 180, y: -30, scale: 0.85 } : false}
        animate={{ rotateY: 0, y: 0, scale: 1 }}
        transition={{ duration: 0.75, ease: [0.3, 0.7, 0.2, 1], delay: flip ? 0.25 : 0 }}
        style={{ transformStyle: 'preserve-3d' }}
        className="relative"
      >
        {/* recto */}
        <div className={`pcard ${big ? 'px-10 pb-9 pt-8' : 'px-6 pb-6 pt-5'}`} style={{ backfaceVisibility: 'hidden' }}>
          <div className="absolute left-4 top-3.5">{corner}</div>
          <div className="absolute bottom-3.5 right-4 rotate-180">{corner}</div>
          <p className={`text-center font-sans uppercase tracking-[0.35em] text-[#1f8f5a] ${big ? 'text-sm' : 'text-[10px]'}`}>{kicker}</p>
          <h2 className={`mt-1 text-center font-serif font-bold leading-[1.05] text-[#161616] ${big ? 'text-5xl' : 'text-[28px]'}`}>{title}</h2>
          <div className="mx-auto mt-3 overflow-hidden rounded-md border border-[#cfc4ab] bg-[#f4efe3] shadow-[inset_0_0_0_3px_#f4efe3,inset_0_0_0_4px_#cfc4ab]">
            {art}
          </div>
          {children && <div className={`mt-3 text-center leading-snug text-[#2a2a2a] ${big ? 'text-2xl' : 'text-[15px]'}`}>{children}</div>}
          {footer && <div className={`mt-3 flex items-center justify-center gap-2 text-[#5a5a5a] ${big ? 'text-base' : 'text-xs'}`}>{footer}</div>}
        </div>
        {/* verso */}
        <CardBack deck={deck} className="absolute inset-0 !rounded-[18px]" style={{ transform: 'rotateY(180deg)', backfaceVisibility: 'hidden', fontSize: big ? 40 : 28 }} />
      </motion.div>
    </div>
  );
}

/** Intensité Sativa : 3 petites feuilles. */
export function Intensity({ n }: { n: number }) {
  return (
    <span className="flex items-center gap-1" title={`Intensité ${n}/3`}>
      {[1, 2, 3].map((i) => (
        <svg key={i} viewBox="0 0 10 14" className="h-3.5 w-2.5">
          <path d="M5 0 C9 4 8 10 5 14 C2 10 1 4 5 0Z" fill={i <= n ? '#1f8f5a' : 'none'} stroke="#1f8f5a" strokeWidth="1" />
        </svg>
      ))}
      <span className="ml-1 uppercase tracking-[0.2em]">{['', 'Doux', 'Moyen', 'Costaud'][n]}</span>
    </span>
  );
}

/** Illustration « emoji » pour les cartes sans dessin dédié. */
export function EmojiArt({ emoji, big }: { emoji: string; big?: boolean }) {
  const letter = /^[A-Z]$/.test(emoji);
  return (
    <div className={`grid place-items-center ${big ? 'h-56' : 'h-36'}`}>
      <span className={letter ? 'font-serif font-bold text-[#1f8f5a]' : 'mono-emoji'} style={{ fontSize: big ? 110 : 72, filter: letter ? undefined : 'grayscale(1) contrast(1.2)' }}>
        {emoji}
      </span>
    </div>
  );
}
