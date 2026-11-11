/** Redimensionne une image/canvas en JPEG compact (avatars, portraits). */
export async function resizeToDataUrl(src: string | HTMLCanvasElement, size = 256, quality = 0.82): Promise<string> {
  const img: CanvasImageSource = typeof src === 'string' ? await loadImage(src) : src;
  const w = (img as HTMLImageElement).naturalWidth || (img as HTMLCanvasElement).width;
  const h = (img as HTMLImageElement).naturalHeight || (img as HTMLCanvasElement).height;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  // Recadrage carré centré.
  const s = Math.min(w, h);
  ctx.fillStyle = '#140b24';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, size, size);
  return c.toDataURL('image/jpeg', quality);
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export const avatarUrl = (code: string, pid: string, v: number) => `/api/avatar/${code}/${pid}?v=${v}`;
