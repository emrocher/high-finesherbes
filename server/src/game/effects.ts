/**
 * Effets des cases : appelé quand un pion s'arrête sur une case (après le dé).
 * Quand le joueur dont c'est le tour est déplacé (en avant ou en arrière : raccourci,
 * toboggan, trou noir, échange, tornade, aimant, abduction, mini-jeu), il joue aussi
 * la case d'arrivée (voir landAgain, max 3 enchaînements). Les autres joueurs déplacés
 * ne jouent pas leur case.
 */
import { DJ_PROMPTS } from '../../data/gages.js';
import { SATIVA_CARDS, type SativaCard } from '../../data/sativa.js';
import { TILE_INFO } from '../shared/tiles.js';
import type { PendingAction, Tile } from '../shared/types.js';
import {
  addJoker, addLog, afterMoves, connectedPlayers, endTurn, gageText, jump, landAgain, name, redirect,
  setPending, swapPlaces, walk,
} from './engine.js';
import { drawFrom } from './bags.js';
import { randomIndicaGame, startMinigame } from './minigames.js';
import type { Player, Room } from './model.js';

type Card = Omit<PendingAction, 'id'>;

const info = (tile: Tile, p: Player, title: string, text: string, extra: Partial<Card> = {}): Card => ({
  kind: 'info',
  tileType: tile.type,
  emoji: TILE_INFO[tile.type].emoji,
  title,
  text,
  targetId: p.id,
  skippable: false,
  resolve: { type: 'none' },
  ...extra,
});

/** Nombre de taffes ajusté au niveau de tolérance. */
function taffesFor(p: Player, base: number): number {
  if (p.profile.tolerance === 'chill') return Math.max(1, base - 1);
  if (p.profile.tolerance === 'veteran') return base + 1;
  return base;
}

/** Carte gage (mode sans conso). */
function gageCard(room: Room, tile: Tile, target: Player, badge?: string): Card {
  return {
    kind: 'card',
    tileType: tile.type,
    emoji: '🎭',
    title: 'Gage !',
    text: gageText(room),
    targetId: target.id,
    skippable: true,
    resolve: { type: 'none' },
    badge,
    gage: true,
  };
}

/** Étape « pioche » : la cible doit toucher le bon tas. */
function drawCard(tile: Tile, p: Player, deck: 'sativa' | 'indica'): Card {
  return {
    kind: 'draw',
    tileType: tile.type,
    emoji: deck === 'sativa' ? 'S' : 'I',
    title: deck === 'sativa' ? 'Pioche une carte Sativa' : 'Pioche une carte Indica',
    text: `Touche la pioche ${deck === 'sativa' ? 'Sativa' : 'Indica'} pour tirer ta carte.`,
    targetId: p.id,
    skippable: false,
    resolve: { type: 'draw', deck },
  };
}

/** Carte Sativa piochée sur le dessus du tas. */
function drawSativa(room: Room, p: Player, tile: Tile, sober: boolean): void {
  // Profil Chill : 40 % des cartes Sativa deviennent des mini-jeux.
  if (!sober && p.profile.tolerance === 'chill' && Math.random() < 0.4) {
    addLog(room, `🌱 Mode Chill : ${name(p)} joue un mini-jeu à la place`);
    return startMinigame(room, randomIndicaGame(room), p.id, 'chill');
  }
  const { target, badge } = redirect(room, p);
  if (sober) return setPending(room, gageCard(room, tile, target, badge));
  // Intensité de la carte : profil du joueur + intensité du plateau choisie par l'hôte.
  const tol = target.profile.tolerance;
  const board = room.settings.intensity;
  const min = tol === 'veteran' || board === 'expertpp' ? 2 : 1;
  const max = tol === 'chill' || board === 'chill' ? 2 : 3;
  const fits = (c: SativaCard) => c.intensity >= min && c.intensity <= Math.max(min, max);
  // Pioche sans remise : une carte faite ne revient qu'une fois tout le tas passé.
  const card = drawFrom(room, 'sativa', SATIVA_CARDS, fits, () => addLog(room, '🔄 Le tas Sativa est remélangé'));
  target.stats.sativaCards++;
  addLog(room, `🔴 ${name(target)} pioche « ${card.title} »`);
  return setPending(room, {
    kind: 'card',
    tileType: tile.type,
    emoji: 'S',
    title: card.title,
    text: card.text,
    targetId: target.id,
    skippable: true,
    resolve: { type: 'none' },
    badge,
    deck: 'sativa',
    art: card.art,
    intensity: card.intensity,
    taffes: card.taffes,
  });
    }

