/**
 * Entrée du club : deux battants noirs séparés par un filet vert.
 * - Première visite : la porte reste fermée tant que la majorité n'est pas confirmée.
 * - Visites suivantes : courte ouverture automatique, une fois par session.
 * L'app est rendue derrière la porte, qui s'ouvre dessus.
 */
import { motion } from 'framer-motion';
import { useEffect, useState, type ReactNode } from 'react';
import { isAgeOk, setAgeOk } from '../lib/session';

const SESSION_KEY = 'hfh:door-opened';
const EASE = [0.76, 0, 0.24, 1] as const;

const alreadyOpened = () => {
  try {
    return sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
};
const markOpened = () => {
  try {
    sessionStorage.setItem(SESSION_KEY, '1');
  } catch {
    /* navigation privée */
  }
};

export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`wordmark ${className}`}>
      High <span className="italic text-club-green">et</span> fines herbes
    </span>
  );
}

export function AgeGate({ children }: { children: ReactNode }) {
  const [ageOk, setOk] = useState(isAgeOk);
  const [state, setState] = useState<'closed' | 'opening' | 'open'>(() => (isAgeOk() && alreadyOpened() ? 'open' : 'closed'));
  const [refused, setRefused] = useState(false);

  // Membre déjà reconnu : la porte s'ouvre seule.
  useEffect(() => {
    if (ageOk && state === 'closed') {
      const t = setTimeout(() => setState('opening'), 900);
      return () => clearTimeout(t);
    }
  }, [ageOk, state]);

  const enter = () => {
    setAgeOk();
    setOk(true);
    setState('opening');
  };

  return (
    <>
      {ageOk && children}
      {state !== 'open' && (
          <div className="fixed inset-0 z-[200]">
            {/* Battants */}
            <motion.div className="absolute inset-y-0 left-0 w-1/2 border-r border-club-green/70 bg-night-950"
              animate={state === 'opening' ? { x: '-100%' } : { x: 0 }} transition={{ duration: 1.2, ease: EASE, delay: 0.35 }} />
            <motion.div className="absolute inset-y-0 right-0 w-1/2 border-l border-club-green/70 bg-night-950"
              animate={state === 'opening' ? { x: '100%' } : { x: 0 }} transition={{ duration: 1.2, ease: EASE, delay: 0.35 }}
              onAnimationComplete={() => { if (state === 'opening') { markOpened(); setState('open'); } }} />

            {/* Plaque centrale */}
            <motion.div className="absolute inset-0 grid place-items-center px-6"
              initial={{ opacity: 0 }} animate={{ opacity: state === 'opening' ? 0 : 1 }} transition={{ duration: state === 'opening' ? 0.3 : 0.8 }}>
              <div className="w-full max-w-sm bg-night-950 py-10 text-center">
                <p className="eyebrow">Club privé · Membres majeurs</p>
                <h1 className="mt-5 text-5xl leading-[1.05] text-white"><Wordmark /></h1>
                <div className="mx-auto mt-6 h-px w-16 bg-club-green" />
                {!ageOk && !refused && (
                  <div className="mt-8 space-y-6">
                    <p className="text-sm leading-relaxed text-white/55">
                      Jeu d’ambiance sur le thème du cannabis, réservé aux adultes. Respecte la loi de ton pays.
                      Chaque carte peut être refusée.
                    </p>
                    <div className="flex flex-col gap-2">
                      <button className="btn-primary" onClick={enter}>J’ai 18 ans ou plus — Entrer</button>
                      <button className="btn-ghost" onClick={() => setRefused(true)}>J’ai moins de 18 ans</button>
                    </div>
                  </div>
                )}
                {refused && <p className="mt-8 text-sm text-white/55">L’entrée est réservée aux majeurs. Reviens dans quelques années.</p>}
              </div>
            </motion.div>
          </div>
      )}
    </>
  );
}
