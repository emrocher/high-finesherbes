/**
 * Mini-jeux Indica (+ 4:20 collectif + défi de prison).
 *
 * Cycle de vie : intro (règles, 5 s) → play (timer) → [vote] → result (5 s)
 * → application des déplacements → fin du tour.
 *
 * Barème : en mode individuel, réussir = +2 cases et +1 joker, rater = −1.
 * En mode collectif (4:20), les gagnants avancent de 2 (+1 joker).
 */
import { ALL_WORDS } from '../../data/words.js';
import {
  ACCENTS, ACCENT_PHRASES, CELEBRITES, CHOREES, EMOJI_MIME, ESPRIT_THEMES, ESTIMATIONS, HISTOIRE_MOTS, MEMORY_EMOJIS,
  PITCH_OBJETS, QUI_POURRAIT, SERIEUX_SITUATIONS, TABOO_CARDS,
} from '../../data/minigames.js';
import { drawFrom, drawMany } from './bags.js';
import { LIVE_DEFIS } from '../../data/gages.js';
import type { MinigameAction, MinigamePurpose, MinigameResult, MinigameType } from '../shared/types.js';
import {
  GameError, addJoker, addLog, afterMoves, connectedPlayers, endTurn, getPlayer, landAgain, name, sanitizeImage, walk,
} from './engine.js';
import { clearTimer, schedule } from './hooks.js';
import type { Minigame, Room } from './model.js';
import { compact, normalize, pick, randInt, shuffle, uid } from './util.js';

/** Mots sans espace de 4 à 12 lettres (Pendu). */
const PENDU_WORDS = ALL_WORDS.filter((w) => /^[A-Z]{4,12}$/.test(normalize(w.word)));

const INTRO_AUTO_MS = 120_000;
const VOTE_MS = 20_000;
const RESULT_MS = 6_000;

export interface StartOpts {
  text?: string;
  title?: string;
  emoji?: string;
}

interface Def {
  title: string;
  emoji: string;
  rules: string;
  /** Jouable en individuel (case Indica) */
  solo: boolean;
  /** Jouable en collectif (case 4:20) */
  collective: boolean;
  playMs: number;
  init(room: Room, mg: Minigame, opts: StartOpts): void;
  /** Entrée en phase de jeu (après l'intro). Par défaut : timer → onTimeout. */
  play?(room: Room, mg: Minigame): void;
  onAction?(room: Room, mg: Minigame, pid: string, a: MinigameAction): void;
  onTimeout(room: Room, mg: Minigame): void;
  /** Appelé quand la liste `expected` change (départ d'un joueur). */
  recheck?(room: Room, mg: Minigame): void;
}

// ───────────────────────── Helpers ─────────────────────────

const isCurrent = (room: Room, mg: Minigame) => room.minigame?.id === mg.id;

/** Timer lié à un mini-jeu : ignoré si le mini-jeu a changé entre-temps. */
function mgTimer(room: Room, mg: Minigame, key: 'mg' | 'mg2', ms: number, fn: () => void) {
  schedule(room, key, ms, () => {
    if (isCurrent(room, mg)) fn();
  });
}

const liveIds = (room: Room, ids: string[]) =>
  ids.filter((id) => getPlayer(room, id)?.connected);

const allSubmitted = (mg: Minigame) =>
  mg.expected.length > 0 && mg.expected.every((id) => id in mg.submissions);

function requireExpected(mg: Minigame, pid: string) {
  if (!mg.expected.includes(pid)) throw new GameError('Tu ne participes pas à cette phase');
  if (pid in mg.submissions) throw new GameError('Déjà envoyé');
}

/** Termine le mini-jeu : affiche le résultat puis applique les déplacements. */
function finish(
  room: Room,
  mg: Minigame,
  r: { success: boolean | null; text: string; reveal?: string; deltas?: Record<string, number>; jokers?: Record<string, number> },
) {
  const deltas = { ...(r.deltas ?? {}) };
  const jokers = { ...(r.jokers ?? {}) };
  const active = getPlayer(room, mg.activeId);
  if (mg.purpose !== 'collectif' && mg.purpose !== 'prison' && active && r.success !== null) {
    deltas[active.id] = (deltas[active.id] ?? 0) + (r.success ? 2 : -1);
    if (r.success) jokers[active.id] = (jokers[active.id] ?? 0) + 1;
  }
  if (mg.purpose === 'prison') {
    for (const k of Object.keys(deltas)) delete deltas[k];
    for (const k of Object.keys(jokers)) delete jokers[k];
  }
  const result: MinigameResult = { success: r.success, text: r.text, reveal: r.reveal, deltas, jokers };
  mg.phase = 'result';
  mg.voteMode = null;
  mg.result = result;
  mg.endsAt = Date.now() + RESULT_MS;
  clearTimer(room, 'mg2');

  // Statistiques
  if (active && r.success !== null) {
    if (r.success) active.stats.minigamesWon++;
    else active.stats.minigamesLost++;
  }
  if (mg.purpose === 'collectif') {
    for (const [id, d] of Object.entries(deltas)) if (d > 0) getPlayer(room, id)!.stats.minigamesWon++;
  }
  addLog(room, `${mg.emoji} ${mg.title} : ${r.text}`);
  mgTimer(room, mg, 'mg', RESULT_MS, () => applyResult(room, mg));
}

