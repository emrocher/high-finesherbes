/**
 * Types partagés client/serveur : le "contrat" de l'app.
 * Le serveur est autoritaire ; le client reçoit une `RoomView` filtrée pour lui.
 */
import type { Accessory, PawnShape, SignatureSound, Tolerance } from './constants.js';

// ───────────────────────── Profil & joueurs ─────────────────────────

export interface Profile {
  name: string;
  shape: PawnShape;
  color: string;
  accessory: Accessory;
  catchphrase: string;
  sound: SignatureSound;
  tolerance: Tolerance;
}

export interface PlayerStats {
  taffes: number;
  sativaCards: number;
  gages: number;
  minigamesWon: number;
  minigamesLost: number;
  prisonVisits: number;
  stepsBack: number;
  sixes: number;
  jokersUsed: number;
  turns: number;
}

/** Indice d'animation : le client anime le pion le long de ce chemin. */
export interface MoveHint {
  id: number;
  path: number[]; // positions successives (inclut la position de départ)
  jump: boolean; // téléportation (raccourci, échange…) plutôt que marche
  afterDice: boolean; // attendre l'animation du dé avant de bouger
}

export interface PublicPlayer {
  id: string;
  profile: Profile;
  avatarV: number; // 0 = pas d'avatar ; sinon version (cache-busting)
  position: number;
  lane: Lane | null;
  jokers: number;
  jailed: boolean;
  jailTurns: number;
  silenced: boolean;
  mirror: boolean;
  slowNext: boolean; // escargot : prochain dé divisé par 2
  turboNext: boolean; // turbo : prochain dé ×2
  connected: boolean;
  isHost: boolean;
  stats: PlayerStats;
  move: MoveHint | null;
}

// ───────────────────────── Plateau ─────────────────────────

export type TileType =
  | 'start'
  | 'finish'
  | 'neutre'
  | 'taffe1'
  | 'taffe2'
  | 'donne'
  | 'prison'
  | 'sativa'
  | 'indica'
  | 'tornade'
  | 'echange'
  | 'munchies'
  | 'hydratation'
  | 'dj'
  | 'trounoir'
  | 'raccourci'
  | 'toboggan'
  | 'quatrevingt' // 4:20
  | 'miroir'
  | 'silence'
  | 'rejoue'
  | 'aimant'
  | 'abduction'
  | 'compliment'
  | 'escargot'
  | 'turbo'
  | 'meditation'
  | 'joker'
  | 'photo';

export interface Tile {
  index: number;
  type: TileType;
  /** Pour raccourci/toboggan : case de destination. */
  to?: number;
}

export type BoardShape = 'serpentin' | 'colonnes' | 'spirale' | 'boucle' | 'carre' | 'double';
/** Forme du plateau, retirée au sort à chaque partie (voir shared/layout.ts). */
export interface BoardLayout {
  shape: BoardShape;
  seed: number;
  /** Embranchement : le chemin se sépare après `fork` et se rejoint à `merge`. */
  fork: number;
  merge: number;
}

/** Chemin choisi dans l'embranchement. `board` = chemin chill, `alt` = chemin crazy. */
export type Lane = 'chill' | 'crazy';

export interface DeckState {
  left: number;
  total: number;
}

export interface TileInfo {
  emoji: string;
  label: string;
  short: string; // description courte affichée sur la légende
  color: string; // couleur néon de la case
}

// ───────────────────────── Cartes / effets en attente ─────────────────────────

export type PendingKind =
  | 'card' // une carte à exécuter par une cible : "C'est fait" / joker
  | 'choosePlayer' // la cible choisit un autre joueur
  | 'timer' // compte à rebours collectif (munchies, méditation…)
  | 'info' // simple annonce à valider
  | 'draw' // la cible pioche elle-même dans le bon tas
  | 'chooseLane' // la cible choisit son chemin à l'embranchement
  | 'photo'; // la cible prend une photo pour l'album de la soirée

