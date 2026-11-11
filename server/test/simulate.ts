/**
 * Test d'intégration : lance un vrai serveur Socket.io et des bots qui jouent.
 *   npm test            (depuis /server ou la racine)
 *
 * Vérifie : lobby, reconnexion, kick, anti double-lancer, secrets filtrés,
 * chaque case, chaque mini-jeu, départ en plein tour, transfert d'hôte,
 * partie complète jusqu'à la victoire, revanche.
 */
process.env.TIME_SCALE = '0.01';
process.env.ALBUM_DIR = (await import('node:os')).tmpdir() + '/hfh-test-albums';
let photosTaken = 0;

import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { io as ioc, type Socket } from 'socket.io-client';
import type { ClientToServer, MinigameAction, MinigameType, Profile, RoomView, ServerToClient, SessionInfo, TileType } from '../src/shared/types.js';

const { registerSocket } = await import('../src/socket.js');
const { store } = await import('../src/store.js');
const { startMinigame } = await import('../src/game/minigames.js');
const { applyTile } = await import('../src/game/effects.js');
const { hooks } = await import('../src/game/hooks.js');
const { TILE_INFO } = await import('../src/shared/tiles.js');

const http = createServer();
const io = new Server(http);
registerSocket(io as never);
await new Promise<void>((r) => http.listen(0, r));
const URL = `http://localhost:${(http.address() as AddressInfo).port}`;

type C = Socket<ServerToClient, ClientToServer>;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const errors: string[] = [];

const profile = (name: string, tolerance: Profile['tolerance'] = 'normal'): Profile => ({
  name, shape: 'champi', color: '#a855f7', accessory: 'bob', catchphrase: `C’est ${name} !`, sound: 'bulles', tolerance,
});

