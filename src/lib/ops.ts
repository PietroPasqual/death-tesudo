/** Mutações puras do snapshot. Registros não alterados mantêm a mesma referência (o adapter depende disso). */
import { slugify, TAB_COLORS, uid, type Group, type HubSnapshot, type Item, type Workspace } from './model';

type S = HubSnapshot;
const bySort = <T extends { sortOrder: number }>(a: T, b: T) => a.sortOrder - b.sortOrder;

export const sortedWorkspaces = (s: S) => [...s.workspaces].sort(bySort);
export const groupsOf = (s: S, workspaceId: string) => s.groups.filter((g) => g.workspaceId === workspaceId).sort(bySort);
export const itemsOf = (s: S, groupId: string) => s.items.filter((i) => i.groupId === groupId).sort(bySort);

/** O banco devolve os itens por id; aqui eles vêm na ordem em que aparecem no hub. */
export const boardItems = (s: S): Item[] => sortedWorkspaces(s).flatMap((w) => groupsOf(s, w.id)).flatMap((g) => itemsOf(s, g.id));
export const dockOf = (s: S): Item[] => boardItems(s).filter((i) => i.isDockPinned);

export function upsert<T extends { id: string }>(list: T[], record: T): T[] {
  return list.some((r) => r.id === record.id) ? list.map((r) => (r.id === record.id ? record : r)) : [...list, record];
}
export const patch = <T extends { id: string }>(list: T[], id: string, changes: Partial<T>): T[] =>
  list.map((r) => (r.id === id ? { ...r, ...changes } : r));

export const tabColor = (w: Workspace): string => w.color ?? TAB_COLORS[Math.abs(Math.trunc(w.sortOrder)) % TAB_COLORS.length]!;

export function addWorkspace(s: S, name: string): { snapshot: S; id: string } {
  const id = uid();
  const used = new Set(s.workspaces.map(tabColor));
  const workspace: Workspace = {
    id, name, slug: slugify(name), viewMode: 'bento',
    sortOrder: Math.max(-1, ...s.workspaces.map((w) => w.sortOrder)) + 1,
    color: TAB_COLORS.find((c) => !used.has(c)),
  };
  return { snapshot: { ...s, workspaces: [...s.workspaces, workspace] }, id };
}

export function moveWorkspace(s: S, id: string, delta: -1 | 1): S {
  const list = sortedWorkspaces(s);
  const from = list.findIndex((w) => w.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= list.length) return s;
  [list[from], list[to]] = [list[to]!, list[from]!];
  return { ...s, workspaces: list.map((w, i) => (w.sortOrder === i ? w : { ...w, sortOrder: i, color: tabColor(w) })) };
}

/** RN-05: o último workspace não pode ser excluído. */
export function removeWorkspace(s: S, id: string): S {
  if (s.workspaces.length <= 1) return s;
  const workspaces = s.workspaces.filter((w) => w.id !== id);
  const first = [...workspaces].sort(bySort)[0]!.id;
  return {
    ...s,
    workspaces,
    groups: s.groups.filter((g) => g.workspaceId !== id),
    items: s.items.filter((i) => i.workspaceId !== id),
    scratchpads: s.scratchpads.filter((p) => p.workspaceId !== id),
    settings: s.settings.defaultWorkspaceId === id ? { ...s.settings, defaultWorkspaceId: first } : s.settings,
  };
}

export function addGroup(s: S, workspaceId: string, name: string): { snapshot: S; id: string } {
  const id = uid();
  const sortOrder = Math.max(-1, ...groupsOf(s, workspaceId).map((g) => g.sortOrder)) + 1;
  const group: Group = { id, workspaceId, name, sortOrder, isCollapsed: false, isRoutine: false };
  return { snapshot: { ...s, groups: [...s.groups, group] }, id };
}

