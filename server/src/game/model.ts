/**
 * Modèle interne du serveur. Tout est sérialisable en JSON (pas de Map, pas de
 * fonctions) pour pouvoir stocker les rooms dans Redis plus tard sans refonte.
 * Les timers vivent à part (voir timers.ts).
 */
import type {
  Award, DiceRoll, LogEntry, MinigamePhase, MinigamePurpose, MinigameResult, MinigameType,
  BoardLayout, Lane, MoveHint, PendingAction, PlayerStats, Profile, RoomPhase, Settings, Stroke, Tile, TurnStep,
} from '../shared/types.js';

export interface Player {
  id: string;
  token: string; // secret de reconnexion (jamais envoyé aux autres)
  profile: Profile;
  avatar: string | null; // dataURL (servie en HTTP)
  avatarV: number;
  position: number;
  lane: Lane | null; // chemin pris dans l'embranchement
  jokers: number;
  jailed: boolean;
  jailTurns: number;
  silenced: boolean;
  mirror: boolean;
  slowNext: boolean;
  turboNext: boolean;
  connected: boolean;
  disconnectedAt: number | null;
  stats: PlayerStats;
  move: MoveHint | null;
}

export interface Minigame {
  id: string;
  type: MinigameType;
  purpose: MinigamePurpose;
  title: string;
  emoji: string;
  rules: string;
  activeId: string | null;
  phase: MinigamePhase;
  endsAt: number | null;
  /** Données publiques. */
  data: Record<string, unknown>;
  /** Secret visible uniquement par `secretFor`. */
  secret: Record<string, unknown> | null;
  secretFor: string[];
  /** Données que personne ne voit (réponse du pendu, solutions…). */
  hidden: Record<string, unknown>;
  submissions: Record<string, unknown>;
  expected: string[];
  participants: string[];
  /** 'yesno' = phase de vote réussi/raté gérée génériquement. */
  voteMode: 'yesno' | 'custom' | null;
  result: MinigameResult | null;
  strokes: Stroke[];
  drawings: Record<string, string>; // portraits (dataURL)
}

export interface Room {
  code: string;
  phase: RoomPhase;
  hostId: string | null;
  players: Player[];
  settings: Settings;
  board: Tile[];
  alt: Tile[];
  layout: BoardLayout;
  /**
   * Pioches « sans remise » : pour chaque liste de contenu (cartes Sativa, mini-jeux,
   * mots, gages…), les indices pas encore tirés, mélangés. Conservées pendant les
   * revanches : une carte faite part sur le côté jusqu'à ce que tout le tas y soit passé.
   */
  bags: Record<string, number[]>;
  /** Enchaînements de cases dans le tour (raccourci → case d'arrivée…), pour éviter les boucles. */
  chain: number;
  /** Album photo de la soirée (disque). */
  albumId: string | null;
  gameNumber: number;
  indicaDrawn: number;
  turnIndex: number; // index dans players du joueur courant
  currentPlayerId: string | null;
  turnStep: TurnStep;
  turnNonce: number;
  extraTurn: boolean;
  lastRoll: DiceRoll | null;
  pending: PendingAction | null;
  minigame: Minigame | null;
  log: LogEntry[];
  winnerId: string | null;
  ranking: string[];
  awards: Award[];
  seq: number; // compteur pour ids (moves, logs, rolls)
  createdAt: number;
  lastActivity: number;
}

export const emptyStats = (): PlayerStats => ({
  taffes: 0, sativaCards: 0, gages: 0, minigamesWon: 0, minigamesLost: 0,
  prisonVisits: 0, stepsBack: 0, sixes: 0, jokersUsed: 0, turns: 0,
});
