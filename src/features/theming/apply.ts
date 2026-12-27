import type { Theme } from '../../lib/model';

export const PRESETS = [
  { id: 'gaveta', label: 'Gaveta', mode: 'dark' },
  { id: 'graphite', label: 'Dark Graphite', mode: 'dark' },
  { id: 'oled', label: 'OLED Pitch', mode: 'dark' },
  { id: 'nordic', label: 'Nordic Slate', mode: 'dark' },
  { id: 'paper', label: 'Paper Light', mode: 'light' },
  { id: 'editorial', label: 'Warm Editorial', mode: 'light' },
] as const;

export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
export const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x! + 0.05) / (y! + 0.05);
};

/** Preto ou branco, o que tiver mais contraste (sempre >= 4.5:1). */
export const onAccent = (accent: string): string => (contrast(accent, '#000000') >= contrast(accent, '#ffffff') ? '#000000' : '#ffffff');

export function applyTheme(theme: Theme): void {
  const mode = PRESETS.find((p) => p.id === theme.preset)?.mode ?? 'dark';
  const data = { preset: theme.preset, theme: mode, density: theme.density, surface: theme.surface };
  const rgb = [1, 3, 5].map((i) => parseInt(theme.accent.slice(i, i + 2), 16)).join(' ');
  const vars = { '--accent': theme.accent, '--accent-rgb': rgb, '--on-accent': onAccent(theme.accent), '--radius': `${theme.radius}px` };
  const el = document.documentElement;
  Object.assign(el.dataset, data);
  for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
  try {
    localStorage.setItem('hub-boot', JSON.stringify({ data, vars }));
  } catch {
    /* modo privado: só perde o anti-FOUC */
  }
}
