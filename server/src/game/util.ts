/** Petits utilitaires : aléatoire, normalisation de texte, ids. */
import { randomBytes } from 'node:crypto';

export const randInt = (min: number, max: number): number =>
  Math.floor(Math.random() * (max - min + 1)) + min;

export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];

export const shuffle = <T>(arr: readonly T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export const uid = (len = 10): string => randomBytes(len).toString('base64url').slice(0, len);

/** "Écureuil  " → "ECUREUIL" : majuscules, sans accents ni espaces superflus. */
export const normalize = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/Œ/g, 'OE')
    .replace(/Æ/g, 'AE')
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();

/** Version compacte pour comparer deux réponses ("chauve-souris" == "chauve souris"). */
export const compact = (s: string): string => {
  let n = normalize(s).replace(/ /g, '');
  // Tolère un pluriel simple.
  if (n.length > 3 && (n.endsWith('S') || n.endsWith('X'))) n = n.slice(0, -1);
  return n;
};
