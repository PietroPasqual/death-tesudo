import { uid, type Group, type Handle, type IconShape, type Lettering, type Material, type Niche, type Piece, type Theme, type ThingId, type StickerId, type View, type Wallpaper } from '../../lib/model';

/**
 * Ambientes do “Me surpreenda”. Cada um só tem peças que combinam entre si; o sorteio
 * escolhe entre elas, então dois sorteios do mesmo ambiente também saem diferentes.
 */
interface Scene {
  name: string;
  /** Cor do móvel, destaque e papel da etiqueta. */
  colors: [base: string, accent: string, label: string][];
  /** Cores para as gavetas que fogem da cor do móvel. */
  drawers: string[];
  material: Material[]; handle: Handle[]; metal: string[]; lettering: Lettering[]; shape: IconShape[]; radius: number[];
  /** Estampas possíveis; vazio é a parede lisa. */
  wall: Wallpaper['value'][];
  /** Paisagens que combinam; `none` deixa o topo limpo. */
  view: View[];
  things: [ThingId, string?][];
  stickers: StickerId[];
  /** Frases para a fita rotuladora. */
  tapes: string[];
}

export const SCENES: Scene[] = [
  {
    name: 'Biblioteca antiga', colors: [['#4a3222', '#e0a15e', '#f7ead2'], ['#5a1f2b', '#e7b07a', '#f4e3c6']], drawers: ['#234a3a', '#5a1f2b', '#6b4a2e'],
    material: ['wood'], handle: ['ring', 'shell'], metal: ['brass'], lettering: ['serif'], shape: ['round', 'folder'], radius: [4, 8], wall: ['', 'folhas'], view: ['none', 'city'],
    things: [['livros'], ['livros', '#3f7fa6'], ['livros', '#5f7a4a'], ['luminaria'], ['globo'], ['gato'], ['caneca', '#c8503c']], stickers: ['pata', 'planeta'], tapes: ['silêncio', 'só mais um capítulo'],
  },
  {
    name: 'Café de esquina', colors: [['#efe2bf', '#7a4a1e', '#fffdf4'], ['#3d2a20', '#e8b06a', '#fbeed8']], drawers: ['#a8503a', '#2f5a4c', '#d8b98a'],
    material: ['wood', 'slats'], handle: ['knob', 'shell'], metal: ['copper', 'brass'], lettering: ['hand', 'serif'], shape: ['round'], radius: [10, 16], wall: ['', 'xadrez'], view: ['city', 'none'],
    things: [['caneca', '#c8503c'], ['caneca', '#e0a83e'], ['caneca', '#f1ead8'], ['radio'], ['planta'], ['retrato'], ['livros']], stickers: ['amor', 'sorriso', 'flor'], tapes: ['aberto', 'volto já', 'com açúcar'],
  },
  {
    name: 'Estufa', colors: [['#234a3a', '#a5cf86', '#f1efdc'], ['#cfe0d6', '#2f6b55', '#ffffff']], drawers: ['#3f6b4a', '#c7793f', '#e6d9b0'],
    material: ['slats', 'wood'], handle: ['ring', 'cut'], metal: ['copper', 'brass'], lettering: ['hand', 'condensed'], shape: ['round', 'folder'], radius: [10, 16], wall: ['folhas', ''], view: ['none', 'pines'],
    things: [['planta'], ['planta', '#e0a83e'], ['planta', '#5f8f9a'], ['cacto'], ['cacto', '#3f7fa6'], ['gato', '#5b5f63'], ['luminaria', '#8fae7a']], stickers: ['cogumelo', 'flor'], tapes: ['regar', 'cresce devagar'],
  },
  {
    name: 'Fliperama', colors: [['#2a1b4a', '#ff9d5c', '#e9e2ff'], ['#16181d', '#5fd0c5', '#1d1f21']], drawers: ['#7a2350', '#14505a', '#3b2a75'],
    material: ['plain', 'steel'], handle: ['bar', 'cut'], metal: ['nickel', '#e0559a', 'accent'], lettering: ['typewriter', 'condensed'], shape: ['square'], radius: [2, 6], wall: ['', 'xadrez', 'bolinhas'], view: ['city'],
    things: [['controle'], ['controle', '#c8503c'], ['trofeu'], ['robo'], ['robo', '#3f7fa6'], ['luminaria', '#7a5bb5'], ['radio', '#c8503c']], stickers: ['raio', 'estrela', 'foguete'], tapes: ['fase 2', 'insira ficha', 'só mais uma'],
  },
  {
    name: 'Oficina', colors: [['#33414a', '#f0b23c', '#f3efe2'], ['#7a2e22', '#f2c14e', '#fff3d6']], drawers: ['#a83a2a', '#d8a63a', '#2b3338'],
    material: ['steel'], handle: ['bar', 'cut'], metal: ['nickel', 'black'], lettering: ['trail', 'condensed', 'typewriter'], shape: ['square', 'folder'], radius: [2, 4], wall: ['', 'listras'], view: ['none', 'city'],
    things: [['robo'], ['radio', '#c8503c'], ['caneca', '#e0a83e'], ['luminaria', '#c8503c'], ['trofeu'], ['retrato']], stickers: ['raio', 'foguete', 'estrela'], tapes: ['não mexer', 'parafusos', 'em obras'],
  },
  {
    name: 'Estúdio de música', colors: [['#3b2a55', '#e6a8f0', '#efe7fb'], ['#1f2f3f', '#e8925c', '#fbe9dc']], drawers: ['#8a3a4a', '#c98a4b', '#22262b'],
    material: ['linen', 'wood'], handle: ['knob', 'bar'], metal: ['brass', 'nickel'], lettering: ['serif', 'typewriter'], shape: ['round'], radius: [6, 16], wall: ['ondas', 'listras', ''], view: ['city', 'none'],
    things: [['violao'], ['violao', '#a8443c'], ['radio'], ['radio', '#c8503c'], ['livros', '#7a5bb5'], ['planta'], ['luminaria']], stickers: ['disco', 'raio', 'arcoiris'], tapes: ['lado b', 'gravando', 'ensaio às 19h'],
  },
  {
    name: 'Observatório', colors: [['#1a2547', '#f2cf6b', '#e8ecfa'], ['#101a2c', '#9db8ff', '#dfe6f5']], drawers: ['#33407a', '#51356e', '#1c4a5c'],
    material: ['plain', 'linen'], handle: ['cut', 'knob'], metal: ['nickel', 'brass'], lettering: ['condensed', 'serif'], shape: ['round'], radius: [10, 16, 22], wall: ['bolinhas', ''], view: ['peaks'],
    things: [['globo'], ['globo', '#7a5bb5'], ['robo'], ['livros', '#3f7fa6'], ['luminaria'], ['gato', '#5b5f63'], ['caneca']], stickers: ['planeta', 'estrela', 'foguete'], tapes: ['céu limpo', 'terra chamando'],
  },
  {
    name: 'Casa de praia', colors: [['#cfe3ea', '#1f5f7a', '#ffffff'], ['#f3e6cb', '#1f6a78', '#fffdf4']], drawers: ['#2f7f94', '#f0a58a', '#f7dc8c'],
    material: ['slats', 'wood'], handle: ['ring', 'shell'], metal: ['nickel', 'brass'], lettering: ['trail', 'hand', 'condensed'], shape: ['round', 'folder'], radius: [10, 16], wall: ['ondas', 'listras'], view: ['sea'],
    things: [['violao'], ['radio', '#e58a6a'], ['cacto'], ['planta'], ['caneca'], ['retrato'], ['gato']], stickers: ['sorriso', 'arcoiris', 'flor'], tapes: ['só depois do mar', 'pé na areia'],
  },
  {
    name: 'Casa da avó', colors: [['#f0d9cf', '#9c4a5b', '#fffaf5'], ['#dfe6d2', '#8a3f4d', '#fffdf4']], drawers: ['#b8606c', '#7a9a80', '#efd9a0'],
    material: ['wood', 'linen'], handle: ['knob', 'ring'], metal: ['copper', 'brass'], lettering: ['hand', 'serif'], shape: ['round'], radius: [16, 22], wall: ['azulejo', 'folhas'], view: ['none', 'pines'],
    things: [['gato'], ['retrato'], ['radio'], ['planta'], ['planta', '#5f8f9a'], ['caneca', '#c8503c'], ['livros']], stickers: ['flor', 'amor', 'cogumelo'], tapes: ['tem bolo', 'leva um casaco'],
  },
  {
    name: 'Azulejo português', colors: [['#d7dfee', '#2c4f8f', '#ffffff'], ['#1f3a6b', '#e9b44c', '#fff6df']], drawers: ['#2c4f8f', '#e9b44c', '#f4efe2'],
    material: ['plain', 'wood'], handle: ['shell', 'ring'], metal: ['brass'], lettering: ['serif'], shape: ['round', 'square'], radius: [6, 10], wall: ['azulejo'], view: ['sea', 'city'],
    things: [['violao'], ['planta', '#3f7fa6'], ['planta', '#f1ead8'], ['caneca'], ['gato'], ['retrato'], ['luminaria']], stickers: ['flor', 'amor'], tapes: ['saudade', 'à janela'],
  },
  {
    name: 'Escritório dos anos 60', colors: [['#124b52', '#f2c14e', '#e6f3f2'], ['#6b4a2e', '#f0a848', '#fff3d6']], drawers: ['#c7663a', '#d8a63a', '#5f6b3a'],
    material: ['wood', 'slats'], handle: ['bar', 'cut'], metal: ['brass', 'black'], lettering: ['typewriter'], shape: ['square', 'folder'], radius: [2, 6, 10], wall: ['', 'bolinhas'], view: ['city'],
    things: [['radio', '#c7663a'], ['luminaria', '#d8a63a'], ['globo'], ['livros'], ['trofeu'], ['caneca', '#5f8f7a'], ['cacto']], stickers: ['foguete', 'disco'], tapes: ['confidencial', 'urgente', 'para ontem'],
  },
  {
    name: 'Cabana na mata', colors: [['#38402c', '#e2b25a', '#f0e6cc'], ['#54311f', '#d8c07a', '#f2e4c4']], drawers: ['#7a3426', '#2f4a44', '#8a6a3f'],
    material: ['wood', 'slats'], handle: ['ring', 'cut'], metal: ['black', 'copper'], lettering: ['carved', 'serif', 'hand'], shape: ['folder', 'round'], radius: [4, 10], wall: ['folhas', ''], view: ['cabin', 'pines'],
    things: [['luminaria', '#c8503c'], ['caneca', '#c8503c'], ['violao'], ['planta'], ['gato'], ['livros', '#5f7a4a'], ['retrato']], stickers: ['cogumelo', 'pata', 'planeta'], tapes: ['sem sinal', 'lenha'],
  },
  {
    name: 'Confeitaria', colors: [['#f7d9e0', '#a03a63', '#ffffff'], ['#f6ecd2', '#a8435a', '#ffffff']], drawers: ['#bfe0d2', '#f6e2a0', '#d9c6ee'],
    material: ['plain', 'linen'], handle: ['knob', 'shell'], metal: ['copper', '#d98aa0'], lettering: ['hand'], shape: ['round'], radius: [16, 22], wall: ['bolinhas', 'listras', 'xadrez'], view: ['none', 'city'],
    things: [['caneca', '#e58aa8'], ['caneca', '#6fb3a0'], ['planta', '#e58aa8'], ['gato'], ['retrato'], ['radio', '#e58aa8']], stickers: ['amor', 'arcoiris', 'sorriso', 'flor'], tapes: ['só um pedaço', 'recém-saído'],
  },
  {
    name: 'Ateliê', colors: [['#e4e2dc', '#a8432f', '#ffffff'], ['#22262b', '#ff8a5c', '#e9ecef']], drawers: ['#d9583f', '#2f6fa0', '#e8b43a'],
    material: ['linen', 'plain'], handle: ['cut', 'bar'], metal: ['black', 'nickel'], lettering: ['condensed', 'hand'], shape: ['square', 'round'], radius: [2, 10], wall: ['', 'listras'], view: ['none', 'peaks'],
    things: [['luminaria', '#2f6fa0'], ['retrato'], ['cacto', '#d9583f'], ['planta', '#e8b43a'], ['caneca', '#e8b43a'], ['livros', '#2f6fa0'], ['globo']], stickers: ['arcoiris', 'estrela', 'sorriso'], tapes: ['tinta fresca', 'rascunhos'],
  },
];