function applyResult(room: Room, mg: Minigame) {
  const r = mg.result!;
  room.minigame = null;
  if (mg.purpose === 'prison') {
    const p = getPlayer(room, mg.activeId);
    if (p && r.success) {
      p.jailed = false;
      p.jailTurns = 0;
      addLog(room, `🔓 ${name(p)} s’évade ! À toi de lancer le dé`);
      room.turnStep = 'roll';
      room.turnNonce++;
      return;
    }
    return endTurn(room);
  }
  // Le joueur dont c'est le tour joue la case où le résultat l'a envoyé (en avant ou en arrière).
  const cur = getPlayer(room, room.currentPlayerId);
  const from = cur?.position ?? -1;
  let ms = 0;
  for (const [id, d] of Object.entries(r.deltas)) {
    const p = getPlayer(room, id);
    if (p && d) ms = Math.max(ms, walk(room, p, d));
  }
  for (const [id, j] of Object.entries(r.jokers)) {
    const p = getPlayer(room, id);
    if (p && j) addJoker(p, j);
  }
  if (cur) return landAgain(room, cur, ms, from);
  afterMoves(room, ms, () => endTurn(room));
}

/** Phase de vote "réussi / raté" par les autres joueurs. */
function startYesNoVote(room: Room, mg: Minigame, reveal?: string) {
  clearTimer(room, 'mg2');
  mg.phase = 'vote';
  mg.voteMode = 'yesno';
  mg.submissions = {};
  if (reveal) mg.data.reveal = reveal;
  mg.expected = liveIds(room, mg.participants.filter((id) => id !== mg.activeId));
  mg.endsAt = Date.now() + VOTE_MS;
  if (mg.expected.length === 0) return tallyYesNo(room, mg);
  mgTimer(room, mg, 'mg', VOTE_MS, () => tallyYesNo(room, mg));
}

function tallyYesNo(room: Room, mg: Minigame) {
  const votes = Object.values(mg.submissions) as boolean[];
  const yes = votes.filter(Boolean).length;
  const no = votes.length - yes;
  const success = yes >= no; // égalité = bénéfice du doute
  const who = name(getPlayer(room, mg.activeId));
  finish(room, mg, {
    success,
    text: `${who} ${success ? 'réussit' : 'échoue'} (${yes} 👍 / ${no} 👎)`,
    reveal: mg.data.reveal as string | undefined,
  });
}

/**
 * Résultat pour les jeux jouables en solo ET en collectif.
 * - collectif : winners +2 (+1 joker), losers −1.
 * - solo : succès de l'acteur selon `activeSuccess`.
 */
function groupFinish(
  room: Room, mg: Minigame,
  o: { winners: string[]; losers?: string[]; activeSuccess: boolean; text: string; reveal?: string },
) {
  if (mg.purpose === 'collectif') {
    const deltas: Record<string, number> = {};
    const jokers: Record<string, number> = {};
    for (const id of o.winners) {
      deltas[id] = 2;
      jokers[id] = 1;
    }
    for (const id of o.losers ?? []) if (!o.winners.includes(id)) deltas[id] = -1;
    return finish(room, mg, { success: null, text: o.text, reveal: o.reveal, deltas, jokers });
  }
  finish(room, mg, { success: o.activeSuccess, text: o.text, reveal: o.reveal });
}

const names = (room: Room, ids: string[]) => ids.map((id) => name(getPlayer(room, id))).join(', ');

/** Mini-jeu "l'acteur fait un truc IRL, les autres votent". */
function actThenVote(
  base: Omit<Def, 'onTimeout' | 'onAction' | 'solo' | 'collective'> & { revealOf?: (mg: Minigame) => string | undefined },
): Def {
  return {
    ...base,
    solo: true,
    collective: false,
    onAction(room, mg, pid, a) {
      if (mg.phase === 'play' && a.kind === 'done' && pid === mg.activeId) {
        startYesNoVote(room, mg, base.revealOf?.(mg));
      }
    },
    onTimeout(room, mg) {
      startYesNoVote(room, mg, base.revealOf?.(mg));
    },
  };
}

const wordMask = (w: string) => w.split(' ').map((part) => part.length);

// ───────────────────────── Définitions ─────────────────────────

