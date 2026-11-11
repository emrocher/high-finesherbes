/**
 * Constantes partagées client/serveur (aucune dépendance Node ici :
 * ce fichier est aussi importé par le client via l'alias `@shared`).
 */

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
export const BOARD_SIZE = 60; // cases 0 (départ) → 59 (arrivée)
export const START_JOKERS = 3;
export const MAX_JOKERS = 6;
export const CODE_LENGTH = 5;

/** Formes de pion disponibles. */
export const PAWN_SHAPES = [
  { id: 'feuille', label: 'Feuille' },
  { id: 'champi', label: 'Champi' },
  { id: 'alien', label: 'Alien' },
  { id: 'chat', label: 'Chat' },
  { id: 'flamme', label: 'Flamme' },
  { id: 'nuage', label: 'Nuage' },
  { id: 'cristal', label: 'Cristal' },
  { id: 'fantome', label: 'Fantôme' },
  { id: 'grenouille', label: 'Grenouille' },
  { id: 'planete', label: 'Planète' },
] as const;
export type PawnShape = (typeof PAWN_SHAPES)[number]['id'];

export const PAWN_COLORS = [
  '#3ccf86', '#ececec', '#9fe3c0', '#6f9f7f', '#c8b88a', '#8fa3ad',
  '#c98f8f', '#a99bd1', '#7fb2cf', '#d1b48a', '#5f7f6b', '#b0b0b0',
] as const;

export const ACCESSORIES = [
  { id: 'aucun', label: 'Rien' },
  { id: 'lunettes', label: 'Lunettes de soleil' },
  { id: 'bob', label: 'Bob' },
  { id: 'couronne', label: 'Couronne' },
  { id: 'casque', label: 'Casque audio' },
  { id: 'bonnet', label: 'Bonnet rasta' },
  { id: 'aureole', label: 'Auréole' },
  { id: 'fleur', label: 'Fleur' },
  { id: 'moustache', label: 'Moustache' },
  { id: 'sorcier', label: 'Chapeau de sorcier' },
  { id: 'antennes', label: 'Antennes' },
] as const;
export type Accessory = (typeof ACCESSORIES)[number]['id'];

/** Sons "signature" (synthétisés côté client en WebAudio, pas de fichiers). */
export const SIGNATURE_SOUNDS = [
  { id: 'bulles', label: 'Bulles de bang 🫧' },
  { id: 'laser', label: 'Laser spatial 🛸' },
  { id: 'gong', label: 'Gong zen 🧘' },
  { id: 'boing', label: 'Boing ressort 🌀' },
  { id: 'piece', label: 'Pièce 8-bit 🪙' },
  { id: 'carillon', label: 'Carillon ✨' },
  { id: 'reggae', label: 'Skank reggae 🎸' },
  { id: 'cosmique', label: 'Vague cosmique 🌌' },
] as const;
export type SignatureSound = (typeof SIGNATURE_SOUNDS)[number]['id'];

export const TOLERANCES = [
  { id: 'chill', label: 'Chill', emoji: '🌱', desc: 'Cartes adoucies, souvent remplacées par des mini-jeux' },
  { id: 'normal', label: 'Normal', emoji: '🌿', desc: 'L’expérience standard' },
  { id: 'veteran', label: 'Vétéran', emoji: '🔥', desc: 'Cartes renforcées, +1 taffe sur les cases taffes' },
] as const;
export type Tolerance = (typeof TOLERANCES)[number]['id'];

/** Intensité du plateau (réglage de l'hôte). */
export const BOARD_INTENSITIES = [
  { id: 'chill', label: 'Chill', emoji: '🌱', desc: 'Peu de Sativa, plein de mini-jeux et de pauses' },
  { id: 'normal', label: 'Normal', emoji: '🌿', desc: 'Le mélange classique' },
  { id: 'expert', label: 'Expert du bédo', emoji: '🔥', desc: 'Beaucoup de Sativa et de taffes' },
  { id: 'expertpp', label: 'Expert ++', emoji: '☠️', desc: 'Presque que du Sativa et des taffes (sauf le chemin Chill)' },
] as const;

/** Délais d'animation : utilisés par le serveur pour attendre la fin des anims client. */
export const DICE_ANIM_MS = 1300;
export const STEP_ANIM_MS = 280;
export const JUMP_ANIM_MS = 900;
