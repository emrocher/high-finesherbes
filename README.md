# High et fines herbes

Jeu de plateau multijoueur « entre potes » sur le thème de la fumette. **18+ uniquement.**
Chaque joueur joue sur son téléphone ; un écran « plateau » s'affiche sur un ordi ou une TV.

## Démarrer
```bash
npm install
npm run dev        # serveur :3001 + client Vite :5173 (ouvert sur le réseau local)
npm test           # simulation complète avec des bots (lobby → cases → mini-jeux → victoire)
npm run build && npm start   # prod sur :3001
```
Pour jouer avec des téléphones en local : ouvre `http://<IP-de-ton-ordi>:5173` sur l'ordi de l'hôte (le QR code utilise l'adresse de la page).
⚠️ La caméra et le « secouer pour lancer » exigent HTTPS sur mobile (OK une fois déployé, voir `DEPLOY.md`).

## Modifier le contenu → `server/data/`
| Fichier | Contenu |
|---|---|
| `board.ts` | Composition des cases selon l'intensité (Chill / Normal / Expert du bédo / Expert ++). Nouveau plateau à chaque partie : forme différente de la précédente (6 formes), cases, échelles et toboggans. Une seule case munchies |
| `sativa.ts` | 56 cartes Sativa centrées sur la fume (bang, turbo, taffes de 5 s, apnée…), intensité 1-3 adaptée au profil et à l'intensité du plateau ; `art` = illustration (client/src/components/cards/SativaArt.tsx) |
| `gages.ts` | Gages (mode sans conso), défis de prison, défis live, prompts DJ (rien à chanter ni à rapper) |
| `words.ts` | 220 mots en 9 catégories (Mime, Pendu, Dessin) |
| `minigames.ts` | Mot interdit, Qui pourrait…, émojis à mimer, estimations, accents, thèmes… |

Apparence/description des cases : `server/src/shared/tiles.ts`.

## Architecture
```
server/src/
  index.ts          Express + Socket.io, sert client/dist, API images (/api/avatar, /api/drawing)
  socket.ts         événements → moteur, diffusion d'une vue filtrée PAR socket
  store.ts          RoomStore (Map en mémoire, interface prête pour Redis)
  shared/           types + constantes partagés avec le client (alias @shared)
  game/engine.ts    lobby, tours, dé (anti double-lancer par nonce), déplacements, cartes, départs/reco/hôte
  game/effects.ts   effet de chaque case
  game/minigames.ts 20 mini-jeux (intro → jeu → vote → résultat)
  game/bags.ts      pioches sans remise (conservées pendant les revanches)
  game/view.ts      filtre les secrets (mot du mimeur…) selon le destinataire
client/src/
  pages/            Home, ProfileSetup, Lobby, GameView (mobile), BoardScreen (TV), EndScreen
  components/       Board (SVG serpentin), Pawn, Dice3D, DrawingCanvas, CameraCapture, minigames/…
  lib/              socket (reprise de session), store (zustand), sons WebAudio, certificat
```

## Règles en bref
- 2 à 10 joueurs, 60 cases, arrivée **exacte** (sinon rebond).
- 3 jokers « Je passe » par joueur (+1 par mini-jeu réussi, max 6).
- Indica réussi : +2 cases ; raté : −1. 4:20 = mini-jeu collectif.
- Profil Chill : cartes adoucies, 40 % des Sativa → mini-jeux. Vétéran : renforcé.
- Mode « sans conso » (hôte) : toutes les cases fumette deviennent des gages.
- Dès que le joueur dont c'est le tour est déplacé, en avant comme en arrière (raccourci, toboggan, trou noir, échange, tornade, aimant, abduction, +2/−1 d'un mini-jeu), il joue la case où il atterrit (3 enchaînements max). Les autres joueurs déplacés ne jouent pas leur case.
- Cartes au hasard à chaque nouvelle table. En revanche, les cartes et mini-jeux déjà faits restent sur le côté jusqu'à ce que tout le tas soit passé.
- Intensité du plateau choisie par l'hôte (lobby ou fin de partie). Expert ++ : presque que du Sativa et des taffes, sauf le chemin Chill de l'embranchement.
- Joueur déconnecté : 30 s pour revenir avant qu'on passe son tour ; l'hôte absent 20 s → transfert. Bouton « débloquer » pour l'hôte.