const DEFS: Record<MinigameType, Def> = {
  mime: actThenVote({
    title: 'Mime', emoji: '🤹',
    rules: 'Le mot n’apparaît que sur le téléphone du mimeur. Pas un bruit, pas un mot ! Les autres devinent à voix haute.',
    playMs: 60_000,
    init(room, mg) {
      const w = drawFrom(room, 'words', ALL_WORDS);
      mg.secret = { word: w.word, category: w.category };
      mg.secretFor = [mg.activeId!];
      mg.data = { category: w.category };
    },
    revealOf: (mg) => mg.secret?.word as string,
  }),

  motinterdit: actThenVote({
    title: 'Mot interdit', emoji: '🚫',
    rules: 'Fais deviner le mot sans prononcer les 3 mots interdits (ni le mot lui-même !).',
    playMs: 60_000,
    init(room, mg) {
      const c = drawFrom(room, 'taboo', TABOO_CARDS);
      mg.secret = { word: c.word, forbidden: c.forbidden };
      mg.secretFor = [mg.activeId!];
    },
    revealOf: (mg) => `${mg.secret?.word} (interdits : ${(mg.secret?.forbidden as string[]).join(', ')})`,
  }),

  defi: actThenVote({
    title: 'Défi live', emoji: '⚡',
    rules: 'Relève le défi IRL avant la fin du timer. Les autres jugent.',
    playMs: 60_000,
    init(room, mg, opts) {
      mg.data = { text: opts.text ?? drawFrom(room, 'defis', LIVE_DEFIS) };
    },
  }),

  accent: actThenVote({
    title: 'Accent challenge', emoji: '🗣️',
    rules: 'Lis la phrase avec l’accent imposé, le plus convaincant possible.',
    playMs: 30_000,
    init(room, mg) {
      mg.data = { accent: drawFrom(room, 'accents', ACCENTS), phrase: drawFrom(room, 'phrases', ACCENT_PHRASES) };
    },
  }),

  imitation: actThenVote({
    title: 'Imitation', emoji: '🎭',
    rules: 'Un personnage s’affiche sur ton téléphone. Imite-le (voix, gestes, répliques) sans dire son nom. Les autres devinent.',
    playMs: 60_000,
    init(room, mg) {
      mg.secret = { word: drawFrom(room, 'celebrites', CELEBRITES) };
      mg.secretFor = [mg.activeId!];
    },
    revealOf: (mg) => mg.secret?.word as string,
  }),

  pitch: actThenVote({
    title: 'Le télé-achat', emoji: '📺',
    rules: 'Vends cet objet absurde comme un pro du télé-achat pendant 40 s. Les autres jugent : achèteraient-ils ?',
    playMs: 40_000,
    init(room, mg) {
      mg.data = { label: 'Objet à vendre', text: drawFrom(room, 'pitch', PITCH_OBJETS) };
    },
  }),

  histoire: actThenVote({
    title: 'L’histoire à 3 mots', emoji: '📖',
    rules: 'Raconte une histoire de 45 s qui place les 3 mots imposés, dans l’ordre. Sans hésiter plus de 3 secondes !',
    playMs: 45_000,
    init(room, mg) {
      mg.data = { label: 'Mots à placer', text: drawMany(room, 'histoire', HISTOIRE_MOTS, 3).join(' · ') };
    },
  }),

  choree: actThenVote({
    title: 'La chorégraphie', emoji: '🕺',
    rules: 'Invente une danse de 20 s sur le thème imposé. Les autres la refont ensuite avec toi… s’ils ont aimé.',
    playMs: 30_000,
    init(room, mg) {
      mg.data = { label: 'Thème de la danse', text: drawFrom(room, 'chorees', CHOREES) };
    },
  }),

  serieux: {
    title: 'Garde ton sérieux', emoji: '😐',
    rules: 'Tu dois rester impassible 40 s pendant que les autres font tout pour te faire rire (sans te toucher). Un sourire = BUZZ.',
    solo: true, collective: false, playMs: 40_000,
    init(room, mg) {
      mg.data = { text: drawFrom(room, 'serieux', SERIEUX_SITUATIONS) };
    },
    onAction(room, mg, pid, a) {
      if (mg.phase === 'play' && a.kind === 'buzz' && pid !== mg.activeId) {
        finish(room, mg, { success: false, text: `${name(getPlayer(room, pid))} a vu ${name(getPlayer(room, mg.activeId))} craquer !` });
      }
    },
    onTimeout(room, mg) {
      finish(room, mg, { success: true, text: `${name(getPlayer(room, mg.activeId))} est resté·e de marbre 🗿` });
    },
  },

  nioui: {
    title: 'Ni oui ni non', emoji: '🙊',
    rules: 'Les autres te bombardent de questions pendant 45 s. Interdit de dire « oui » ou « non » ! Un joueur appuie sur BUZZ dès que tu craques.',
    solo: true, collective: false, playMs: 45_000,
    init() {},
    onAction(room, mg, pid, a) {
      if (mg.phase === 'play' && a.kind === 'buzz' && pid !== mg.activeId) {
        finish(room, mg, { success: false, text: `${name(getPlayer(room, pid))} a buzzé ${name(getPlayer(room, mg.activeId))} !` });
      }
    },
    onTimeout(room, mg) {
      finish(room, mg, { success: true, text: `${name(getPlayer(room, mg.activeId))} a tenu 45 secondes 💪` });
    },
  },

  pendu: {
    title: 'Pendu', emoji: '🪢',
    rules: 'Le mot est caché. Tout le monde propose des lettres sur son téléphone ! 7 erreurs max. Si le groupe trouve, le joueur actif avance.',
    solo: true, collective: false, playMs: 90_000,
    init(room, mg) {
      const w = drawFrom(room, 'pendu', PENDU_WORDS);
      const word = normalize(w.word);
      mg.hidden = { word };
      mg.data = { mask: word.split('').map(() => '_'), guessed: [], wrong: [], errors: 0, maxErrors: 7, category: w.category, last: null };
    },
    play(_room, mg) {
      mg.expected = [];
    },
    onAction(room, mg, pid, a) {
      if (mg.phase !== 'play' || !mg.participants.includes(pid)) return;
      const word = mg.hidden.word as string;
      const d = mg.data as { mask: string[]; guessed: string[]; wrong: string[]; errors: number; maxErrors: number; last: unknown };
      if (a.kind === 'letter') {
        const L = normalize(a.letter).slice(0, 1);
        if (!/^[A-Z]$/.test(L) || d.guessed.includes(L)) return;
        d.guessed.push(L);
        const ok = word.includes(L);
        if (ok) word.split('').forEach((c, i) => c === L && (d.mask[i] = c));
        else {
          d.wrong.push(L);
          d.errors++;
        }
        d.last = { playerId: pid, text: L, ok };
      } else if (a.kind === 'guess') {
        const g = compact(a.text);
        if (!g) return;
        if (g === compact(word)) d.mask = word.split('');
        else {
          d.errors += 2;
          d.wrong.push(normalize(a.text).slice(0, 14));
        }
        d.last = { playerId: pid, text: normalize(a.text).slice(0, 14), ok: g === compact(word) };
      } else return;
      if (!d.mask.includes('_')) {
        finish(room, mg, { success: true, text: `Mot trouvé grâce à ${name(getPlayer(room, pid))} !`, reveal: word });
      } else if (d.errors >= d.maxErrors) {
        finish(room, mg, { success: false, text: 'Pendu… 💀', reveal: word });
      }
    },
    onTimeout(room, mg) {
      finish(room, mg, { success: false, text: 'Temps écoulé !', reveal: mg.hidden.word as string });
    },
  },

  dessin: {
    title: 'Dessin express', emoji: '🎨',
    rules: 'Dessine le mot sur ton téléphone, le dessin s’affiche en direct chez tout le monde. Les autres tapent leurs réponses. Pas de lettres ni de chiffres !',
    solo: true, collective: false, playMs: 75_000,
    init(room, mg) {
      const w = drawFrom(room, 'words', ALL_WORDS);
      mg.secret = { word: w.word, category: w.category };
      mg.secretFor = [mg.activeId!];
      mg.data = { category: w.category, mask: wordMask(w.word), guesses: [], foundBy: null };
    },
    onAction(room, mg, pid, a) {
      if (mg.phase !== 'play' || a.kind !== 'guess' || pid === mg.activeId || !mg.participants.includes(pid)) return;
      const text = String(a.text).trim().slice(0, 40);
      if (!text) return;
      const word = mg.secret!.word as string;
      const guesses = mg.data.guesses as { playerId: string; text: string; ok: boolean }[];
      if (compact(text) === compact(word)) {
        mg.data.foundBy = pid;
        guesses.push({ playerId: pid, text: '✅ a trouvé !', ok: true });
        finish(room, mg, {
          success: true,
          text: `${name(getPlayer(room, pid))} a trouvé « ${word} » !`,
          reveal: word,
          deltas: { [pid]: 1 },
        });
      } else {
        guesses.push({ playerId: pid, text, ok: false });
        if (guesses.length > 40) guesses.shift();
      }
    },
    onTimeout(room, mg) {
      finish(room, mg, { success: false, text: 'Personne n’a trouvé 😬', reveal: mg.secret!.word as string });
    },
  },

  portrait: {
    title: 'Portrait express', emoji: '🖼️',
    rules: 'Chacun dessine le portrait du joueur indiqué en 30 secondes. Puis galerie et vote du meilleur !',
    solo: true, collective: true, playMs: 33_000,
    init(_room, mg) {
      const order = shuffle(mg.participants);
      const assignments: Record<string, string> = {};
      order.forEach((id, i) => (assignments[id] = order[(i + 1) % order.length]));
      mg.data = { assignments, gallery: [], votes: {} };
    },
    play(room, mg) {
      mg.expected = liveIds(room, mg.participants);
      mgTimer(room, mg, 'mg', this.playMs + 4_000, () => this.onTimeout(room, mg)); // marge d'upload
    },
    onAction(room, mg, pid, a) {
      if (mg.phase === 'play' && a.kind === 'drawing') {
        requireExpected(mg, pid);
        const img = sanitizeImage(a.dataUrl);
        if (!img) throw new GameError('Dessin invalide');
        mg.drawings[pid] = img;
        mg.submissions[pid] = true;
        this.recheck!(room, mg);
      } else if (mg.phase === 'vote' && a.kind === 'votePlayer') {
        requireExpected(mg, pid);
        if (!(a.playerId in mg.drawings)) throw new GameError('Portrait inconnu');
        if (a.playerId === pid && Object.keys(mg.drawings).length > 1) throw new GameError('Pas de vote pour soi !');
        mg.submissions[pid] = a.playerId;
        this.recheck!(room, mg);
      }
    },
    recheck(room, mg) {
      if (allSubmitted(mg)) this.onTimeout(room, mg);
    },
    onTimeout(room, mg) {
      if (mg.phase === 'play') {
        const authors = Object.keys(mg.drawings);
        if (authors.length === 0) return finish(room, mg, { success: false, text: 'Aucun dessin rendu 🙈' });
        const assignments = mg.data.assignments as Record<string, string>;
        mg.data.gallery = authors.map((a) => ({ authorId: a, targetId: assignments[a] }));
        mg.phase = 'vote';
        mg.voteMode = 'custom';
        mg.submissions = {};
        mg.expected = liveIds(room, mg.participants);
        mg.endsAt = Date.now() + 25_000;
        mgTimer(room, mg, 'mg', 25_000, () => this.onTimeout(room, mg));
        return;
      }
      const counts: Record<string, number> = {};
      for (const v of Object.values(mg.submissions) as string[]) counts[v] = (counts[v] ?? 0) + 1;
      mg.data.votes = counts;
      const max = Math.max(0, ...Object.values(counts));
      const winners = max > 0 ? Object.keys(counts).filter((k) => counts[k] === max) : [];
      groupFinish(room, mg, {
        winners,
        activeSuccess: !!mg.activeId && winners.includes(mg.activeId),
        text: winners.length ? `Meilleur portrait : ${names(room, winners)} (${max} vote${max > 1 ? 's' : ''})` : 'Aucun vote…',
      });
    },
  },

  reflexe: {
    title: 'Réflexe', emoji: '⚡',
    rules: 'Un bouton va apparaître au hasard sur tous les téléphones. Tape dessus le plus vite possible ! Trop tôt = éliminé. Le plus lent perd.',
    solo: true, collective: true, playMs: 12_000,
    init(_room, mg) {
      mg.data = { goAt: null, times: null };
    },
    play(room, mg) {
      mg.expected = liveIds(room, mg.participants);
      mg.endsAt = null;
      const delay = randInt(2_000, 6_000);
      mgTimer(room, mg, 'mg2', delay, () => {
        mg.data.goAt = Date.now();
        mgTimer(room, mg, 'mg', 5_000, () => this.onTimeout(room, mg));
      });
      mgTimer(room, mg, 'mg', delay + 6_000, () => this.onTimeout(room, mg));
    },
    onAction(room, mg, pid, a) {
      if (mg.phase !== 'play' || a.kind !== 'tap') return;
      requireExpected(mg, pid);
      const early = a.early || mg.data.goAt === null;
      mg.submissions[pid] = early ? -1 : Math.max(80, Math.min(5_000, Math.round(a.reactionMs)));
      this.recheck!(room, mg);
    },
    recheck(room, mg) {
      if (allSubmitted(mg)) this.onTimeout(room, mg);
    },
    onTimeout(room, mg) {
      const SLOW = 99_999;
      const score = (id: string) => {
        const v = mg.submissions[id] as number | undefined;
        return v === undefined || v < 0 ? SLOW : v;
      };
      const ids = mg.participants.filter((id) => getPlayer(room, id));
      mg.data.times = Object.fromEntries(ids.map((id) => [id, (mg.submissions[id] as number | undefined) ?? null]));
      const sorted = [...ids].sort((a, b) => score(a) - score(b));
      const worst = score(sorted[sorted.length - 1]);
      const slowest = ids.filter((id) => score(id) === worst);
      const fastest = score(sorted[0]) < SLOW ? [sorted[0]] : [];
      groupFinish(room, mg, {
        winners: fastest,
        losers: slowest,
        activeSuccess: !!mg.activeId && !slowest.includes(mg.activeId),
        text: `${fastest.length ? `Plus rapide : ${names(room, fastest)} (${score(fastest[0])} ms). ` : ''}Plus lent : ${names(room, slowest)}`,
      });
    },
  },

  quipourrait: {
    title: 'Qui pourrait…', emoji: '🤔',
    rules: 'Vote anonyme : désigne la personne qui correspond le mieux. Pour gagner, vote comme la majorité !',
    solo: true, collective: true, playMs: 25_000,
    init(room, mg) {
      mg.data = { question: drawFrom(room, 'quipourrait', QUI_POURRAIT), counts: null };
    },
    play(room, mg) {
      mg.expected = liveIds(room, mg.participants);
    },
    onAction(room, mg, pid, a) {
      if (mg.phase !== 'play' || a.kind !== 'votePlayer') return;
      requireExpected(mg, pid);
      if (!getPlayer(room, a.playerId)) throw new GameError('Joueur inconnu');
      mg.submissions[pid] = a.playerId;
      this.recheck!(room, mg);
    },
    recheck(room, mg) {
      if (allSubmitted(mg)) this.onTimeout(room, mg);
    },
    onTimeout(room, mg) {
      const counts: Record<string, number> = {};
      for (const v of Object.values(mg.submissions) as string[]) counts[v] = (counts[v] ?? 0) + 1;
      mg.data.counts = counts;
      const max = Math.max(0, ...Object.values(counts));
      const top = max > 0 ? Object.keys(counts).filter((k) => counts[k] === max) : [];
      const majorityVoters = Object.entries(mg.submissions).filter(([, v]) => top.includes(v as string)).map(([k]) => k);
      groupFinish(room, mg, {
        winners: majorityVoters,
        activeSuccess: !!mg.activeId && majorityVoters.includes(mg.activeId),
        text: top.length ? `La majorité désigne ${names(room, top)} (${max} vote${max > 1 ? 's' : ''})` : 'Personne n’a voté',
      });
    },
  },

  calcul: {
    title: 'Calcul mental flash', emoji: '🧮',
    rules: '5 calculs, 35 secondes. Le meilleur score gagne (égalité acceptée).',
    solo: true, collective: true, playMs: 35_000,
    init(_room, mg) {
      const qs: string[] = [];
      const ans: number[] = [];
      for (let i = 0; i < 5; i++) {
        const op = pick(['+', '−', '×'] as const);
        let a: number, b: number, r: number;
        if (op === '+') { a = randInt(12, 89); b = randInt(12, 89); r = a + b; }
        else if (op === '−') { a = randInt(30, 99); b = randInt(5, a - 5); r = a - b; }
        else { a = randInt(3, 12); b = randInt(3, 12); r = a * b; }
        qs.push(`${a} ${op} ${b}`);
        ans.push(r);
      }
      mg.hidden = { answers: ans };
      mg.data = { questions: qs, scores: null, solutions: null };
    },
    play(room, mg) {
      mg.expected = liveIds(room, mg.participants);
    },
    onAction(room, mg, pid, a) {
      if (mg.phase !== 'play' || a.kind !== 'answer' || !Array.isArray(a.value)) return;
      requireExpected(mg, pid);
      mg.submissions[pid] = a.value.slice(0, 5).map((v) => String(v).trim());
      this.recheck!(room, mg);
    },
    recheck(room, mg) {
      if (allSubmitted(mg)) this.onTimeout(room, mg);
    },
    onTimeout(room, mg) {
      const sol = mg.hidden.answers as number[];
      const scores: Record<string, number> = {};
      for (const id of mg.participants) {
        const sub = (mg.submissions[id] as string[] | undefined) ?? [];
        scores[id] = sol.filter((s, i) => Number(sub[i]) === s && sub[i] !== '').length;
      }
      mg.data.scores = scores;
      mg.data.solutions = sol;
      const best = Math.max(0, ...Object.values(scores));
      const winners = best > 0 ? Object.keys(scores).filter((k) => scores[k] === best) : [];
      groupFinish(room, mg, {
        winners,
        activeSuccess: !!mg.activeId && winners.includes(mg.activeId),
        text: winners.length ? `Meilleur score ${best}/5 : ${names(room, winners)}` : 'Zéro pointé pour tout le monde 🙃',
      });
    },
  },

  estimation: {
    title: 'Estimation', emoji: '🎯',
    rules: 'Donne ta meilleure estimation. La réponse la plus proche gagne !',
    solo: true, collective: true, playMs: 25_000,
    init(room, mg) {
      const q = drawFrom(room, 'estimations', ESTIMATIONS);
      mg.hidden = { answer: q.answer };
      mg.data = { question: q.question, unit: q.unit ?? '', answers: null, solution: null };
    },
    play(room, mg) {
      mg.expected = liveIds(room, mg.participants);
    },
    onAction(room, mg, pid, a) {
      if (mg.phase !== 'play' || a.kind !== 'answer') return;
      requireExpected(mg, pid);
      const n = Number(String(a.value).replace(',', '.').replace(/\s/g, ''));
      if (!Number.isFinite(n)) throw new GameError('Entre un nombre');
      mg.submissions[pid] = n;
      this.recheck!(room, mg);
    },
    recheck(room, mg) {
      if (allSubmitted(mg)) this.onTimeout(room, mg);
    },
    onTimeout(room, mg) {
      const sol = mg.hidden.answer as number;
      const subs = mg.submissions as Record<string, number>;
      mg.data.answers = subs;
      mg.data.solution = sol;
      const ids = Object.keys(subs);
      const best = Math.min(...ids.map((id) => Math.abs(subs[id] - sol)));
      const winners = ids.filter((id) => Math.abs(subs[id] - sol) === best);
      groupFinish(room, mg, {
        winners,
        activeSuccess: !!mg.activeId && winners.includes(mg.activeId),
        text: winners.length ? `Réponse : ${sol}. Le plus proche : ${names(room, winners)}` : `Réponse : ${sol}. Personne n’a répondu`,
        reveal: String(sol),
      });
    },
  },

  memoire: {
    title: 'Mémoire', emoji: '🧠',
    rules: 'Mémorise la séquence de 6 emojis en 5 secondes, puis reproduis-la dans l’ordre.',
    solo: true, collective: true, playMs: 25_000,
    init(_room, mg) {
      const pool = shuffle(MEMORY_EMOJIS);
      const seq = pool.slice(0, 6);
      mg.hidden = { seq };
      mg.data = { options: shuffle([...seq, ...pool.slice(6, 9)]), length: 6, showing: false, scores: null, solution: null };
    },
    play(room, mg) {
      mg.data.sequence = mg.hidden.seq;
      mg.data.showing = true;
      mgTimer(room, mg, 'mg2', 5_000, () => {
        delete mg.data.sequence;
        mg.data.showing = false;
        mg.expected = liveIds(room, mg.participants);
      });
    },
    onAction(room, mg, pid, a) {
      if (mg.phase !== 'play' || mg.data.showing || a.kind !== 'answer' || !Array.isArray(a.value)) return;
      requireExpected(mg, pid);
      mg.submissions[pid] = a.value.slice(0, 6).map(String);
      this.recheck!(room, mg);
    },
    recheck(room, mg) {
      if (allSubmitted(mg)) this.onTimeout(room, mg);
    },
    onTimeout(room, mg) {
      const seq = mg.hidden.seq as string[];
      const scores: Record<string, number> = {};
      for (const id of mg.participants) {
        const sub = (mg.submissions[id] as string[] | undefined) ?? [];
        scores[id] = seq.filter((e, i) => sub[i] === e).length;
      }
      mg.data.scores = scores;
      mg.data.solution = seq;
      const best = Math.max(0, ...Object.values(scores));
      const winners = best > 0 ? Object.keys(scores).filter((k) => scores[k] === best) : [];
      const activeScore = mg.activeId ? scores[mg.activeId] ?? 0 : 0;
      groupFinish(room, mg, {
        winners,
        activeSuccess: activeScore >= 5,
        text: mg.purpose === 'collectif'
          ? (winners.length ? `Meilleure mémoire (${best}/6) : ${names(room, winners)}` : 'Mémoire de poisson rouge générale 🐟')
          : `${name(getPlayer(room, mg.activeId))} : ${activeScore}/6 (5 requis)`,
        reveal: seq.join(' '),
      });
    },
  },

  espritcommun: {
    title: 'Esprit commun', emoji: '🔮',
    rules: 'Écris le premier mot qui te vient pour ce thème. Tu gagnes si au moins un autre joueur écrit la même chose !',
    solo: true, collective: true, playMs: 25_000,
    init(room, mg) {
      mg.data = { theme: drawFrom(room, 'esprit', ESPRIT_THEMES), answers: null, matched: null };
    },
    play(room, mg) {
      mg.expected = liveIds(room, mg.participants);
    },
    onAction(room, mg, pid, a) {
      if (mg.phase !== 'play' || a.kind !== 'answer') return;
      requireExpected(mg, pid);
      const t = String(a.value).trim().slice(0, 30);
      if (!t) throw new GameError('Écris un mot');
      mg.submissions[pid] = t;
      this.recheck!(room, mg);
    },
    recheck(room, mg) {
      if (allSubmitted(mg)) this.onTimeout(room, mg);
    },
    onTimeout(room, mg) {
      const subs = mg.submissions as Record<string, string>;
      const groups: Record<string, string[]> = {};
      for (const [id, t] of Object.entries(subs)) (groups[compact(t)] ??= []).push(id);
      const matched = Object.values(groups).filter((g) => g.length > 1).flat();
      mg.data.answers = subs;
      mg.data.matched = matched;
      groupFinish(room, mg, {
        winners: matched,
        activeSuccess: !!mg.activeId && matched.includes(mg.activeId),
        text: matched.length ? `Esprits connectés : ${names(room, matched)} 🔮` : 'Aucune connexion mentale…',
      });
    },
  },

  emojimime: {
    title: 'Émojis mimés', emoji: '🙊',
    rules: 'Une suite de 5 émojis s’affiche sur ton téléphone. Mime-les un par un, dans l’ordre (pas un bruit !). Les autres doivent tout retenir puis réécrire la suite dans le jeu. Réussi si quelqu’un en retrouve au moins 4 bien placés.',
    solo: true, collective: false, playMs: 120_000,
    init(room, mg) {
      const seq = drawMany(room, 'emojimime', EMOJI_MIME, EMOJI_LEN);
      const others = shuffle(EMOJI_MIME.filter((e) => !seq.includes(e))).slice(0, 7);
      mg.secret = { seq };
      mg.secretFor = [mg.activeId!];
      mg.hidden = { seq };
      mg.data = { stage: 'mime', step: 0, length: EMOJI_LEN, options: shuffle([...seq, ...others]), scores: null, solution: null, answers: null };
    },
    play(_room, mg) {
      mg.expected = [];
    },
    onAction(room, mg, pid, a) {
      if (mg.phase !== 'play') return;
      const d = mg.data as { stage: string; step: number; length: number };
      if (d.stage === 'mime') {
        if (a.kind !== 'done' || pid !== mg.activeId) return;
        d.step++;
        if (d.step >= d.length) emojiAnswerStage(room, mg);
        return;
      }
      if (a.kind !== 'answer' || !Array.isArray(a.value)) return;
      requireExpected(mg, pid);
      mg.submissions[pid] = a.value.slice(0, d.length).map(String);
      this.recheck!(room, mg);
    },
    recheck(room, mg) {
      if (mg.data.stage === 'answer' && allSubmitted(mg)) this.onTimeout(room, mg);
    },
    onTimeout(room, mg) {
      if (mg.data.stage === 'mime') return emojiAnswerStage(room, mg);
      const seq = mg.hidden.seq as string[];
      const scores: Record<string, number> = {};
      for (const id of mg.participants) {
        if (id === mg.activeId) continue;
        const sub = (mg.submissions[id] as string[] | undefined) ?? [];
        scores[id] = seq.filter((e, i) => sub[i] === e).length;
      }
      mg.data.scores = scores;
      mg.data.solution = seq;
      mg.data.answers = mg.submissions;
      const best = Math.max(0, ...Object.values(scores));
      const perfect = Object.keys(scores).filter((id) => scores[id] === seq.length);
      finish(room, mg, {
        success: best >= seq.length - 1,
        text: best >= seq.length - 1
          ? `Message reçu ! Meilleure mémoire : ${best}/${seq.length}`
          : `Personne n’a suivi… meilleur score ${best}/${seq.length} (4 requis)`,
        reveal: seq.join(' '),
        deltas: Object.fromEntries(perfect.map((id) => [id, 1])),
      });
    },
  },
};

