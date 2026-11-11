/** Génère le certificat de victoire (PNG 1080×1350) dans un canvas. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PublicPlayer } from '@shared/types';
import { Pawn } from '../components/Pawn';
import { avatarUrl, loadImage } from './image';

export async function makeCertificate(opts: { player: PublicPlayer; code: string; prize: string; stats: string[] }): Promise<string> {
  const { player, code, prize, stats } = opts;
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  await document.fonts?.ready;

  // Fond noir mat + double filet vert (charte club privé)
  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#3ccf86';
  ctx.lineWidth = 2;
  ctx.strokeRect(50, 50, W - 100, H - 100);
  ctx.strokeStyle = '#1f8f5a';
  ctx.lineWidth = 1;
  ctx.strokeRect(66, 66, W - 132, H - 132);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#8c8c8c';
  ctx.font = '500 24px Inter, sans-serif';
  ctx.letterSpacing = '8px';
  ctx.fillText('CLUB PRIVÉ · CERTIFICAT DE VICTOIRE', W / 2, 160);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = '#ececec';
  ctx.font = '600 78px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('High et fines herbes', W / 2, 260);
  ctx.fillStyle = '#3ccf86';
  ctx.fillRect(W / 2 - 50, 300, 100, 2);

  // Avatar (photo) ou pion
  const cx = W / 2;
  const cy = 540;
  const r = 190;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#111111';
  ctx.fill();
  ctx.clip();
  try {
    if (player.avatarV > 0) {
      const img = await loadImage(avatarUrl(code, player.id, player.avatarV));
      ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
    } else throw new Error('no avatar');
  } catch {
    const svg = renderToStaticMarkup(createElement(Pawn, { profile: player.profile, size: 320 }))
      .replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    ctx.drawImage(img, cx - 160, cy - 170, 320, 320);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = '#3ccf86';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '600 96px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(player.profile.name, W / 2, 850);

  ctx.fillStyle = '#8c8c8c';
  ctx.font = '400 32px Inter, sans-serif';
  ctx.fillText('remporte la partie et gagne :', W / 2, 920);

  // Prix (retour à la ligne)
  ctx.fillStyle = '#3ccf86';
  ctx.font = 'italic 600 54px "Cormorant Garamond", Georgia, serif';
  wrap(ctx, `« ${prize || 'La gloire éternelle'} »`, W / 2, 1000, W - 220, 62);

  ctx.fillStyle = 'rgba(255,255,255,.6)';
  ctx.font = '400 26px Inter, sans-serif';
  stats.slice(0, 3).forEach((s, i) => ctx.fillText(s, W / 2, 1145 + i * 42));

  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.font = '400 22px Inter, sans-serif';
  const date = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  ctx.fillText(`Délivré le ${date} · partie ${code}`, W / 2, H - 90);

  return c.toDataURL('image/png');
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      line = w;
      yy += lh;
    } else line = test;
  }
  ctx.fillText(line, x, yy);
}

export function download(dataUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
}
