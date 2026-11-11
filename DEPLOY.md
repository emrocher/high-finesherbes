# Déploiement

L'app est **un seul service Node** : le serveur Express sert le client buildé + Socket.io.
L'état des parties est en mémoire → **une seule instance** (pas d'autoscaling horizontal tant que Redis n'est pas branché).

## Railway (le plus simple)
1. Pousse le repo sur GitHub.
2. railway.app → *New Project* → *Deploy from GitHub repo*.
3. Railway détecte le `Dockerfile` automatiquement. Rien à configurer : la variable `PORT` est injectée.
4. *Settings → Networking → Generate Domain*. C'est en HTTPS → la caméra et l'accéléromètre fonctionnent sur mobile.

## Render
1. render.com → *New → Web Service* → connecte le repo.
2. *Runtime* : **Docker**. Plan : n'importe lequel (le free tier s'endort après 15 min d'inactivité → les parties en cours sont perdues).
3. Health check path : `/api/health`.

## Docker en local
```bash
docker build -t high-et-fines-herbes .
docker run -p 3001:3001 high-et-fines-herbes
# → http://localhost:3001
```

## Passer à Redis plus tard
- `server/src/store.ts` : implémente `RoomStore` avec Redis (`JSON.stringify(room)` — le modèle est 100 % sérialisable).
- Les timers (`server/src/game/hooks.ts`) restent locaux : avec plusieurs instances, ajoute l'adapter `@socket.io/redis-adapter` et des sticky sessions, et rattache chaque room à une instance.
