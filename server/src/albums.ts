/**
 * Albums photo des soirées, conservés sur disque (survivent aux redémarrages).
 * storage/albums/<id>/album.json + <photoId>.jpg
 * L'id d'album est long et aléatoire : seul quelqu'un qui a le lien (les joueurs) peut le voir.
 */
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Album, AlbumPhoto } from './shared/types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Dossier racine du projet, que le code tourne depuis src/ (tsx) ou dist/src/ (build)
const ROOT = [path.resolve(__dirname, '../..'), path.resolve(__dirname, '../../..')]
  .find((p) => existsSync(path.join(p, 'package.json')) && existsSync(path.join(p, 'server'))) ?? process.cwd();
export const ALBUM_DIR = process.env.ALBUM_DIR ?? path.join(ROOT, 'storage', 'albums');
mkdirSync(ALBUM_DIR, { recursive: true });

const ID_RE = /^[A-Za-z0-9_-]{10,40}$/;
const cache = new Map<string, Album>();

const dir = (id: string) => path.join(ALBUM_DIR, id);
const newId = (bytes: number) => randomBytes(bytes).toString('base64url');

function save(a: Album) {
  cache.set(a.id, a);
  const file = path.join(dir(a.id), 'album.json');
  writeFileSync(file + '.tmp', JSON.stringify(a, null, 2));
  renameSync(file + '.tmp', file);
}

export function getAlbum(id: string): Album | null {
  if (!ID_RE.test(id)) return null;
  const hit = cache.get(id);
  if (hit) return hit;
  try {
    const a = JSON.parse(readFileSync(path.join(dir(id), 'album.json'), 'utf8')) as Album;
    cache.set(id, a);
    return a;
  } catch {
    return null;
  }
}

export function createAlbum(): Album {
  const now = Date.now();
  const date = new Date(now).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
  const a: Album = { id: newId(12), name: `Soirée du ${date}`, place: null, createdAt: now, updatedAt: now, games: 0, people: [], photos: [] };
  mkdirSync(dir(a.id), { recursive: true });
  save(a);
  return a;
}

export function touchAlbum(id: string, patch: { people?: string[]; newGame?: boolean }) {
  const a = getAlbum(id);
  if (!a) return;
  if (patch.people) a.people = [...new Set([...a.people, ...patch.people])].slice(0, 60);
  if (patch.newGame) a.games++;
  a.updatedAt = Date.now();
  save(a);
}

export function renameAlbum(id: string, patch: { name?: unknown; place?: unknown }): Album | null {
  const a = getAlbum(id);
  if (!a) return null;
  const clean = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  if (patch.name !== undefined) a.name = clean(patch.name, 60) || a.name;
  if (patch.place !== undefined) a.place = clean(patch.place, 80) || null;
  a.updatedAt = Date.now();
  save(a);
  return a;
}

const JPEG_RE = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/;
export const MAX_PHOTO_BYTES = 4_000_000;

export function addPhoto(id: string, input: {
  dataUrl: string; by: string; byId: string; tile: 'debut' | 'fin'; game: number; lat?: number; lng?: number;
}): AlbumPhoto {
  const a = getAlbum(id);
  if (!a) throw new Error('Album introuvable');
  const m = input.dataUrl.match(JPEG_RE);
  if (!m || input.dataUrl.length > MAX_PHOTO_BYTES) throw new Error('Photo invalide');
  const buf = Buffer.from(m[1], 'base64');
  if (buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('Photo invalide');
  const photo: AlbumPhoto = {
    id: newId(8), takenAt: Date.now(), by: input.by.slice(0, 16), byId: input.byId, tile: input.tile, game: input.game,
    lat: Number.isFinite(input.lat) ? Math.round(input.lat! * 1e4) / 1e4 : undefined,
    lng: Number.isFinite(input.lng) ? Math.round(input.lng! * 1e4) / 1e4 : undefined,
  };
  writeFileSync(path.join(dir(id), `${photo.id}.jpg`), buf);
  a.photos.push(photo);
  a.updatedAt = Date.now();
  save(a);
  if (photo.lat !== undefined && photo.lng !== undefined) void geocode(a.id, photo.id, photo.lat, photo.lng!);
  return photo;
}

export function deletePhoto(id: string, photoId: string): boolean {
  const a = getAlbum(id);
  if (!a || !ID_RE.test(photoId + 'xx')) return false;
  const i = a.photos.findIndex((p) => p.id === photoId);
  if (i < 0) return false;
  a.photos.splice(i, 1);
  rmSync(path.join(dir(id), `${photoId}.jpg`), { force: true });
  save(a);
  return true;
}

export function photoFile(id: string, photoId: string): string | null {
  const a = getAlbum(id);
  if (!a || !a.photos.some((p) => p.id === photoId)) return null;
  const f = path.join(dir(id), `${photoId}.jpg`);
  return existsSync(f) ? f : null;
}

/** Nom du lieu (quartier, ville) à partir des coordonnées — OpenStreetMap, best effort. */
const geoCache = new Map<string, string | null>();
async function geocode(albumId: string, photoId: string, lat: number, lng: number) {
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  let place = geoCache.get(key);
  if (place === undefined) {
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=fr&lat=${lat}&lon=${lng}`, {
        headers: { 'User-Agent': 'HighEtFinesHerbes/1.0 (jeu de soiree)' },
        signal: AbortSignal.timeout(6000),
      });
      const j = (await r.json()) as { address?: Record<string, string> };
      const ad = j.address ?? {};
      const local = ad.suburb ?? ad.neighbourhood ?? ad.village ?? ad.quarter;
      const city = ad.city ?? ad.town ?? ad.municipality ?? ad.county;
      place = [local, city].filter(Boolean).join(', ') || null;
    } catch {
      place = null;
    }
    geoCache.set(key, place);
  }
  if (!place) return;
  const a = getAlbum(albumId);
  const ph = a?.photos.find((p) => p.id === photoId);
  if (!a || !ph) return;
  ph.place = place;
  if (!a.place) a.place = place;
  save(a);
}