/** Émojis mimés : fin du mime, les autres réécrivent la suite. */
const EMOJI_ANSWER_MS = 45_000;
const EMOJI_LEN = 5;
function emojiAnswerStage(room: Room, mg: Minigame) {
  mg.data.stage = 'answer';
  mg.submissions = {};
  mg.expected = liveIds(room, mg.participants.filter((id) => id !== mg.activeId));
  mg.endsAt = Date.now() + EMOJI_ANSWER_MS;
  if (mg.expected.length === 0) return DEFS.emojimime.onTimeout(room, mg);
  mgTimer(room, mg, 'mg', EMOJI_ANSWER_MS, () => DEFS.emojimime.onTimeout(room, mg));
}

// ───────────────────────── API publique ─────────────────────────

/** Nombre de mini-jeux différents (taille du tas Indica). */
export const INDICA_TOTAL = Object.keys(DEFS).length;

/**
 * Choisit un mini-jeu dans le tas Indica (sans remise) : un jeu déjà joué ne revient
 * qu'une fois tous les autres passés, y compris d'une revanche à l'autre.
 */
export function randomIndicaGame(room: Room, collective = false): MinigameType {
  const n = connectedPlayers(room).length;
  const types = Object.keys(DEFS) as MinigameType[];
  return drawFrom(room, 'minigames', types, (t) => {
    const d = DEFS[t];
    if (collective ? !d.collective : !d.solo) return false;
    if (t === 'portrait' && n > 8) return false; // trop long au-delà
    return true;
  });
}

