export type PresetId = 'gaveta' | 'graphite' | 'oled' | 'nordic' | 'paper' | 'editorial';
export type Density = 'compact' | 'comfortable' | 'spacious';
export type Surface = 'solid' | 'soft' | 'glass';
export type IconStyle = 'color' | 'mono' | 'monogram';
export type Handle = 'shell' | 'knob' | 'bar' | 'ring' | 'cut';
export type Material = 'plain' | 'wood' | 'steel' | 'linen' | 'slats';
export type IconShape = 'folder' | 'round' | 'square';
export type ClockFace = 'digital' | 'hands' | 'none';
export type TextScale = 'normal' | 'large' | 'larger';
export const SYMBOLS = ['casa', 'trabalho', 'estudo', 'codigo', 'musica', 'jogo', 'compras', 'viagem', 'dinheiro', 'cafe', 'camera', 'planta', 'coracao'] as const;
export type SymbolId = (typeof SYMBOLS)[number];
export type Metal = 'accent' | 'brass' | 'copper' | 'nickel' | 'black';
/** Objetos que ficam em pé no nicho. */
export const THINGS = ['gato', 'planta', 'cacto', 'luminaria', 'livros', 'caneca', 'radio', 'globo', 'retrato', 'trofeu', 'controle', 'robo', 'violao'] as const;
/** Adesivos das gavetas. `fita` leva um texto e `imagem`, um arquivo de quem usa. */
export const STICKERS = ['estrela', 'raio', 'sorriso', 'flor', 'amor', 'foguete', 'arcoiris', 'cogumelo', 'disco', 'planeta', 'pata', 'fita', 'imagem'] as const;
export type ThingId = (typeof THINGS)[number];
export type StickerId = (typeof STICKERS)[number];
export const PATTERNS = ['azulejo', 'folhas', 'ondas', 'bolinhas', 'listras', 'xadrez'] as const;
export type Lettering = 'condensed' | 'typewriter' | 'hand' | 'serif' | 'trail' | 'carved';
/** A paisagem atrás das abas. */
export type View = 'none' | 'pines' | 'cabin' | 'peaks' | 'sea' | 'city';
export type ViewMode = 'bento' | 'columns' | 'focus';
export type TileSize = '1x1' | '2x1' | '2x2';

export interface Wallpaper {
  /** Em `pattern`, `value` é uma das estampas de PATTERNS. */
  kind: 'none' | 'color' | 'gradient' | 'pattern' | 'image';
  value: string;
  assetId?: string;
  blur: number;
  scrim: number;
}
export interface Theme {
  preset: PresetId;
  accent: string;
  radius: number;
  density: Density;
  surface: Surface;
  iconStyle: IconStyle;
  wallpaper: Wallpaper;
  /** Cor do móvel escolhida à mão; os outros tons saem dela. Vazia ou ausente: a do preset. */
  base?: string;
  handle?: Handle;
  /** Um dos metais prontos ou uma cor livre (#rrggbb). */
  metal?: Metal | (string & {});
  /** Cor do papel das etiquetas. Vazia ou ausente: a do preset. */
  label?: string;
  lettering?: Lettering;
  material?: Material;
  shape?: IconShape;
  clock?: ClockFace;
  scale?: TextScale;
  /** Ausente: sem paisagem. */
  view?: View;
}
/** O visual da noite, e quando ele entra: junto com o sistema ou por horário. */
export interface Night { when: 'system' | 'hours'; from: string; to: string; theme: Theme }
/** Um enfeite: objeto no nicho ou adesivo em uma gaveta. `x` e `y` vão de 0 a 1 no espaço livre onde ele está. */
export interface Piece {
  id: string; kind: ThingId | StickerId; x: number; y: number; size: number; angle: number;
  /** Vazia ou ausente: a cor do desenho. */
  color?: string;
  flip?: boolean; text?: string; assetId?: string;
  /** Posto pelo “Me surpreenda” e nunca ajustado à mão: um sorteio novo pode trocar. */
  drawn?: boolean;
}
export interface Niche { at: 'top' | 'bottom'; pieces: Piece[] }
export interface Look { id: string; name: string; theme: Theme }
export interface Link { id: string; label: string; url: string }
export interface ChecklistEntry { id: string; text: string; done: boolean }