/** Cores de fita rotuladora de verdade; vazio é o azul de sempre. */
const TAPES = ['', '#a8332b', '#2f6b4a', '#26282b', '#8a4a12'];

const any = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
const between = (a: number, b: number) => a + Math.random() * (b - a);
function shuffle<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}

/** O que o sorteio pode mudar. */
export const PARTS = { cores: 'Cores', pecas: 'Peças', enfeites: 'Enfeites', parede: 'Parede' } as const;
export type Part = keyof typeof PARTS;

const piece = (kind: Piece['kind'], more: Partial<Piece>): Piece => ({ id: uid(), kind, x: 0.5, y: 0.5, size: 1, angle: 0, drawn: true, ...more });
/** Os enfeites que a pessoa pôs ou ajustou. */
export const own = (pieces: Piece[] = []) => pieces.filter((p) => !p.drawn);
const SHADES = new Set(SCENES.flatMap((s) => s.drawers));
/** A cor desta gaveta foi escolhida à mão? */
export const painted = (color?: string) => !!color && !SHADES.has(color);

// Como um baralho: todos os ambientes saem uma vez antes de algum se repetir.
let deck: Scene[] = [];
let last = '';
function deal(): Scene {
  if (!deck.length) {
    deck = shuffle(SCENES);
    if (deck.at(-1)!.name === last) deck.reverse();
  }
  const scene = deck.pop()!;
  last = scene.name;
  return scene;
}

