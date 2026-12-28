import { z } from 'zod';
import { PATTERNS, STICKERS, SYMBOLS, TAB_COLORS, THINGS, slugify, uid, type Asset, type HubSnapshot, type Piece } from '../lib/model';
import { assetsInUse } from '../lib/ops';
import { sanitizeUrl } from '../lib/url-guard';
import type { ImportReport } from './adapter';

// Sem JIT: a CSP proíbe gerar código em tempo de execução.
z.config({ jitless: true });

export const SCHEMA_VERSION = 3;

const id = z.string().min(1).max(100);
const text = z.string().max(2000);
const url = z.string().transform((v, ctx) => {
  const safe = sanitizeUrl(v);
  if (!safe) ctx.addIssue({ code: 'custom', message: 'URL inválida' });
  return safe ?? '';
});
const link = z.object({ id, label: text, url });
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const gradient = z.string().max(200).regex(/^(#[0-9a-f]{6}|linear-gradient\([#0-9a-z ,%.]+\))?$/i);
const wallpaper = z.union([gradient, z.enum(PATTERNS)]);
const shade = z.union([color, z.literal('')]).optional().catch(undefined);
const handle = z.enum(['shell', 'knob', 'bar', 'ring', 'cut']).optional().catch(undefined);
const metal = z.enum(['accent', 'brass', 'copper', 'nickel', 'black']);
const lettering = z.enum(['condensed', 'typewriter', 'hand', 'serif', 'trail', 'carved']).optional().catch(undefined);
const material = z.enum(['plain', 'wood', 'steel', 'linen', 'slats']).optional().catch(undefined);
export const theme = z.object({
  preset: z.enum(['gaveta', 'graphite', 'oled', 'nordic', 'paper', 'editorial']),
  accent: color,
  radius: z.number().min(0).max(32),
  density: z.enum(['compact', 'comfortable', 'spacious']),
  surface: z.enum(['solid', 'soft', 'glass']),
  iconStyle: z.enum(['color', 'mono', 'monogram']),
  wallpaper: z.object({
    kind: z.enum(['none', 'color', 'gradient', 'pattern', 'image']),
    value: wallpaper,
    assetId: id.optional(),
    blur: z.number().min(0).max(40),
    scrim: z.number().min(0).max(1),
  }),
  base: shade,
  handle,
  metal: z.union([metal, color]).optional().catch(undefined),
  label: shade,
  lettering,
  material,
  shape: z.enum(['folder', 'round', 'square']).optional().catch(undefined),
  clock: z.enum(['digital', 'hands', 'none']).optional().catch(undefined),
  scale: z.enum(['normal', 'large', 'larger']).optional().catch(undefined),
  view: z.enum(['none', 'pines', 'cabin', 'peaks', 'sea', 'city']).optional().catch(undefined),
});
const hour = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const settings = z.object({
  id: z.literal('singleton'),
  globalTheme: theme,
  behavior: z.object({ trackFrecency: z.boolean(), openInNewTab: z.boolean(), backupReminderDays: z.number().min(1).max(3650), showDesk: z.boolean().optional() }),
  defaultWorkspaceId: z.string(),
  lastBackupAt: z.number().optional(),
  lastChangeAt: z.number().optional(),
  checklist: z.array(z.object({ id, text, done: z.boolean() })).default([]),
  timezones: z.array(z.string().max(60)).default([]),
  plaque: z.string().max(60).optional().catch(undefined),
  night: z.object({ when: z.enum(['system', 'hours']), from: hour, to: hour, theme }).optional().catch(undefined),
  looks: z.array(z.object({ id, name: text, theme })).max(100).optional().catch(undefined),
});
const spot = z.number().min(0).max(1);
const piece = z.object({
  id, kind: z.enum([...THINGS, ...STICKERS]), x: spot, y: spot, size: z.number().min(0.4).max(2.5), angle: z.number().min(-180).max(180),
  color: shade, flip: z.boolean().optional(), drawn: z.boolean().optional(), text: z.string().max(40).optional(), assetId: id.optional(),
});
/** Um enfeite estragado sai sozinho, sem levar os outros. */
const pieces = z.array(z.unknown()).max(200).transform((list): Piece[] => list.flatMap((p) => piece.safeParse(p).data ?? []));
const workspace = z.object({
  id, name: text.min(1), slug: text, sortOrder: z.number(), viewMode: z.enum(['bento', 'columns', 'focus']),
  themeOverride: theme.partial().optional(),
  color: z.union([z.enum(TAB_COLORS), color]).optional().catch(undefined),
  niche: z.object({ at: z.enum(['top', 'bottom']), pieces }).optional().catch(undefined),
});
const group = z.object({
  id, workspaceId: id, name: text, sortOrder: z.number(), isCollapsed: z.boolean(), isRoutine: z.boolean(), 
  color: shade, symbol: z.enum(SYMBOLS).optional().catch(undefined),
  material, handle, metal: metal.optional().catch(undefined), lettering, label: shade, stickers: pieces.optional().catch(undefined),
});
const item = z.object({
  id, workspaceId: id, groupId: id, title: text.min(1), url, size: z.enum(['1x1', '2x1', '2x2']), note: text,
  tags: z.array(text).max(50), subLinks: z.array(link).max(100), environments: z.array(link).max(20),
  activeEnvId: id.optional(), iconAssetId: id.optional(), isDockPinned: z.boolean(), sortOrder: z.number(),
  clickCount: z.number().min(0), lastOpenedAt: z.number().optional(),
});
const inbox = z.object({ id, url, title: text, createdAt: z.number() });
const scratchpad = z.object({ id, workspaceId: id.nullable(), content: z.string().max(500_000), updatedAt: z.number() });
const engine = z.object({
  id, prefix: z.string().regex(/^[a-z0-9]{1,20}$/i), name: text,
  template: z.string().max(2000).refine((v) => v.includes('{q}') && sanitizeUrl(v.replace('{q}', 'x')) !== null),
});
const asset = z.object({
  id, kind: z.enum(['icon', 'wallpaper']),
  data: z.string().regex(/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i),
});
const envelope = z.object({
  app: z.literal('hub'),
  schemaVersion: z.number().int().min(1).max(SCHEMA_VERSION),
  settings,
  workspaces: z.array(z.unknown()),
  groups: z.array(z.unknown()),
  items: z.array(z.unknown()),
  inboxItems: z.array(z.unknown()).default([]),
  scratchpads: z.array(z.unknown()).default([]),
  searchEngines: z.array(z.unknown()).default([]),
  assets: z.array(z.unknown()).default([]),
});

async function toDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${blob.type || 'image/webp'};base64,${btoa(binary)}`;
}
function fromDataUrl(data: string): Blob {
  const [head, body] = data.split(',') as [string, string];
  const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: head.slice(5, head.indexOf(';')) });
}

export async function serializeSnapshot(s: HubSnapshot, { includeAssets }: { includeAssets: boolean }): Promise<string> {
  // Imagens que nada mais usa (ícones trocados) ficam de fora.
  const used = assetsInUse(s);
  const assets = includeAssets
    ? await Promise.all(s.assets.filter((a) => used.has(a.id)).map(async (a) => ({ id: a.id, kind: a.kind, data: await toDataUrl(a.blob) })))
    : [];
  return JSON.stringify({ app: 'hub', schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), ...s, assets }, null, 2);
}

/** Valida um backup. Registros inválidos ou órfãos são descartados e listados em `skipped`. */
export function parseBackup(raw: unknown): { snapshot: HubSnapshot; report: ImportReport } {
  const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
  const parsed = envelope.safeParse(data);
  if (!parsed.success) {
    throw new Error('Este arquivo não é um backup válido da Kabin (ou foi criado por uma versão mais nova).');
  }
  const skipped: string[] = [];
  const each = <T>(schema: z.ZodType<T>, list: unknown[], kind: string): T[] => {
    const seen = new Set<string>();
    return list.flatMap((entry) => {
      const r = schema.safeParse(entry);
      const key = r.success ? (r.data as { id: string }).id : '';
      if (!r.success || seen.has(key)) {
        const e = entry as { title?: unknown; name?: unknown } | null;
        skipped.push(`${kind}: ${String(e?.title ?? e?.name ?? 'registro')}`.slice(0, 120));
        return [];
      }
      seen.add(key);
      return [r.data];
    });
  };
  const d = parsed.data;
  const workspaces = each(workspace, d.workspaces, 'workspace');
  if (!workspaces.length) throw new Error('O backup não tem nenhum workspace válido.');
  const workspaceIds = new Set(workspaces.map((w) => w.id));
  const groups = each(group, d.groups, 'grupo').filter((g) => workspaceIds.has(g.workspaceId) || (skipped.push(`grupo sem workspace: ${g.name}`), false));
  const groupsById = new Map(groups.map((g) => [g.id, g]));
  const items = each(item, d.items, 'tile').flatMap((i) => {
    const g = groupsById.get(i.groupId);
    if (!g) return skipped.push(`tile sem grupo: ${i.title}`), [];
    return [{ ...i, workspaceId: g.workspaceId }];
  });
  const prefixes = new Set<string>();
  const assets: Asset[] = each(asset, d.assets, 'imagem').map((a) => ({ id: a.id, kind: a.kind, blob: fromDataUrl(a.data) }));
  const snapshot: HubSnapshot = {
    settings: {
      ...d.settings,
      defaultWorkspaceId: workspaceIds.has(d.settings.defaultWorkspaceId) ? d.settings.defaultWorkspaceId : workspaces[0]!.id,
    },
    workspaces, groups, items,
    inboxItems: each(inbox, d.inboxItems, 'inbox'),
    scratchpads: each(scratchpad, d.scratchpads, 'nota'),
    searchEngines: each(engine, d.searchEngines, 'busca').filter((e) => !prefixes.has(e.prefix) && !!prefixes.add(e.prefix)),
    assets,
  };
  return { snapshot, report: { workspaces: workspaces.length, groups: groups.length, items: items.length, skipped } };
}

/** Acrescenta o que veio de fora sem apagar nem sobrescrever nada. */
export function mergeSnapshots(current: HubSnapshot, incoming: HubSnapshot): { snapshot: HubSnapshot; report: ImportReport } {
  const fresh = <T extends { id: string }>(base: T[], extra: T[]) => {
    const ids = new Set(base.map((r) => r.id));
    return extra.filter((r) => !ids.has(r.id));
  };
  const offset = Math.max(-1, ...current.workspaces.map((w) => w.sortOrder)) + 1;
  const slugs = new Set(current.workspaces.map((w) => w.slug));
  const workspaces = fresh(current.workspaces, incoming.workspaces).map((w, i) => ({
    ...w, sortOrder: offset + i, slug: slugs.has(w.slug) ? `${slugify(w.name)}-${uid().slice(0, 4)}` : w.slug,
  }));
  const groups = fresh(current.groups, incoming.groups);
  const items = fresh(current.items, incoming.items);
  const prefixes = new Set(current.searchEngines.map((e) => e.prefix));
  // Cada workspace mostra uma nota só: a que chega entra no fim da que já existe.
  const scratchpads = [...current.scratchpads];
  for (const pad of fresh(current.scratchpads, incoming.scratchpads)) {
    const at = scratchpads.findIndex((p) => p.workspaceId === pad.workspaceId);
    const mine = scratchpads[at];
    if (!mine) scratchpads.push(pad);
    else if (!mine.content.includes(pad.content)) scratchpads[at] = { ...mine, content: [mine.content, pad.content].filter(Boolean).join('\n\n'), updatedAt: Math.max(mine.updatedAt, pad.updatedAt) };
  }
  return {
    snapshot: {
      settings: current.settings,
      workspaces: [...current.workspaces, ...workspaces],
      groups: [...current.groups, ...groups],
      items: [...current.items, ...items],
      inboxItems: [...current.inboxItems, ...fresh(current.inboxItems, incoming.inboxItems)],
      scratchpads,
      searchEngines: [...current.searchEngines, ...fresh(current.searchEngines, incoming.searchEngines).filter((e) => !prefixes.has(e.prefix))],
      assets: [...current.assets, ...fresh(current.assets, incoming.assets)],
    },
    report: { workspaces: workspaces.length, groups: groups.length, items: items.length, skipped: [] },
  };
}