class Bot {
  s: C;
  view: RoomView | null = null;
  session!: SessionInfo;
  done = new Set<string>();
  auto = true;
  constructor(public name: string, public tol: Profile['tolerance'] = 'normal') {
    this.s = ioc(URL, { transports: ['websocket'], forceNew: true });
    this.s.on('state', (v) => {
      this.view = v;
      if (this.auto) this.act(v);
    });
    this.s.on('toast', (t) => {
      if (t.emoji === '⚠️') errors.push(`${this.name}: ${t.text}`);
    });
  }
  emit<E extends keyof ClientToServer>(e: E, ...args: Parameters<ClientToServer[E]>) {
    (this.s.emit as (...a: unknown[]) => void)(e, ...args);
  }
  ack<T>(e: keyof ClientToServer, payload?: unknown): Promise<{ ok: boolean; error?: string; data?: T }> {
    return new Promise((r) => (payload === undefined ? (this.s.emit as any)(e, r) : (this.s.emit as any)(e, payload, r)));
  }
  once(key: string) {
    if (this.done.has(key)) return false;
    this.done.add(key);
    return true;
  }
  get me() {
    return this.view?.me;
  }
  /** IA minimale : joue tout ce qui lui est demandé. */
  act(v: RoomView) {
    if (v.phase !== 'playing') return;
    const me = v.me!;
    if (allowRoll && v.currentPlayerId === me && v.turnStep === 'roll' && !v.minigame && this.once(`roll:${v.turnNonce}`)) {
      const p = v.players.find((x) => x.id === me)!;
      if (p.jailed && Math.random() < 0.5) this.emit('game:jailChallenge', { nonce: v.turnNonce });
      else this.emit('game:roll', { nonce: v.turnNonce }, () => {});
    }
    const pd = v.pending;
    if (pd && pd.targetId === me && this.once(`pd:${pd.id}`)) {
      setTimeout(() => {
        if (pd.kind === 'choosePlayer') this.emit('pending:choose', { id: pd.id, playerId: pd.choices![0] });
        else if (pd.kind === 'draw' && pd.resolve.type === 'draw') {
          // un mauvais tas d'abord (doit être refusé), puis le bon
          this.emit('pending:draw', { id: pd.id, deck: pd.resolve.deck === 'sativa' ? 'indica' : 'sativa' });
          this.emit('pending:draw', { id: pd.id, deck: pd.resolve.deck });
        } else if (pd.kind === 'photo') {
          const jpeg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0xff, 0xd9]).toString('base64');
          this.emit('pending:photo', { id: pd.id, image: 'data:image/png;base64,AAAA' }, (a) => assert.equal(a.ok, false));
          this.emit('pending:photo', { id: pd.id, image: jpeg }, (a) => { assert.ok(a.ok, a.error); photosTaken++; });
        } else if (pd.kind === 'chooseLane') this.emit('pending:lane', { id: pd.id, lane: Math.random() < 0.5 ? 'crazy' : 'chill' });
        else if (pd.kind === 'timer' && !pd.endsAt) {
          this.emit('pending:start', { id: pd.id });
          setTimeout(() => this.emit('pending:done', { id: pd.id }), 20);
        }
        else if (pd.skippable && Math.random() < 0.2 && v.players.find((x) => x.id === me)!.jokers > 0) this.emit('pending:joker', { id: pd.id });
        else this.emit('pending:done', { id: pd.id });
      }, 5);
    }
    const mg = v.minigame;
    if (!mg) return;
    const send = (action: MinigameAction) => this.emit('mg:action', { id: mg.id, action });
    if (mg.phase === 'vote') {
      if (mg.expected.includes(me) && !mg.submitted.includes(me) && this.once(`vote:${mg.id}`)) {
        if (mg.type !== 'portrait') send({ kind: 'vote', value: Math.random() < 0.7 });
        if (mg.type === 'portrait') {
          const gallery = mg.data.gallery as { authorId: string }[];
          const choice = gallery.find((g) => g.authorId !== me) ?? gallery[0];
          send({ kind: 'votePlayer', playerId: choice.authorId });
        }
      }
      return;
    }
    if (mg.phase === 'intro') {
      if ((mg.activeId ?? v.currentPlayerId) === me && this.once(`start:${mg.id}`)) send({ kind: 'start' });
      return;
    }
    if (mg.phase !== 'play') return;
    const isActive = mg.activeId === me;
    const key = `${mg.id}:${mg.type}`;
    switch (mg.type) {
      case 'mime': case 'motinterdit': case 'defi': case 'accent': case 'imitation': case 'pitch': case 'histoire': case 'choree':
        if (isActive && this.once(key)) send({ kind: 'done' });
        break;
      case 'nioui': case 'serieux':
        if (!isActive && this.once(key)) send({ kind: 'buzz' });
        break;
      case 'pendu': {
        const guessed = mg.data.guessed as string[];
        const next = 'EASIRNTULOMDPCGBHVFQJXYZKW'.split('').find((l) => !guessed.includes(l));
        if (next && this.once(`${key}:${next}`)) send({ kind: 'letter', letter: next });
        break;
      }
      case 'dessin':
        if (isActive && mg.secret) {
          if (this.once(key)) {
            this.emit('draw:stroke', { mgId: mg.id, stroke: { id: 's1', color: '#fff', size: 4, points: [[0.1, 0.1], [0.5, 0.5]] }, partial: true });
            secretWord = mg.secret.word as string;
          }
        } else if (!isActive && secretWord && this.once(key)) send({ kind: 'guess', text: secretWord });
        break;
      case 'portrait':
        if (mg.expected.includes(me) && this.once(key)) send({ kind: 'drawing', dataUrl: 'data:image/png;base64,iVBORw0KGgo=' });
        break;
      case 'reflexe':
        if (mg.data.goAt && this.once(key)) send({ kind: 'tap', reactionMs: 200 + Math.random() * 300, early: false });
        break;
      case 'quipourrait':
        if (mg.expected.includes(me) && this.once(key)) send({ kind: 'votePlayer', playerId: v.players[0].id });
        break;
      case 'calcul':
        if (mg.expected.includes(me) && this.once(key)) send({ kind: 'answer', value: ['1', '2', '3', '4', '5'] });
        break;
      case 'estimation':
        if (mg.expected.includes(me) && this.once(key)) send({ kind: 'answer', value: Math.round(Math.random() * 100) });
        break;
      case 'memoire':
        if (!mg.data.showing && mg.expected.includes(me) && this.once(key)) send({ kind: 'answer', value: (mg.data.options as string[]).slice(0, 6) });
        break;
      case 'espritcommun':
        if (mg.expected.includes(me) && this.once(key)) send({ kind: 'answer', value: 'Pomme' });
        break;
      case 'emojimime':
        if (mg.data.stage === 'mime') {
          if (isActive && mg.secret && this.once(`${key}:${mg.data.step}`)) {
            emojiSeq = mg.secret.seq as string[];
            send({ kind: 'done' });
          }
        } else if (mg.expected.includes(me) && this.once(key)) {
          send({ kind: 'answer', value: emojiSeq ?? (mg.data.options as string[]).slice(0, 5) });
        }
        break;
    }
  }
}
let secretWord: string | null = null;
let emojiSeq: string[] | null = null;
/** Quand false, les bots ne lancent pas le dé (le test pilote les cases). */
let allowRoll = true;

