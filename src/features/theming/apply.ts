import { TAB_COLORS, type Group, type Handle, type Theme } from '../../lib/model';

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

const mix = (a: string, b: string, amount: number): string =>
  '#' + [1, 3, 5].map((i) => {
    const [x, y] = [parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16)];
    return Math.round(x + (y - x) * amount).toString(16).padStart(2, '0');
  }).join('');

/** Leva `from` na direção de `to` só o quanto precisa. */
function until(from: string, to: string, ok: (color: string) => boolean): string {
  for (let step = 0; step < 50; step++) {
    const color = mix(from, to, step / 50);
    if (ok(color)) return color;
  }
  return to;
}

/**
 * Todos os tons do móvel a partir de uma cor. Uma cor média demais para ler por cima
 * escurece ou clareia até o texto passar de 4.5:1 em qualquer superfície.
 */
export function furniture(base: string): { mode: 'dark' | 'light'; vars: Record<string, string> } {
  const dark = luminance(base) < 0.3;
  const [near, far] = dark ? ['#000000', '#ffffff'] : ['#ffffff', '#000000'];
  const [low, high] = dark ? [0.008, 0.07] : [0.6, 0.85];
  const s2 = until(until(base, '#000000', (c) => luminance(c) <= high), '#ffffff', (c) => luminance(c) >= low);
  const walls = [mix(s2, near, dark ? 0.48 : 0.4), mix(s2, near, dark ? 0.21 : 0.7), s2, mix(s2, far, 0.065)];
  const readable = (from: string, ratio: number, on = walls) => until(from, far, (c) => on.every((wall) => contrast(c, wall) >= ratio));
  const text = mix(far, s2, 0.04);
  const paper = mix('#ffffff', s2, dark ? 0.1 : 0.15);
  const ink = dark ? walls[0]! : text;
  return {
    mode: dark ? 'dark' : 'light',
    vars: {
      ...Object.fromEntries(walls.map((color, i) => [`--s${i}`, color])),
      '--text': text,
      '--muted': readable(mix(far, s2, 0.22), 6),
      '--line': mix(s2, far, 0.12),
      '--line-field': readable(mix(s2, far, 0.35), 3),
      '--ok': readable(dark ? '#8dc3a0' : '#2b6645', 4.5),
      '--warn': readable(dark ? '#e8a15a' : '#8a4b0b', 4.5),
      '--paper': paper,
      '--ink': ink,
      '--ink-muted': mix(ink, paper, 0.25),
      '--paper-line': mix(paper, ink, 0.22),
    },
  };
}
const OWN_VARS = [...Object.keys(furniture('#000000').vars), '--label', '--label-ink', '--label-dim', '--metal', '--on-metal'];

const paper = (label?: string) => {
  if (!label) return {};
  const ink = onAccent(label);
  const dim = mix(ink, label, 0.25);
  return { '--label': label, '--label-ink': ink, '--label-dim': contrast(dim, label) >= 5 ? dim : ink };
};

/** Pinta só uma gaveta: os mesmos tons e peças, valendo da frente dela para dentro. */
export function drawerPaint(g: Pick<Group, 'color' | 'label' | 'material' | 'handle' | 'metal' | 'lettering'>, handle: Handle = 'shell') {
  const own = g.color ? furniture(g.color) : null;
  return {
    data: {
      'data-theme': own?.mode, 'data-material': g.material, 'data-metal': g.metal, 'data-lettering': g.lettering,
      // O desenho do puxador já traz o metal: trocar só o metal pede o puxador de novo aqui.
      'data-handle': g.handle ?? (g.metal && handle),
    },
    style: { ...own?.vars, ...(own && { '--front': own.vars['--s2'] }), ...paper(g.label) } as Record<string, string>,
  };
}

/** Cor da guia: uma das prontas ou uma livre, com a letra que se lê sobre ela. */
export const tabPaint = (color: string) =>
  (TAB_COLORS as readonly string[]).includes(color) ? { 'data-tab': color } : { style: { '--tab': color, '--on-tab': onAccent(color) } as Record<string, string> };

/** O que um tema põe na página: atributos e variáveis. Serve também para as amostras. */
export function paint(theme: Theme) {
  const own = theme.base ? furniture(theme.base) : null;
  const mode = own?.mode ?? PRESETS.find((p) => p.id === theme.preset)?.mode ?? 'dark';
  const metal = theme.metal ?? 'accent';
  const data = {
    preset: theme.preset, theme: mode as string, density: theme.density, surface: theme.surface,
    handle: theme.handle ?? 'shell', metal: metal[0] === '#' ? 'own' : metal, lettering: theme.lettering ?? 'condensed',
    material: theme.material ?? 'plain', shape: theme.shape ?? 'folder', scale: theme.scale ?? 'normal',
  };
  const rgb = [1, 3, 5].map((i) => parseInt(theme.accent.slice(i, i + 2), 16)).join(' ');
  const vars: Record<string, string> = { '--accent': theme.accent, '--accent-rgb': rgb, '--on-accent': onAccent(theme.accent), '--radius': `${theme.radius}px`, ...own?.vars };
  Object.assign(vars, paper(theme.label), metal[0] === '#' && { '--metal': metal, '--on-metal': onAccent(metal) });
  return { data, vars };
}

export function applyTheme(theme: Theme): void {
  const { data, vars } = paint(theme);
  const el = document.documentElement;
  Object.assign(el.dataset, data);
  for (const name of OWN_VARS) if (!(name in vars)) el.style.removeProperty(name);
  for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
  try {
    localStorage.setItem('hub-boot', JSON.stringify({ data, vars }));
  } catch {
    /* modo privado: só perde o anti-FOUC */
  }
}