export interface PendingAction {
  id: string;
  kind: PendingKind;
  tileType: TileType;
  emoji: string;
  title: string;
  text: string;
  /** Joueur qui doit agir (bouton "C'est fait", choix…). */
  targetId: string;
  /** Joker "Je passe" autorisé. */
  skippable: boolean;
  /** Pour choosePlayer : joueurs sélectionnables. */
  choices?: string[];
  /** Pour timer : fin du compte à rebours (epoch ms), absent tant qu'on n'a pas lancé le chrono. */
  endsAt?: number;
  /** Pour timer : durée du chrono une fois lancé (ms). */
  duration?: number;
  /** Clé de résolution côté serveur (sérialisable, prêt pour Redis). */
  resolve: PendingResolve;
  /** Sous-titre type "Mode Chill" / "Miroir !". */
  badge?: string;
  /** Carte piochée dans un tas (animation de pioche) et illustration. */
  deck?: 'sativa' | 'indica';
  art?: string;
  intensity?: 1 | 2 | 3;
  /** Statistiques à créditer à la cible quand elle valide la carte. */
  taffes?: number;
  gage?: boolean;
}

export type PendingResolve =
  | { type: 'none' }
  | { type: 'giveTaffe'; amount: number }
  | { type: 'swap' }
  | { type: 'giveGage' }
  | { type: 'draw'; deck: 'sativa' | 'indica' }
  | { type: 'lane' }
  | { type: 'photo'; moment: 'debut' | 'fin' };

// ───────────────────────── Mini-jeux ─────────────────────────

export type MinigameType =
  | 'mime'
  | 'pendu'
  | 'dessin'
  | 'portrait'
  | 'motinterdit'
  | 'reflexe'
  | 'quipourrait'
  | 'emojimime'
  | 'defi'
  | 'nioui'
  | 'calcul'
  | 'estimation'
  | 'memoire'
  | 'espritcommun'
  | 'accent'
  | 'imitation'
  | 'pitch'
  | 'histoire'
  | 'choree'
  | 'serieux';

export type MinigamePurpose = 'indica' | 'prison' | 'collectif' | 'chill';

export type MinigamePhase = 'intro' | 'play' | 'vote' | 'result';

export interface MinigameResult {
  success: boolean | null; // null = jeu collectif (pas de réussite individuelle)
  text: string;
  deltas: Record<string, number>; // déplacement par joueur
  jokers: Record<string, number>; // jokers gagnés par joueur
  reveal?: string; // mot / réponse révélé
}

export interface Stroke {
  id: string;
  color: string;
  size: number;
  points: [number, number][]; // coordonnées normalisées 0..1
}

/** Vue publique d'un mini-jeu (les secrets ne sont présents que pour qui y a droit). */
export interface MinigameView {
  id: string;
  type: MinigameType;
  purpose: MinigamePurpose;
  title: string;
  emoji: string;
  rules: string;
  activeId: string | null; // null = collectif pur
  phase: MinigamePhase;
  endsAt: number | null;
  /** Données publiques spécifiques au jeu (masque du pendu, question, etc.). */
  data: Record<string, unknown>;
  /** Secret (mot à mimer…) — uniquement pour les joueurs autorisés. */
  secret: Record<string, unknown> | null;
  /** Ma propre soumission (réponse, vote) si j'en ai fait une. */
  mySubmission: unknown;
  /** Joueurs ayant déjà soumis/voté (sans révéler le contenu). */
  submitted: string[];
  /** Joueurs attendus pour la phase en cours. */
  expected: string[];
  result: MinigameResult | null;
}

// ───────────────────────── Room ─────────────────────────

export type RoomPhase = 'lobby' | 'playing' | 'ended';

export type TurnStep = 'roll' | 'moving' | 'effect' | 'minigame' | 'idle';

/** Intensité du plateau, choisie par l'hôte avant la partie. */
export type BoardIntensity = 'chill' | 'normal' | 'expert' | 'expertpp';

export interface Settings {
  prize: string;
  soberMode: boolean;
  intensity: BoardIntensity;
}

export interface DiceRoll {
  id: number;
  playerId: string;
  value: number; // valeur finale (après turbo/escargot)
  raw: number; // face du dé
  at: number;
}

export interface LogEntry {
  id: number;
  at: number;
  text: string;
}

export interface Award {
  emoji: string;
  title: string;
  playerId: string;
  detail: string;
}

