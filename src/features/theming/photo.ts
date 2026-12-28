import { contrast, furniture } from './apply';

const hex = (rgb: number[]) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;

/** Móvel e destaque tirados dos pixels de uma foto: a cor que mais aparece e a mais viva que se lê sobre ela. */
export function pickColors(pixels: Uint8ClampedArray): { base: string; accent: string } {
  const buckets = new Map<number, { n: number; sum: number[] }>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3]! < 128) continue;
    const rgb = [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!];
    const key = (rgb[0]! >> 5) * 64 + (rgb[1]! >> 5) * 8 + (rgb[2]! >> 5);
    const bucket = buckets.get(key) ?? { n: 0, sum: [0, 0, 0] };
    bucket.n++;
    rgb.forEach((c, k) => (bucket.sum[k]! += c));
    buckets.set(key, bucket);
  }
  const colors = [...buckets.values()].map(({ n, sum }) => {
    const rgb = sum.map((c) => c / n);
    return { n, color: hex(rgb), vivid: (Math.max(...rgb) - Math.min(...rgb)) / 255 };
  });
  if (!colors.length) return { base: '#2b3637', accent: '#d0a85c' };
  // Um céu cinza enorme não deve vencer sozinho: cor viva pesa um pouco mais.
  const base = colors.reduce((a, b) => (b.n * (0.35 + b.vivid) > a.n * (0.35 + a.vivid) ? b : a)).color;
  const { mode, vars } = furniture(base);
  const seen = colors.filter((c) => contrast(c.color, vars['--s2']!) >= 3);
  const accent = seen.length ? seen.reduce((a, b) => (b.vivid * Math.sqrt(b.n) > a.vivid * Math.sqrt(a.n) ? b : a)).color : mode === 'dark' ? '#d0a85c' : '#7a5a12';
  return { base, accent };
}

export async function photoColors(photo: Blob): Promise<{ base: string; accent: string }> {
  const bitmap = await createImageBitmap(photo);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(bitmap, 0, 0, 64, 64);
  bitmap.close();
  return pickColors(context.getImageData(0, 0, 64, 64).data);
}