export function startMinigame(
  room: Room, type: MinigameType, activeId: string | null, purpose: MinigamePurpose, opts: StartOpts = {},
): void {
  const def = DEFS[type];
  const mg: Minigame = {
    id: uid(8),
    type,
    purpose,
    title: opts.title ?? (purpose === 'prison' ? 'Défi d’évasion' : def.title),
    emoji: opts.emoji ?? (purpose === 'prison' ? '⛓️' : def.emoji),
    rules: def.rules,
    activeId,
    phase: 'intro',
    endsAt: null,
    data: {},
    secret: null,
    secretFor: [],
    hidden: {},
    submissions: {},
    expected: [],
    participants: connectedPlayers(room).map((p) => p.id),
    voteMode: null,
    result: null,
    strokes: [],
    drawings: {},
  };
  def.init(room, mg, opts);
  if (purpose === 'indica' || purpose === 'chill') room.indicaDrawn++;
  room.minigame = mg;
  room.pending = null;
  room.turnStep = 'minigame';
  addLog(room, `${mg.emoji} Mini-jeu : ${mg.title}${activeId ? ` pour ${name(getPlayer(room, activeId))}` : ' (collectif)'}`);
  // L'intro attend que le joueur lance le chrono (filet de sécurité : départ auto après 2 min).
  mg.endsAt = null;
  mgTimer(room, mg, 'mg', INTRO_AUTO_MS, () => beginPlay(room, mg));
}

