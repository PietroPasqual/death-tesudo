import { describe, expect, it } from 'vitest';
import { applyBookmarks, parseBookmarks } from '../src/lib/bookmarks';
import { buildDocs, search } from '../src/lib/search';
import { buildSnapshot } from '../src/lib/templates';
import { contrast, onAccent } from '../src/features/theming/apply';
import { readFileSync } from 'node:fs';

describe('search', () => {
  const s = buildSnapshot(['dev']);
  it('"gh pr" puts the GitHub PRs sub-route first', () => {
    const [first] = search(buildDocs(s), 'gh pr');
    expect(first).toMatchObject({ kind: 'sub', url: 'https://github.com/pulls' });
  });
  it('ranks the more used item higher', () => {
    const used = { ...s, items: s.items.map((i) => (i.title === 'npm' ? { ...i, clickCount: 30, lastOpenedAt: Date.now() } : i)) };
    expect(search(buildDocs(used), '').at(0)!.label).toBe('npm');
  });
  it('finds environments, tags and typos', () => {
    expect(search(buildDocs(s), 'staging')[0]!.kind).toBe('env');
    expect(search(buildDocs(s), 'docs').some((d) => d.label === 'MDN')).toBe(true);
    expect(search(buildDocs(s), 'vercle')[0]!.label).toBe('Vercel');
    expect(search(buildDocs(s), 'zzzzqqq')).toEqual([]);
  });
});

describe('bookmarks', () => {
  const html = `<!DOCTYPE NETSCAPE-Bookmark-file-1><DL><p>
    <DT><H3>Barra</H3><DL><p>
      <DT><A HREF="https://a.com/?x=1&amp;y=2" ADD_DATE="1">A &amp; B</A>
      <DT><H3>Sub</H3><DL><p><DT><A HREF="http://b.com">B</A></DL><p>
      <DT><A HREF="javascript:alert(1)">mau</A>
    </DL><p>
    <DT><A HREF="https://solto.com">Solto</A>
  </DL><p>`;
  it('turns folders into groups and drops unsafe URLs', () => {
    const { entries, skipped } = parseBookmarks(html);
    expect(skipped).toBe(1);
    expect(entries.map((e) => [e.folder, e.title])).toEqual([['Barra', 'A & B'], ['Barra / Sub', 'B'], ['Favoritos', 'Solto']]);
    expect(entries[0]!.url).toBe('https://a.com/?x=1&y=2');
    const s = buildSnapshot([]);
    const next = applyBookmarks(s, s.workspaces[0]!.id, entries);
    expect(next.items).toHaveLength(3);
    expect(next.groups.map((g) => g.name)).toEqual(['Favoritos', 'Barra', 'Barra / Sub']);
  });
});

describe('contrast (WCAG AA)', () => {
  const css = readFileSync('src/styles.css', 'utf8');
  const presets = [...css.matchAll(/\[data-preset='(\w+)'\] \{ ([^}]*--s0[^}]*)\}/g)];
  it('text and muted text pass 4.5:1 on every surface of every preset', () => {
    expect(presets).toHaveLength(6);
    for (const [, name, body] of presets) {
      const v = Object.fromEntries([...body!.matchAll(/--(\w+):(#\w{6})/g)].map((m) => [m[1], m[2]!]));
      for (const fg of ['text', 'muted']) for (const bg of ['s0', 's1', 's2', 's3']) {
        expect(contrast(v[fg]!, v[bg]!), `${name} ${fg}/${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it('field borders pass 3:1 on the field background', () => {
    for (const [, name, body] of presets) {
      const v = Object.fromEntries([...body!.matchAll(/--([\w-]+):(#\w{6})/g)].map((m) => [m[1], m[2]!]));
      for (const bg of ['s0', 's1']) expect(contrast(v['line-field']!, v[bg]!), `${name} ${bg}`).toBeGreaterThanOrEqual(3);
    }
  });
  it('the Gaveta status colors and accent are readable on cards', () => {
    for (const c of ['#d0a85c', '#8dc3a0', '#e8a15a']) for (const bg of ['#161c1d', '#222b2c']) expect(contrast(c, bg)).toBeGreaterThanOrEqual(4.5);
    for (const c of ['#2b6645', '#8a4b0b']) for (const bg of ['#ffffff', '#fdf9f1']) expect(contrast(c, bg)).toBeGreaterThanOrEqual(4.5);
  });
  it('on-accent is readable for any accent', () => {
    for (const c of ['#000000', '#ffffff', '#777777', '#7c9cff', '#ff0000', '#1a7f37']) expect(contrast(c, onAccent(c))).toBeGreaterThanOrEqual(4.5);
  });
});
