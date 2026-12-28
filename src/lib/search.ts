import Fuse from 'fuse.js';
import { aliasesFor } from './icons-catalog';
import type { HubSnapshot } from './model';
import { boardItems } from './ops';
import { hostOf } from './url-guard';

export interface Doc {
  key: string;
  kind: 'app' | 'sub' | 'env' | 'workspace' | 'note' | 'inbox';
  label: string;
  detail: string;
  terms: string;
  url?: string;
  itemId?: string;
  workspaceId?: string;
  clicks: number;
  last: number;
}

export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const words = (s: string) => fold(s).split(/[^a-z0-9]+/).filter(Boolean);

export function buildDocs(s: HubSnapshot): Doc[] {
  const docs: Doc[] = [];
  for (const i of boardItems(s)) {
    const base = { itemId: i.id, clicks: i.clickCount, last: i.lastOpenedAt ?? 0 };
    const alias = aliasesFor(i.url);
    docs.push({ ...base, key: i.id, kind: 'app', label: i.title, detail: hostOf(i.url), url: i.url, terms: `${alias} ${hostOf(i.url)} ${i.tags.join(' ')} ${i.note}` });
    for (const l of i.subLinks) docs.push({ ...base, key: `${i.id}/${l.id}`, kind: 'sub', label: `${i.title} › ${l.label}`, detail: 'atalho', url: l.url, terms: alias });
    for (const e of i.environments) docs.push({ ...base, key: `${i.id}@${e.id}`, kind: 'env', label: `${i.title} @ ${e.label}`, detail: 'ambiente', url: e.url, terms: alias });
  }
  for (const w of s.workspaces) docs.push({ key: w.id, kind: 'workspace', label: w.name, detail: 'workspace', terms: '', workspaceId: w.id, clicks: 0, last: 0 });
  for (const p of s.scratchpads) {
    if (p.content.trim()) docs.push({ key: p.id, kind: 'note', label: p.content.trim().split('\n')[0]!.slice(0, 60), detail: 'nota', terms: p.content.slice(0, 5000), clicks: 0, last: p.updatedAt });
  }
  for (const n of s.inboxItems) docs.push({ key: n.id, kind: 'inbox', label: n.title, detail: 'inbox', terms: n.url, url: n.url, clicks: 0, last: n.createdAt });
  return docs;
}

function frecency(d: Doc, now: number): number {
  const age = (now - d.last) / 86_400_000;
  return 1 + Math.log1p(d.clicks) * 0.5 + (d.last ? (age < 1 ? 0.5 : age < 7 ? 0.25 : 0) : 0);
}

function matchScore(d: Doc, tokens: string[]): number {
  const label = words(d.label);
  const terms = words(d.terms);
  const all = fold(`${d.label} ${d.terms}`);
  let total = 0;
  for (const t of tokens) {
    if (label.some((w) => w === t)) total += 12;
    else if (label.some((w) => w.startsWith(t))) total += 10;
    else if (terms.some((w) => w.startsWith(t))) total += 7;
    else if (all.includes(t)) total += 4;
    else return 0;
  }
  return total;
}

export function search(docs: Doc[], query: string, limit = 30, now = Date.now()): Doc[] {
  const tokens = words(query);
  if (!tokens.length && query.trim()) return [];
  if (!tokens.length) {
    return [...docs].sort((a, b) => frecency(b, now) - frecency(a, now)).slice(0, limit);
  }
  const hits = docs
    .map((d) => ({ d, score: matchScore(d, tokens) * frecency(d, now) * (d.kind === 'app' ? 1.02 : 1) }))
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((h) => h.d);
  if (hits.length || query.trim().length < 3) return hits.slice(0, limit);
  return new Fuse(docs, { keys: ['label', 'terms'], threshold: 0.35, ignoreLocation: true }).search(query, { limit }).map((r) => r.item);
}