export interface Settings {
  id: 'singleton';
  globalTheme: Theme;
  /** `showDesk`: notas e checklist abaixo das gavetas em telas largas. Ausente vale como ligado. */
  behavior: { trackFrecency: boolean; openInNewTab: boolean; backupReminderDays: number; showDesk?: boolean };
  defaultWorkspaceId: string;
  lastBackupAt?: number;
  lastChangeAt?: number;
  checklist: ChecklistEntry[];
  timezones: string[];
  /** Nome ou frase na placa do móvel. */
  plaque?: string;
  /** Visuais guardados para usar de novo. */
  looks?: Look[];
  /** Ausente: o mesmo visual o dia todo. */
  night?: Night;
}
export const TAB_COLORS = ['azul', 'coral', 'musgo', 'lilas', 'rosa', 'areia'] as const;
export type TabColor = (typeof TAB_COLORS)[number];
export interface Workspace {
  id: string; name: string; slug: string; sortOrder: number; viewMode: ViewMode;
  themeOverride?: Partial<Theme>;
  /** Sem cor escolhida, vale a da posição (ops.tabColor). */
  color?: TabColor | (string & {});
  /** Vão aberto no móvel, com os objetos de quem usa. */
  niche?: Niche;
}
export interface Group {
  id: string; workspaceId: string; name: string; sortOrder: number; isCollapsed: boolean; isRoutine: boolean;
  /** Cor da frente desta gaveta. Vazia ou ausente: a do móvel. */
  color?: string;
  symbol?: SymbolId;
  /** Peças só desta gaveta. Ausentes: as do móvel. */
  material?: Material; handle?: Handle; metal?: Metal; lettering?: Lettering;
  /** Papel da etiqueta desta gaveta. */
  label?: string;
  stickers?: Piece[];
}
export interface Item {
  id: string; workspaceId: string; groupId: string; title: string; url: string; size: TileSize;
  note: string; tags: string[]; subLinks: Link[]; environments: Link[]; activeEnvId?: string;
  iconAssetId?: string; isDockPinned: boolean; sortOrder: number; clickCount: number; lastOpenedAt?: number;
}
export interface InboxItem { id: string; url: string; title: string; createdAt: number }
export interface Scratchpad { id: string; workspaceId: string | null; content: string; updatedAt: number }
export interface SearchEngine { id: string; prefix: string; name: string; template: string }
export interface Asset { id: string; kind: 'icon' | 'wallpaper'; blob: Blob }

export interface HubSnapshot {
  settings: Settings;
  workspaces: Workspace[];
  groups: Group[];
  items: Item[];
  inboxItems: InboxItem[];
  scratchpads: Scratchpad[];
  searchEngines: SearchEngine[];
  assets: Asset[];
}

export const TABLES = ['workspaces', 'groups', 'items', 'inboxItems', 'scratchpads', 'searchEngines', 'assets'] as const;
export type TableName = (typeof TABLES)[number];

export const WALL_COLOR = '#22303f';
export const GRADIENTS = ['linear-gradient(135deg, #1e3a5f, #3b1d5e)', 'linear-gradient(135deg, #0f3d3e, #1d2430)', 'linear-gradient(135deg, #f6d5a8, #e8a6a1)'];

export const uid = (): string => crypto.randomUUID();

export const slugify = (name: string): string =>
  name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'workspace';

export const defaultTheme = (): Theme => ({
  preset: 'gaveta', accent: '#d0a85c', radius: 10, density: 'comfortable', surface: 'solid', iconStyle: 'color', material: 'wood',
  wallpaper: { kind: 'none', value: '', blur: 0, scrim: 0.5 },
});

export const defaultEngines = (): SearchEngine[] =>
  [
    ['g', 'Google', 'https://www.google.com/search?q={q}'],
    ['gh', 'GitHub', 'https://github.com/search?q={q}'],
    ['mdn', 'MDN', 'https://developer.mozilla.org/search?q={q}'],
    ['yt', 'YouTube', 'https://www.youtube.com/results?search_query={q}'],
  ].map(([prefix, name, template]) => ({ id: `engine-${prefix}`, prefix: prefix!, name: name!, template: template! }));

export const newItem = (data: Partial<Item> & Pick<Item, 'workspaceId' | 'groupId' | 'title' | 'url'>): Item => ({
  id: uid(), size: '1x1', note: '', tags: [], subLinks: [], environments: [], isDockPinned: false,
  sortOrder: 0, clickCount: 0, ...data,
});

/** RN-02: o workspace sobrescreve só o que definir. */
export const effectiveTheme = (global: Theme, override?: Partial<Theme>): Theme => ({ ...global, ...override });

export const itemUrl = (item: Item, envId = item.activeEnvId): string =>
  item.environments.find((e) => e.id === envId)?.url ?? item.url;