export function moveGroup(s: S, id: string, delta: -1 | 1): S {
  const group = s.groups.find((g) => g.id === id);
  if (!group) return s;
  const list = groupsOf(s, group.workspaceId);
  const from = list.indexOf(group);
  const to = from + delta;
  if (to < 0 || to >= list.length) return s;
  [list[from], list[to]] = [list[to]!, list[from]!];
  const order = new Map(list.map((g, i) => [g.id, i]));
  return {
    ...s,
    groups: s.groups.map((g) => (order.has(g.id) && order.get(g.id) !== g.sortOrder ? { ...g, sortOrder: order.get(g.id)! } : g)),
  };
}

/** Coloca o item no grupo destino, antes de `beforeId` (ou no fim). */
export function moveItem(s: S, itemId: string, groupId: string, beforeId?: string): S {
  const item = s.items.find((i) => i.id === itemId);
  const group = s.groups.find((g) => g.id === groupId);
  if (!item || !group || beforeId === itemId) return s;
  const current = itemsOf(s, groupId);
  const list = current.filter((i) => i.id !== itemId);
  let at = beforeId ? list.findIndex((i) => i.id === beforeId) : list.length;
  // arrastar para frente no mesmo grupo: posiciona depois do alvo
  if (beforeId && item.groupId === groupId && current.indexOf(item) < current.findIndex((i) => i.id === beforeId)) at += 1;
  list.splice(at < 0 ? list.length : at, 0, item);
  const order = new Map(list.map((i, index) => [i.id, index]));
  return {
    ...s,
    items: s.items.map((i) => {
      const sortOrder = order.get(i.id);
      if (sortOrder === undefined) return i;
      if (i.id !== itemId && i.sortOrder === sortOrder) return i;
      return { ...i, sortOrder, groupId, workspaceId: group.workspaceId };
    }),
  };
}

export function duplicateItem(s: S, id: string): S {
  const item = s.items.find((i) => i.id === id);
  if (!item) return s;
  const copy: Item = { ...item, id: uid(), title: `${item.title} (cópia)`, isDockPinned: false, clickCount: 0, lastOpenedAt: undefined, sortOrder: item.sortOrder + 0.5 };
  return { ...s, items: [...s.items, copy] };
}

export function assetsInUse(s: S): Set<string | undefined> {
  const themes = [s.settings.globalTheme, s.settings.night?.theme, ...s.workspaces.map((w) => w.themeOverride), ...(s.settings.looks ?? []).map((l) => l.theme)];
  const pieces = [...s.workspaces.flatMap((w) => w.niche?.pieces ?? []), ...s.groups.flatMap((g) => g.stickers ?? [])];
  return new Set([...s.items.map((i) => i.iconAssetId), ...pieces.map((p) => p.assetId), ...themes.map((t) => t?.wallpaper?.assetId)]);
}
/** Imagens trocadas ou de apps removidos continuam no banco para o Desfazer; aqui elas saem. */
export function dropUnusedAssets(s: S): S {
  const used = assetsInUse(s);
  const assets = s.assets.filter((a) => used.has(a.id));
  return assets.length === s.assets.length ? s : { ...s, assets };
}

export interface Removal { snapshot: S; label: string; restore: (s: S) => S }

export function removeItem(s: S, id: string): Removal | null {
  const item = s.items.find((i) => i.id === id);
  if (!item) return null;
  return {
    snapshot: { ...s, items: s.items.filter((i) => i.id !== id) },
    label: item.title,
    restore: (now) => ({ ...now, items: upsert(now.items, item) }),
  };
}

export function removeGroup(s: S, id: string): Removal | null {
  const group = s.groups.find((g) => g.id === id);
  if (!group) return null;
  const items = s.items.filter((i) => i.groupId === id);
  return {
    snapshot: { ...s, groups: s.groups.filter((g) => g.id !== id), items: s.items.filter((i) => i.groupId !== id) },
    label: group.name,
    restore: (now) => ({ ...now, groups: upsert(now.groups, group), items: items.reduce(upsert, now.items) }),
  };
}

export function recordOpen(s: S, id: string, now = Date.now()): S {
  if (!s.settings.behavior.trackFrecency) return s;
  const item = s.items.find((i) => i.id === id);
  return item ? { ...s, items: patch(s.items, id, { clickCount: item.clickCount + 1, lastOpenedAt: now }) } : s;
}
