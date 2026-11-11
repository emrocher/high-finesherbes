/**
 * Point d'entrée : Express (API images + client buildé) + Socket.io.
 */
import express from 'express';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { registerSocket } from './socket.js';
import { store } from './store.js';
import { deletePhoto, getAlbum, photoFile, renameAlbum } from './albums.js';
import { clearAllTimers } from './game/hooks.js';
import type { ClientToServer, ServerToClient } from './shared/types.js';

const PORT = Number(process.env.PORT ?? 3001);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const server = createServer(app);
const io = new Server<ClientToServer, ServerToClient>(server, {
  maxHttpBufferSize: 5e6, // avatars, portraits, photos d'album (≤ ~4 Mo)
  cors: process.env.NODE_ENV === 'production' ? undefined : { origin: true },
  pingTimeout: 20_000,
});

registerSocket(io as never);

/** Sert une dataURL stockée en mémoire comme une vraie image. */
function sendDataUrl(res: express.Response, dataUrl: string | null | undefined) {
  const m = dataUrl?.match(/^data:(image\/[a-z]+);base64,(.+)$/);
  if (!m) return res.status(404).end();
  res.setHeader('Content-Type', m[1]);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(Buffer.from(m[2], 'base64'));
}

app.get('/api/health', (_req, res) => res.json({ ok: true, rooms: store.all().length }));

app.get('/api/avatar/:code/:pid', (req, res) => {
  const p = store.get(req.params.code)?.players.find((x) => x.id === req.params.pid);
  sendDataUrl(res, p?.avatar);
});

app.get('/api/drawing/:code/:mgId/:pid', (req, res) => {
  const mg = store.get(req.params.code)?.minigame;
  if (!mg || mg.id !== req.params.mgId) return res.status(404).end();
  sendDataUrl(res, mg.drawings[req.params.pid]);
});

// ───── Albums photo (accès par lien secret) ─────
app.get('/api/album/:id', (req, res) => {
  const a = getAlbum(req.params.id);
  if (!a) return res.status(404).json({ error: 'Album introuvable' });
  res.setHeader('Cache-Control', 'no-store');
  res.json(a);
});
app.patch('/api/album/:id', express.json({ limit: '4kb' }), (req, res) => {
  const a = renameAlbum(req.params.id, { name: req.body?.name, place: req.body?.place });
  if (!a) return res.status(404).json({ error: 'Album introuvable' });
  res.json(a);
});
app.delete('/api/album/:id/:photo', (req, res) => {
  res.json({ ok: deletePhoto(req.params.id, req.params.photo) });
});
app.get('/api/album/:id/:photo.jpg', (req, res) => {
  const f = photoFile(req.params.id, req.params.photo);
  if (!f) return res.status(404).end();
  res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
  res.sendFile(f);
});

// Client buildé (production). En dev, Vite tourne à part et proxifie /api et /socket.io.
const clientDist = [
  path.resolve(__dirname, '../../../client/dist'), // depuis server/dist/src
  path.resolve(__dirname, '../../client/dist'), // depuis server/src (tsx)
].find((p) => existsSync(p));
if (clientDist) {
  app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
  app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

// Ménage : rooms vides depuis 30 min, ou inactives depuis 6 h.
setInterval(() => {
  const now = Date.now();
  for (const room of store.all()) {
    const nobody = room.players.every((p) => !p.connected);
    if ((nobody && now - room.lastActivity > 30 * 60_000) || now - room.lastActivity > 6 * 3600_000) {
      clearAllTimers(room);
      store.delete(room.code);
    }
  }
}, 60_000).unref();

server.listen(PORT, () => {
  console.log(`High et fines herbes — serveur → http://localhost:${PORT}${clientDist ? '' : ' (API only, lance le client avec Vite)'}`);
});
