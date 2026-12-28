import { GRADIENTS, PATTERNS, type ClockFace, type Handle, type IconShape, type Lettering, type Material, type Theme } from '../../lib/model';

/** Combinações que funcionam juntas: cor do móvel, destaque, metal e papel da etiqueta. */
export const RECIPES = [
  { name: 'Azul-marinho', base: '#1f3a5f', accent: '#e9b44c', metal: 'brass', label: '#fff6df' },
  { name: 'Vinho', base: '#5a1f2b', accent: '#e7a07a', metal: 'copper', label: '#fbe9dc' },
  { name: 'Verde-garrafa', base: '#234a3a', accent: '#a5cf86', metal: 'brass', label: '#f1efdc' },
  { name: 'Ameixa', base: '#3b2a55', accent: '#c9a7f0', metal: 'nickel', label: '#efe7fb' },
  { name: 'Nogueira', base: '#4a3222', accent: '#e0a15e', metal: 'brass', label: '#f7ead2' },
  { name: 'Grafite', base: '#22262b', accent: '#ff8a5c', metal: 'black', label: '#e9ecef' },
  { name: 'Petróleo', base: '#124b52', accent: '#f2c14e', metal: 'nickel', label: '#e6f3f2' },
  { name: 'Menta', base: '#cfe0d6', accent: '#2f6b55', metal: 'nickel', label: '#ffffff' },
  { name: 'Rosé', base: '#f0d9cf', accent: '#9c4a5b', metal: 'copper', label: '#fffaf5' },
  { name: 'Azul-claro', base: '#d7dfee', accent: '#2c4f8f', metal: 'nickel', label: '#ffffff' },
  { name: 'Manteiga', base: '#efe2bf', accent: '#7a5a12', metal: 'brass', label: '#fffdf4' },
] as const;

export const HANDLES: [Handle, string][] = [['shell', 'Concha'], ['knob', 'Botão'], ['bar', 'Barra'], ['ring', 'Alça'], ['cut', 'Recorte']];
export const MATERIALS: [Material, string][] = [['plain', 'Liso'], ['wood', 'Madeira'], ['steel', 'Aço'], ['linen', 'Linho'], ['slats', 'Ripado']];
export const SHAPES: [IconShape, string][] = [['folder', 'Pasta'], ['round', 'Redondo'], ['square', 'Quadrado']];
export const CLOCKS: [ClockFace, string][] = [['digital', 'Números'], ['hands', 'Ponteiros'], ['none', 'Sem relógio']];
export const METALS = [['accent', 'Destaque'], ['brass', 'Latão'], ['copper', 'Cobre'], ['nickel', 'Níquel'], ['black', 'Preto']] as const;
export const LETTERINGS: [Lettering, string][] = [['condensed', 'Condensada'], ['typewriter', 'Máquina'], ['hand', 'Manuscrita'], ['serif', 'Serifada']];
export const PAPERS = [['#ffffff', 'Branco'], ['#fff3d6', 'Creme'], ['#d8b98a', 'Kraft'], ['#f7c9cf', 'Rosa'], ['#c5dcf0', 'Azul'], ['#cfe3b4', 'Verde'], ['#1d1f21', 'Preto']] as const;

const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

/** Sorteia um visual diferente do atual. Densidade, relógio, estilo dos ícones e fundo são preferência de uso: ficam como estão. */
export function surprise(now: Theme): Theme {
  const { name: _, ...colors } = pick(RECIPES.filter((r) => r.base !== now.base));
  return { ...now, ...colors, handle: pick(HANDLES)[0], lettering: pick(LETTERINGS)[0], material: pick(MATERIALS)[0], shape: pick(SHAPES)[0], radius: pick([2, 6, 10, 16, 22]) };
}

const bare = (color?: string) => color?.slice(1) || '-';
const full = (code = '') => (code === '-' ? '' : `#${code}`);

/** Um visual em texto curto, para mandar a outra pessoa. Imagem de fundo não cabe e fica de fora. */
export function toCode(t: Theme): string {
  const w = t.wallpaper;
  const wall = w.kind === 'color' ? `c${bare(w.value)}` : w.kind === 'gradient' ? `g${GRADIENTS.indexOf(w.value)}` : w.kind === 'pattern' ? `p${w.value}` : '-';
  const metal = t.metal ?? 'accent';
  return [
    'gaveta1', t.preset, bare(t.accent), t.radius, t.density, t.surface, t.iconStyle, bare(t.base), t.handle ?? 'shell',
    metal.replace('#', ''), bare(t.label), t.lettering ?? 'condensed', wall, w.blur, Math.round(w.scrim * 100),
    t.material ?? 'plain', t.shape ?? 'folder', t.clock ?? 'digital',
  ].join('.');
}

/** Link que abre o hub de quem recebe já mostrando o visual. A extensão usa o endereço público. */
export const toLink = (t: Theme): string =>
  `${location.protocol.startsWith('http') ? location.origin + location.pathname : 'https://pietropasqual.github.io/hub/'}#visual=${toCode(t)}`;

/** Aceita o código ou o link inteiro. */
export async function fromCode(code: string): Promise<Theme | null> {
  const [version, preset, accent, radius, density, surface, iconStyle, base, handle, metal, label, lettering, wall = '', blur, scrim, material, shape, clock] = (/gaveta1\.[\w.-]+/.exec(code)?.[0] ?? '').split('.');
  if (!version) return null;
  const { theme } = await import('../../storage/serialize');
  const value = wall[0] === 'c' ? full(wall.slice(1)) : wall[0] === 'g' ? GRADIENTS[Number(wall.slice(1))] : wall[0] === 'p' ? PATTERNS.find((p) => p === wall.slice(1)) : '';
  const parsed = theme.safeParse({
    preset, accent: full(accent), radius: Number(radius), density, surface, iconStyle, base: full(base), handle, metal: /^[0-9a-f]{6}$/i.test(metal ?? '') ? full(metal) : metal, label: full(label), lettering, material, shape, clock,
    wallpaper: { kind: !value ? 'none' : wall[0] === 'c' ? 'color' : wall[0] === 'p' ? 'pattern' : 'gradient', value: value ?? '', blur: Number(blur), scrim: Number(scrim) / 100 },
  });
  return parsed.success ? parsed.data : null;
}