const until = async (cond: () => boolean, ms = 8000, label = 'condition') => {
  const t = Date.now();
  while (!cond()) {
    if (Date.now() - t > ms) throw new Error(`Timeout: ${label}`);
    await sleep(10);
  }
};

const ok = (label: string) => console.log(`  ✅ ${label}`);

// ───────────────────────── 1. Lobby ─────────────────────────
console.log('🧪 Lobby');
const host = new Bot('Hôte');
host.auto = false;
const r1 = await host.ack<SessionInfo>('room:create', { profile: profile('Hôte'), avatar: null });
assert.ok(r1.ok && r1.data);
host.session = r1.data!;
assert.match(host.session.code, /^[A-Z]{5}$/);
ok(`room créée ${host.session.code}`);

const bob = new Bot('Bob', 'chill');
const carla = new Bot('Carla', 'veteran');
const dan = new Bot('Dan');
for (const b of [bob, carla, dan]) {
  b.auto = false;
  const r = await b.ack<SessionInfo>('room:join', { code: host.session.code.toLowerCase(), profile: profile(b.name, b.tol), avatar: null });
  assert.ok(r.ok, r.error);
  b.session = r.data!;
}
await until(() => host.view?.players.length === 4, 2000, '4 joueurs');
ok('3 joueurs ont rejoint (code insensible à la casse)');

const bad = await bob.ack('room:join', { code: 'ZZZZZ', profile: profile('X'), avatar: null });
assert.equal(bad.ok, false);
const badName = await new Bot('x').ack('room:join', { code: host.session.code, profile: profile('   '), avatar: null });
assert.equal(badName.ok, false);
ok('code inconnu et pseudo vide refusés');

// Reconnexion : Dan perd sa connexion et revient avec son token
dan.s.disconnect();
await until(() => host.view!.players.find((p) => p.id === dan.session.playerId)!.connected === false, 2000, 'dan déco');
const dan2 = new Bot('Dan');
dan2.auto = false;
const rr = await dan2.ack<SessionInfo>('room:resume', { code: host.session.code, token: dan.session.token });
assert.ok(rr.ok);
assert.equal(rr.data!.playerId, dan.session.playerId);
await until(() => host.view!.players.find((p) => p.id === dan.session.playerId)!.connected, 2000, 'dan reco');
ok('reconnexion par token');

// Kick
host.emit('host:kick', { playerId: dan.session.playerId });
let kicked = false;
dan2.s.on('kicked', () => (kicked = true));
await until(() => kicked && host.view!.players.length === 3, 2000, 'kick');
ok('kick par l’hôte');

// Non-hôte ne peut pas lancer
const notHost = await bob.ack('host:start');
assert.equal(notHost.ok, false);
host.emit('host:settings', { prize: 'Les autres paient le kebab', soberMode: false });
await until(() => host.view!.settings.prize === 'Les autres paient le kebab', 2000, 'prize');
ok('réglages hôte + start refusé aux non-hôtes');