export interface RoomView {
  code: string;
  phase: RoomPhase;
  hostId: string | null;
  players: PublicPlayer[];
  settings: Settings;
  board: Tile[];
  /** Cases du chemin crazy (layout.fork+1 … layout.merge-1). */
  alt: Tile[];
  layout: BoardLayout;
  decks: { sativa: DeckState; indica: DeckState };
  currentPlayerId: string | null;
  turnStep: TurnStep;
  turnNonce: number; // anti double-lancer
  lastRoll: DiceRoll | null;
  pending: PendingAction | null;
  minigame: MinigameView | null;
  log: LogEntry[];
  winnerId: string | null;
  ranking: string[]; // ordre du classement final
  awards: Award[];
  serverNow: number; // pour synchroniser les timers
  /** Pause munchies & co : fin du timer collectif global. */
  me: string | null; // id du joueur qui reçoit cette vue (null = écran plateau)
  /** Album photo de la soirée (conservé d'une partie à l'autre). */
  album: { id: string; name: string; count: number; last: AlbumPhoto | null } | null;
}

// ───────────────────────── Albums photo ─────────────────────────

export interface AlbumPhoto {
  id: string;
  takenAt: number;
  by: string; // pseudo du photographe
  byId: string;
  tile: 'debut' | 'fin';
  game: number; // n° de partie dans la soirée
  lat?: number;
  lng?: number;
  place?: string;
}

export interface Album {
  id: string;
  name: string;
  place: string | null;
  createdAt: number;
  updatedAt: number;
  games: number;
  people: string[];
  photos: AlbumPhoto[];
}

// ───────────────────────── Événements Socket.io ─────────────────────────

export interface Ack<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface SessionInfo {
  code: string;
  playerId: string;
  token: string;
}

export interface ClientToServer {
  'room:create': (p: { profile: Profile; avatar: string | null }, cb: (a: Ack<SessionInfo>) => void) => void;
  'room:join': (p: { code: string; profile: Profile; avatar: string | null }, cb: (a: Ack<SessionInfo>) => void) => void;
  'room:resume': (p: { code: string; token: string }, cb: (a: Ack<SessionInfo>) => void) => void;
  'room:watch': (p: { code: string }, cb: (a: Ack) => void) => void;
  'room:leave': () => void;
  'profile:update': (p: { profile: Profile; avatar?: string | null }, cb: (a: Ack) => void) => void;
  'host:kick': (p: { playerId: string }) => void;
  'host:settings': (p: Partial<Settings>) => void;
  'host:start': (cb: (a: Ack) => void) => void;
  'host:rematch': () => void;
  'host:skip': () => void; // débloque un tour coincé
  'game:roll': (p: { nonce: number }, cb: (a: Ack) => void) => void;
  'game:jailChallenge': (p: { nonce: number }) => void;
  'pending:done': (p: { id: string }) => void;
  'pending:joker': (p: { id: string }) => void;
  'pending:choose': (p: { id: string; playerId: string }) => void;
  'pending:start': (p: { id: string }) => void;
  'pending:draw': (p: { id: string; deck: 'sativa' | 'indica' }) => void;
  'pending:lane': (p: { id: string; lane: Lane }) => void;
  'pending:photo': (p: { id: string; image: string; lat?: number; lng?: number }, cb: (a: Ack) => void) => void;
  'host:album': (p: { albumId: string }, cb: (a: Ack) => void) => void;
  'silence:report': (p: { playerId: string }) => void;
  'mg:action': (p: { id: string; action: MinigameAction }) => void;
  'draw:stroke': (p: { mgId: string; stroke: Stroke; partial: boolean }) => void;
  'draw:clear': (p: { mgId: string }) => void;
}

export type MinigameAction =
  | { kind: 'vote'; value: boolean }
  | { kind: 'votePlayer'; playerId: string }
  | { kind: 'letter'; letter: string }
  | { kind: 'guess'; text: string }
  | { kind: 'answer'; value: string | number | string[] }
  | { kind: 'tap'; reactionMs: number; early: boolean }
  | { kind: 'drawing'; dataUrl: string }
  | { kind: 'done' } // l'acteur déclare avoir terminé (mime trouvé…)
  | { kind: 'start' } // lancer le chrono (fin de l'intro)
  | { kind: 'buzz' }; // un joueur signale une faute (mot interdit, "oui"…)

export interface ServerToClient {
  state: (view: RoomView) => void;
  kicked: () => void;
  toast: (p: { text: string; emoji?: string }) => void;
  'draw:stroke': (p: { mgId: string; stroke: Stroke; partial: boolean }) => void;
  'draw:clear': (p: { mgId: string }) => void;
  'draw:sync': (p: { mgId: string; strokes: Stroke[] }) => void;
}