/** Objetos em dois grupos, com um vão no meio, como quem arruma uma prateleira. */
function shelf(scene: Scene): Piece[] {
  const things = shuffle(scene.things).slice(0, any([4, 5, 5, 6]));
  const left = Math.ceil(things.length * any([0.4, 0.6]));
  return things.map(([kind, color], i) => {
    const x = i < left ? 0.06 + i * 0.09 : 0.94 - (things.length - 1 - i) * 0.09;
    return piece(kind, { x: x + between(-0.008, 0.008), y: 1, size: any([0.95, 1, 1, 1.1]), ...(color && { color }), ...(Math.random() < 0.4 && { flip: true }) });
  });
}

/** Adesivos em poucas gavetas, e no máximo uma fita com frase no móvel inteiro. */
function decals(scene: Scene, drawers: number): Piece[][] {
  const rows: Piece[][] = Array.from({ length: drawers }, () => []);
  const kinds = shuffle(scene.stickers);
  const chosen = shuffle(rows).slice(0, Math.min(3, Math.max(1, Math.round(drawers * 0.6))));
  chosen.forEach((row, i) => {
    const words = i === 0 && Math.random() < 0.6 ? any(scene.tapes) : '';
    const count = words ? 1 : any([1, 1, 2]);
    if (words) row.push(piece('fita', { text: words, color: any(TAPES), x: between(0.12, 0.3), angle: between(-4, 4) }));
    for (let n = 0; n < count; n++) row.push(piece(kinds[(i + n) % kinds.length]!, { x: between(0.5, 0.6) + n * between(0.16, 0.24), angle: between(-16, 16) }));
  });
  return rows.map((row) => row.map((p) => ({ ...p, angle: Math.round(p.angle) })));
}