export function applyTile(room: Room, p: Player, tile: Tile): void {
  const sober = room.settings.soberMode;
  const t = TILE_INFO[tile.type];

  switch (tile.type) {
    case 'start':
    case 'neutre': {
      addLog(room, `🟦 ${name(p)} se pose sur une case neutre`);
      return afterMoves(room, 400, () => endTurn(room));
    }

    case 'taffe1':
    case 'taffe2': {
      const { target, badge } = redirect(room, p);
      if (sober) return setPending(room, gageCard(room, tile, target, badge));
      const n = taffesFor(target, tile.type === 'taffe1' ? 1 : 2);
      addLog(room, `💨 ${name(target)} : ${n} taffe${n > 1 ? 's' : ''}`);
      return setPending(room, {
        kind: 'card',
        tileType: tile.type,
        emoji: '💨',
        title: `${n} taffe${n > 1 ? 's' : ''}`,
        text: `${name(target)}, prends ${n} taffe${n > 1 ? 's' : ''}. Tranquille, à ton rythme.`,
        targetId: target.id,
        skippable: true,
        resolve: { type: 'none' },
        badge: badge ?? toleranceBadge(target, tile.type === 'taffe1' ? 1 : 2, n),
        taffes: n,
      });
    }

    case 'donne': {
      const choices = connectedPlayers(room).filter((x) => x.id !== p.id).map((x) => x.id);
      if (!choices.length) return afterMoves(room, 0, () => endTurn(room));
      return setPending(room, {
        kind: 'choosePlayer',
        tileType: tile.type,
        emoji: '🎁',
        title: sober ? 'Offre un gage' : 'Donne une taffe',
        text: sober ? 'Choisis à qui tu offres un gage.' : 'Choisis à qui tu offres une taffe.',
        targetId: p.id,
        skippable: false,
        choices,
        resolve: sober ? { type: 'giveGage' } : { type: 'giveTaffe', amount: 1 },
      });
    }

    case 'prison': {
      p.jailed = true;
      p.jailTurns = 0;
      p.stats.prisonVisits++;
      addLog(room, `🔒 ${name(p)} part en prison`);
      return setPending(room, info(tile, p, 'En prison !',
        'Tu es bloqué·e jusqu’à faire un 6… ou tu peux tenter un défi Indica à ton prochain tour pour t’évader. Libération automatique après 3 tours.'));
    }

    case 'sativa':
      return setPending(room, drawCard(tile, p, 'sativa'), () => drawSativa(room, p, tile, sober));

    case 'indica':
      return setPending(room, drawCard(tile, p, 'indica'), () => {
        addLog(room, `🟢 ${name(p)} pioche une carte Indica`);
        startMinigame(room, randomIndicaGame(room), p.id, 'indica');
      });

    case 'quatrevingt':
      addLog(room, '⏰ 4:20 ! Mini-jeu collectif');
      return startMinigame(room, randomIndicaGame(room, true), null, 'collectif');

    case 'tornade': {
      const from = p.position;
      for (const x of room.players) walk(room, x, -3);
      addLog(room, '🌀 Tornade ! Tout le monde recule de 3');
      setPending(room, info(tile, p, 'Tornade !', 'Tout le monde recule de 3 cases. Accrochez vos bobs. Tu joues ta nouvelle case !'),
        () => landAgain(room, p, 0, from));
      return;
    }

    case 'echange': {
      const choices = room.players.filter((x) => x.id !== p.id).map((x) => x.id);
      return setPending(room, {
        kind: 'choosePlayer',
        tileType: tile.type,
        emoji: '🔁',
        title: 'Échange',
        text: 'Choisis avec qui tu échanges ta place.',
        targetId: p.id,
        skippable: false,
        choices,
        resolve: { type: 'swap' },
      });
    }

    case 'munchies':
      addLog(room, '🍕 Pause munchies !');
      return setPending(room, {
        ...info(tile, p, 'Munchies !', 'Tout le monde va chercher un snack. Pause de 2 minutes. 🍪🍟🍫'),
        kind: 'timer',
        duration: 120_000,
      });

    case 'meditation':
      return setPending(room, {
        ...info(tile, p, 'Méditation', 'Tout le monde ferme les yeux et respire : inspire 4 s, bloque 4 s, expire 4 s. 🧘'),
        kind: 'timer',
        duration: 30_000,
      });

    case 'hydratation':
      addLog(room, '💧 Hydratation générale');
      // Vraie case, pas de joker possible.
      return setPending(room, {
        ...info(tile, p, 'Hydratation !', 'Tout le monde boit un verre d’eau. Ce n’est pas optionnel 💧'),
        kind: 'card',
      });

    case 'dj':
      return setPending(room, { ...info(tile, p, 'DJ Booth', drawFrom(room, 'dj', DJ_PROMPTS)), kind: 'card' });

    case 'compliment':
      return setPending(room, {
        ...info(tile, p, 'Love Bomb', 'Fais un compliment sincère à chaque joueur de la partie. 💖'),
        kind: 'card',
      });

    case 'trounoir': {
      const { target, badge } = redirect(room, p);
      const from = target.position;
      const ms = jump(room, target, target.position - 10);
      addLog(room, `🕳️ ${name(target)} est aspiré·e par un trou noir (−10)`);
      return setPending(room, info(tile, target, 'Trou noir !', `${name(target)} recule de 10 cases.`, { badge }),
        () => landAgain(room, target, ms, from));
    }

    case 'raccourci':
    case 'toboggan': {
      const to = tile.to ?? tile.index;
      const from = p.position;
      const ms = jump(room, p, to);
      const up = to > tile.index;
      addLog(room, `${t.emoji} ${name(p)} ${up ? 'prend un raccourci' : 'glisse sur un toboggan'} → case ${to}`);
      return setPending(room, info(tile, p, up ? 'Raccourci !' : 'Toboggan !',
        up ? `Tu files directement case ${to} 🚀 Et tu joues la case où tu atterris !` : `Wiiii… tu glisses jusqu’à la case ${to}. Et tu joues la case où tu atterris !`),
        () => landAgain(room, p, ms, from));
    }

    case 'miroir':
      p.mirror = true;
      addLog(room, `🪞 ${name(p)} active un miroir`);
      return setPending(room, info(tile, p, 'Miroir',
        'Le prochain effet que tu subis (taffe, carte, recul…) sera renvoyé à un autre joueur au hasard.'));

    case 'silence': {
      const { target, badge } = redirect(room, p);
      target.silenced = true;
      addLog(room, `😶 ${name(target)} n’a plus le droit de parler`);
      return setPending(room, info(tile, target, 'Silence !',
        `${name(target)} ne peut plus parler jusqu’à son prochain tour. Les autres : appuyez sur « Il/elle a parlé ! » pour lui faire perdre 2 cases.`,
        { badge }));
    }

    case 'rejoue':
      room.extraTurn = true;
      return setPending(room, info(tile, p, 'Rejoue !', 'Tu relances le dé tout de suite 🎲'));

    case 'aimant': {
      const leader = [...room.players].sort((a, b) => b.position - a.position)[0];
      const { target, badge } = redirect(room, leader);
      const from = target.position;
      const ms = walk(room, target, -4);
      addLog(room, `🧲 L’aimant attire ${name(target)} en arrière (−4)`);
      return setPending(room, info(tile, p, 'Aimant',
        target.id === p.id ? 'C’est toi le premier… tu recules de 4 toi-même 🤭' : `${name(target)}, en tête, recule de 4 cases.`,
        { badge }), () => landAgain(room, target, ms, from));
    }

    case 'abduction': {
      const sorted = [...room.players].sort((a, b) => b.position - a.position);
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      if (first.position === last.position) {
        return setPending(room, info(tile, p, 'Abduction ratée', 'Les aliens n’ont trouvé personne d’intéressant 👽'));
      }
      const from = p.position;
      const ms = swapPlaces(room, first, last);
      addLog(room, `🛸 Abduction : ${name(first)} et ${name(last)} échangent leurs places`);
      return setPending(room, info(tile, p, 'Abduction !',
        `Les aliens échangent ${name(first)} (1ᵉʳ) et ${name(last)} (dernier).`),
        () => landAgain(room, p, ms, from));
    }

    case 'escargot': {
      const { target, badge } = redirect(room, p);
      target.slowNext = true;
      return setPending(room, info(tile, target, 'Escargot', `Le prochain dé de ${name(target)} sera divisé par 2 🐌`, { badge }));
    }

    case 'turbo':
      p.turboNext = true;
      return setPending(room, info(tile, p, 'Turbo !', 'Ton prochain dé compte double ⚡'));

    case 'joker':
      addJoker(p);
      addLog(room, `🃏 ${name(p)} gagne un joker`);
      return setPending(room, info(tile, p, 'Joker bonus', `+1 joker « Je passe » (tu en as ${p.jokers}).`));

    case 'photo': {
      const moment = tile.index < room.board.length / 2 ? 'debut' : 'fin';
      addLog(room, `📸 ${name(p)} tombe sur la case photo`);
      return setPending(room, {
        ...info(tile, p, 'Photo souvenir !', moment === 'debut'
          ? 'Prends une photo de la soirée qui commence : la team, la table, le bordel… Elle part direct dans l’album.'
          : 'La fin approche : immortalise l’état de la troupe ! La photo part direct dans l’album.'),
        kind: 'photo',
        resolve: { type: 'photo', moment },
      });
    }

    case 'finish':
      return; // géré par landOn
  }
}

function toleranceBadge(p: Player, base: number, n: number): string | undefined {
  if (n === base) return undefined;
  return p.profile.tolerance === 'chill' ? '🌱 Adouci (profil Chill)' : '🔥 Renforcé (profil Vétéran)';
}
