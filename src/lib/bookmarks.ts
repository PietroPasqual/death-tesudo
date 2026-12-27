import { newItem, uid, type HubSnapshot } from './model';
import { sanitizeUrl } from './url-guard';
import * as ops from './ops';

export interface Bookmark { folder: string; title: string; url: string }

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s: string) =>
  s.replace(/<[^>]*>/g, '').replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, e: string) => {
    if (e[0] !== '#') return NAMED[e.toLowerCase()] ?? all;
    const code = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : all;
  }).trim();

/** Formato Netscape, exportado por Chrome, Firefox, Edge e Brave. Só extrai texto: nada é renderizado. */
export function parseBookmarks(html: string): { entries: Bookmark[]; skipped: number } {
  const entries: Bookmark[] = [];
  const stack: string[] = [];
  let pending = '';
  let skipped = 0;
  const token = /<h3\b[^>]*>([\s\S]*?)<\/h3>|<a\b[^>]*?\shref="([^"]*)"[^>]*>([\s\S]*?)<\/a>|<dl\b[^>]*>|<\/dl>/gi;
  for (const m of html.matchAll(token)) {
    if (m[1] !== undefined) pending = decode(m[1]);
    else if (m[2] !== undefined) {
      const url = sanitizeUrl(decode(m[2]));
      if (!url) skipped++;
      else entries.push({ folder: stack.filter(Boolean).join(' / ') || 'Favoritos', title: decode(m[3]!) || url, url });
    } else if (m[0][1] === '/') stack.pop();
    else {
      stack.push(pending);
      pending = '';
    }
  }
  return { entries, skipped };
}

export function applyBookmarks(s: HubSnapshot, workspaceId: string, entries: Bookmark[]): HubSnapshot {
  let next = s;
  const items = [...s.items];
  const groups = new Map(ops.groupsOf(s, workspaceId).map((g) => [g.name, g.id]));
  const counts = new Map<string, number>();
  for (const e of entries) {
    const name = e.folder.slice(0, 120);
    let groupId = groups.get(name);
    if (!groupId) {
      ({ snapshot: next, id: groupId } = ops.addGroup(next, workspaceId, name));
      groups.set(name, groupId);
    }
    const order = counts.get(groupId) ?? Math.max(-1, ...ops.itemsOf(s, groupId).map((i) => i.sortOrder)) + 1;
    counts.set(groupId, order + 1);
    items.push(newItem({ id: uid(), workspaceId, groupId, title: e.title.slice(0, 200), url: e.url, sortOrder: order }));
  }
  return { ...next, items };
}