/** Fin de l'intro : le chrono démarre. */
function beginPlay(room: Room, mg: Minigame): void {
  if (!isCurrent(room, mg) || mg.phase !== 'intro') return;
  const def = DEFS[mg.type];
  mg.phase = 'play';
  mg.endsAt = Date.now() + def.playMs;
  mg.submissions = {};
  if (def.play) def.play(room, mg);
  if (mg.type !== 'portrait' && mg.type !== 'reflexe') {
    mgTimer(room, mg, 'mg', def.playMs, () => def.onTimeout(room, mg));
  }
}

/** Qui peut lancer le chrono : le joueur actif (ou celui dont c'est le tour), et l'hôte. */
export const canStartMinigame = (room: Room, mg: Minigame, pid: string) =>
  pid === (mg.activeId ?? room.currentPlayerId) || pid === room.hostId;

export function minigameAction(room: Room, pid: string, mgId: string, a: MinigameAction): void {
  const mg = room.minigame;
  if (!mg || mg.id !== mgId) throw new GameError('Mini-jeu terminé');
  if (a.kind === 'start') {
    if (mg.phase !== 'intro') return;
    if (!canStartMinigame(room, mg, pid)) throw new GameError('C’est au joueur de lancer le chrono');
    return beginPlay(room, mg);
  }
  if (mg.phase === 'intro') return;
  if (mg.phase === 'vote' && mg.voteMode === 'yesno') {
    if (a.kind !== 'vote') return;
    requireExpected(mg, pid);
    mg.submissions[pid] = !!a.value;
    if (allSubmitted(mg)) tallyYesNo(room, mg);
    return;
  }
  DEFS[mg.type].onAction?.(room, mg, pid, a);
}

/** Un joueur part / se déconnecte : on ne l'attend plus. */
export function onMinigamePlayerGone(room: Room, pid: string): void {
  const mg = room.minigame;
  if (!mg || !mg.expected.includes(pid)) return;
  mg.expected = mg.expected.filter((id) => id !== pid);
  if (mg.phase === 'vote' && mg.voteMode === 'yesno') {
    if (mg.expected.length === 0 || allSubmitted(mg)) tallyYesNo(room, mg);
  } else if (mg.phase !== 'result') {
    if (mg.expected.length === 0) DEFS[mg.type].onTimeout(room, mg);
    else DEFS[mg.type].recheck?.(room, mg);
  }
}

/** Annule le mini-jeu sans appliquer de résultat (l'appelant gère la suite du tour). */
export function cancelMinigame(room: Room): void {
  clearTimer(room, 'mg');
  clearTimer(room, 'mg2');
  room.minigame = null;
}