// ───────────────────────── 2. Anti double-lancer + secrets ─────────────────────────
console.log('🧪 Tour de jeu');
const st = await host.ack('host:start');
assert.ok(st.ok, st.error);
await until(() => host.view?.phase === 'playing', 2000, 'playing');
const bots = [host, bob, carla];
const byId = (id: string) => bots.find((b) => b.session.playerId === id)!;
const cur = byId(host.view!.currentPlayerId!);
const nonce = host.view!.turnNonce;
const [a, b] = await Promise.all([cur.ack('game:roll', { nonce }), cur.ack('game:roll', { nonce })]);
assert.equal([a.ok, b.ok].filter(Boolean).length, 1, 'un seul lancer accepté');
ok('dé tiré deux fois → un seul accepté');
const notMe = bots.find((x) => x !== cur)!;
const nm = await notMe.ack('game:roll', { nonce: notMe.view!.turnNonce });
assert.equal(nm.ok, false);
ok('lancer hors tour refusé');

// ───────────────────────── 3. Toutes les cases ─────────────────────────
console.log('🧪 Cases');
const room = store.get(host.session.code)!;
await sleep(100);
const silentBroadcast = hooks.broadcast;
allowRoll = false;
for (const bt of bots) bt.auto = true;
const tileTypes = Object.keys(TILE_INFO).filter((t) => t !== 'start' && t !== 'finish') as TileType[];
for (const sober of [false, true]) {
  room.settings.soberMode = sober;
  for (const type of tileTypes) {
    // Remet la room dans un état propre, place le joueur courant, applique la case.
    await until(() => room.turnStep === 'roll' && !room.pending && !room.minigame, 15000, `idle avant ${type}`);
    const p = room.players.find((x) => x.id === room.currentPlayerId)!;
    for (const bt of bots) bt.auto = false;
    p.position = 30;
    p.jailed = false;
    const tile = { index: 30, type, to: type === 'raccourci' ? 36 : type === 'toboggan' ? 22 : undefined };
    room.turnNonce++;
    room.turnStep = 'effect';
    applyTile(room, p, tile);
    silentBroadcast(room);
    for (const bt of bots) bt.auto = true;
    for (const bt of bots) if (bt.view) bt.act(bt.view);
    await until(() => room.currentPlayerId !== p.id || room.phase !== 'playing' || (room.turnStep === 'roll' && !room.pending && !room.minigame), 15000, `résolution ${type}${sober ? ' (sobre)' : ''}`);
    if (room.phase !== 'playing') break;
  }
  ok(`${tileTypes.length} types de cases résolus${sober ? ' en mode sans conso' : ''}`);
}
room.settings.soberMode = false;

// ───────────────────────── 4. Tous les mini-jeux ─────────────────────────
console.log('🧪 Mini-jeux');
const types: MinigameType[] = ['mime', 'pendu', 'dessin', 'portrait', 'motinterdit', 'reflexe', 'quipourrait', 'emojimime', 'defi', 'nioui', 'calcul', 'estimation', 'memoire', 'espritcommun', 'accent', 'imitation', 'pitch', 'histoire', 'choree', 'serieux'];
for (const collectif of [false, true]) {
  for (const type of types) {
    if (collectif && ['mime', 'pendu', 'dessin', 'motinterdit', 'emojimime', 'defi', 'nioui', 'accent', 'imitation', 'pitch', 'histoire', 'choree', 'serieux'].includes(type)) continue;
    await until(() => room.turnStep === 'roll' && !room.pending && !room.minigame, 15000, `idle avant ${type}`);
    if (room.phase !== 'playing') break;
    secretWord = null;
    const pid = room.currentPlayerId!;
    room.turnNonce++;
    startMinigame(room, type, collectif ? null : pid, collectif ? 'collectif' : 'indica');
    silentBroadcast(room);
    // Secret visible uniquement par l'acteur
    if (!collectif && ['mime', 'dessin', 'motinterdit', 'emojimime'].includes(type)) {
      await until(() => bots.every((x) => x.view?.minigame?.id === room.minigame?.id), 2000, 'vue mg');
      for (const bt of bots) {
        const sees = !!bt.view!.minigame!.secret;
        assert.equal(sees, bt.session.playerId === pid, `secret ${type} visible par ${bt.name} ?`);
      }
    }
    await until(() => !!room.minigame?.result || room.minigame === null, 15000, `résultat ${type}`);
    const res = room.minigame?.result;
    await until(() => room.minigame === null, 15000, `fin ${type}`);
    console.log(`     ${collectif ? '👥' : '👤'} ${type.padEnd(13)} → ${res?.text ?? '(annulé)'}`);
  }
}
ok('tous les mini-jeux (solo + collectifs) terminent');