/** Um móvel de uma cor só, com uma gaveta diferente, alternado ou todo colorido. */
function fronts(scene: Scene, drawers: number): string[] {
  const [a, b] = shuffle(scene.drawers);
  const odd = Math.floor(Math.random() * drawers);
  const start = Math.floor(Math.random() * scene.drawers.length);
  const plan = any(['one', 'one', 'turns', 'turns', 'all', 'none']);
  return Array.from({ length: drawers }, (_, i) =>
    plan === 'one' ? (i === odd ? a! : '') : plan === 'turns' ? (i % 2 ? a! : '') : plan === 'all' ? (i % 4 === 3 ? '' : scene.drawers[(start + i) % 3] ?? b!) : '');
}

export interface Draw { name: string; theme: Theme; colors?: string[]; niche?: Niche; stickers?: Piece[][] }

/**
 * Sorteia um ambiente inteiro, diferente do atual. Densidade, relógio, superfície e estilo
 * dos ícones são preferência de uso: ficam como estão.
 */
export function surprise(now: Theme, parts: readonly Part[], groups: Pick<Group, 'stickers'>[] = [], niche?: Niche): Draw {
  const scene = deal();
  const has = (part: Part) => parts.includes(part);
  const theme = { ...now };
  const out: Draw = { name: scene.name, theme };
  if (has('cores')) {
    const options = scene.colors.filter(([base]) => base !== now.base);
    const [base, accent, label] = any(options);
    Object.assign(theme, { base, accent, label });
    out.colors = fronts(scene, groups.length);
  }
  if (has('pecas')) {
    Object.assign(theme, { material: any(scene.material), handle: any(scene.handle), metal: any(scene.metal), lettering: any(scene.lettering), shape: any(scene.shape), radius: any(scene.radius) });
  }
  if (has('parede')) {
    theme.view = any(scene.view);
    const value = any(scene.wall);
    theme.wallpaper = value ? { kind: 'pattern', value, blur: 0, scrim: 0.7 } : { kind: 'none', value: '', blur: 0, scrim: 0.5 };
  }
  if (has('enfeites')) {
    out.niche = { at: niche?.at ?? 'top', pieces: shelf(scene) };
    out.stickers = decals(scene, groups.length);
  }
  return out;
}