// ───────────────────────── 5. Départ en plein tour + transfert d'hôte ─────────────────────────
console.log('🧪 Cas limites');
await until(() => room.turnStep === 'roll' && !room.pending && !room.minigame, 15000, 'idle');
for (const bt of bots) bt.auto = false;
const curId = room.currentPlayerId!;
const leaver = byId(curId);
const remaining = bots.filter((x) => x !== leaver);
leaver.emit('room:leave');
await until(() => room.players.length === 2 && room.currentPlayerId !== curId, 3000, 'départ en plein tour');
assert.ok(room.players.some((p) => p.id === room.hostId), 'hôte toujours valide');
ok(`${leaver.name} quitte pendant son tour → tour suivant, hôte = ${room.players.find((p) => p.id === room.hostId)!.profile.name}`);

// ───────────────────────── 6. Partie complète ─────────────────────────
console.log('🧪 Partie complète');
allowRoll = true;
for (const bt of remaining) {
  bt.auto = true;
  bt.act(bt.view!);
}
await until(() => room.phase === 'ended', 120000, 'fin de partie');
const winner = room.players.find((p) => p.id === room.winnerId)!;
assert.equal(winner.position, 59);
ok(`victoire de ${winner.profile.name} sur la case 59 — ${room.awards.length} awards`);

const newHost = remaining.find((x) => x.session.playerId === room.hostId)!;
const shapeBefore = room.layout.shape;
const sativaLeftBefore = room.bags.sativa?.length;
newHost.emit('host:settings', { intensity: 'expertpp' });
await until(() => room.settings.intensity === 'expertpp', 2000, 'intensité');
newHost.emit('host:rematch');
await until(() => room.phase === 'playing' && room.players.every((p) => p.position >= 0 && p.stats.turns <= 1), 3000, 'revanche');
ok('revanche relancée avec les mêmes joueurs');
assert.notEqual(room.layout.shape, shapeBefore, 'nouvelle forme à la revanche');
assert.equal(room.bags.sativa?.length, sativaLeftBefore, 'les cartes déjà faites restent sur le côté');
const countType = (t: string) => room.board.filter((x) => x.type === t).length + room.alt.filter((x) => x.type === t).length;
assert.equal(countType('munchies'), 1, 'une seule case munchies');
assert.equal(countType('karaoke' as never), 0);
const mainTypes = room.board.filter((x, i) => i < room.layout.fork || i >= room.layout.merge).map((x) => x.type);
const fumette = mainTypes.filter((t) => t === 'sativa' || t === 'taffe1' || t === 'taffe2' || t === 'donne').length;
ok(`revanche : forme ${shapeBefore} → ${room.layout.shape}, pioche Sativa conservée (${sativaLeftBefore} restantes), 1 munchies, Expert ++ = ${fumette}/${mainTypes.length} cases fumette hors embranchement`);
assert.ok(fumette >= 30, 'expert ++ : presque que du sativa/taffes');

const { getAlbum } = await import('../src/albums.js');
assert.equal(room.board[2].type, 'photo');
assert.equal(room.board[58].type, 'photo');
const album = getAlbum(room.albumId!)!;
assert.ok(album, 'album sur disque');
assert.equal(album.photos.length, photosTaken, 'photos enregistrées');
assert.equal(album.games, room.gameNumber, 'parties comptées dans l’album');
ok(`album « ${album.name} » : ${album.photos.length} photo(s), ${album.games} partie(s), conservé après la revanche`);

console.log(errors.length ? `\n⚠️  Toasts d’erreur reçus :\n${[...new Set(errors)].join('\n')}` : '\n✨ Aucune erreur remontée aux joueurs');
console.log('\n🎉 Tous les tests passent');
process.exit(0);
