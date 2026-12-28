import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { newItem } from '../src/lib/model';
import { buildSnapshot } from '../src/lib/templates';
import * as ops from '../src/lib/ops';
import { decryptText, encryptText, isEncrypted } from '../src/storage/crypto-backup';
import { assetsInUse, dropUnusedAssets } from '../src/lib/ops';
import { HubDB } from '../src/storage/db';
import { IndexedDBAdapter } from '../src/storage/indexeddb';
import { mergeSnapshots, parseBackup, serializeSnapshot } from '../src/storage/serialize';

let n = 0;
const open = (name = `t${n++}`) => new IndexedDBAdapter(new HubDB(name));
const byId = <T extends { id: string }>(l: T[]) => [...l].sort((a, b) => a.id.localeCompare(b.id));

describe('IndexedDBAdapter', () => {
  it('returns null on first run and round-trips a snapshot', async () => {
    const a = open();
    expect(await a.loadSnapshot()).toBeNull();
    const s = buildSnapshot(['dev']);
    await a.saveSnapshot(s, null);
    expect(byId((await a.loadSnapshot())!.items)).toEqual(byId(s.items));
  });

  it('does not wipe records written by another tab', async () => {
    const name = 'shared';
    const s = buildSnapshot(['dev']);
    const a = open(name);
    await a.saveSnapshot(s, null);
    const b = open(name);
    const sa = (await a.loadSnapshot())!;
    const sb = (await b.loadSnapshot())!;
    const [first, second] = sa.items;
    await a.saveSnapshot({ ...sa, items: ops.patch(sa.items, first!.id, { title: 'A' }) }, sa);
    await b.saveSnapshot({ ...sb, items: ops.patch(sb.items, second!.id, { title: 'B' }) }, sb);
    const final = (await a.loadSnapshot())!;
    expect(final.items.find((i) => i.id === first!.id)!.title).toBe('A');
    expect(final.items.find((i) => i.id === second!.id)!.title).toBe('B');
  });

  it('a read the screen has not adopted yet does not delete what another tab added', async () => {
    const name = 'stale';
    const a = open(name);
    await a.saveSnapshot(buildSnapshot(['dev']), null);
    const onScreen = (await a.loadSnapshot())!;
    const b = open(name);
    const theirs = (await b.loadSnapshot())!;
    const extra = newItem({ workspaceId: theirs.items[0]!.workspaceId, groupId: theirs.items[0]!.groupId, title: 'z', url: 'https://z.com/', sortOrder: 99 });
    await b.saveSnapshot({ ...theirs, items: [...theirs.items, extra] }, theirs);
    await a.loadSnapshot();
    await a.saveSnapshot({ ...onScreen, items: ops.patch(onScreen.items, onScreen.items[0]!.id, { title: 'x' }) }, onScreen);
    expect((await a.loadSnapshot())!.items.some((i) => i.id === extra.id)).toBe(true);
  });

  it('a stale tab only writes the settings fields it changed', async () => {
    const name = 'settings';
    const a = open(name);
    await a.saveSnapshot(buildSnapshot(['dev']), null);
    const b = open(name);
    const sa = (await a.loadSnapshot())!;
    const sb = (await b.loadSnapshot())!;
    await b.saveSnapshot({ ...sb, settings: { ...sb.settings, checklist: [{ id: '1', text: 'dois', done: false }] } }, sb);
    await a.saveSnapshot({ ...sa, settings: { ...sa.settings, lastChangeAt: 123 } }, sa);
    const final = (await a.loadSnapshot())!.settings;
    expect(final.checklist).toHaveLength(1);
    expect(final.lastChangeAt).toBe(123);
  });

  it('an export does not make the next save delete what another tab added', async () => {
    const name = 'export-race';
    const s = buildSnapshot(['dev']);
    const a = open(name);
    await a.saveSnapshot(s, null);
    const mine = (await a.loadSnapshot())!;
    const b = open(name);
    const theirs = (await b.loadSnapshot())!;
    const extra = newItem({ workspaceId: theirs.workspaces[0]!.id, groupId: theirs.groups[0]!.id, title: 'novo', url: 'https://n.com/' });
    await b.saveSnapshot({ ...theirs, items: [...theirs.items, extra] }, theirs);
    await a.exportJSON({ includeAssets: false });
    await a.saveSnapshot({ ...mine, items: ops.patch(mine.items, mine.items[0]!.id, { title: 'x' }) }, mine);
    expect((await a.loadSnapshot())!.items.some((i) => i.id === extra.id)).toBe(true);
  });

  it('persists deletions', async () => {
    const a = open();
    await a.saveSnapshot(buildSnapshot(['dev']), null);
    const s = (await a.loadSnapshot())!;
    const removal = ops.removeGroup(s, s.groups[0]!.id)!;
    await a.saveSnapshot(removal.snapshot, s);
    expect((await a.loadSnapshot())!.groups).toHaveLength(s.groups.length - 1);
  });
});

describe('backup', () => {
  it('exports with schemaVersion and restores everything, including blobs', async () => {
    const s = buildSnapshot(['dev', 'study']);
    s.assets.push({ id: 'a1', kind: 'icon', blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }) });
    s.items[0]!.iconAssetId = 'a1';
    s.assets.push({ id: 'sobra', kind: 'icon', blob: new Blob(['x'], { type: 'image/png' }) });
    const json = await serializeSnapshot(s, { includeAssets: true });
    expect(JSON.parse(json).assets).toHaveLength(1);
    expect(JSON.parse(json).schemaVersion).toBe(3);
    const { snapshot, report } = parseBackup(json);
    expect(report.skipped).toEqual([]);
    expect(snapshot.items).toEqual(s.items);
    expect(snapshot.settings).toEqual(s.settings);
    expect(new Uint8Array(await snapshot.assets[0]!.blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('drops orphan and unsafe tiles instead of failing', async () => {
    const s = buildSnapshot([]);
    const ws = s.workspaces[0]!.id;
    s.items.push(newItem({ workspaceId: ws, groupId: 'nope', title: 'órfão', url: 'https://a.com/' }));
    s.items.push(newItem({ workspaceId: ws, groupId: s.groups[0]!.id, title: 'mau', url: 'javascript:alert(1)' }));
    const { snapshot, report } = parseBackup(await serializeSnapshot(s, { includeAssets: false }));
    expect(snapshot.items).toHaveLength(0);
    expect(report.skipped).toHaveLength(2);
  });

  it('keeps the workspace color and ignores one it does not know', async () => {
    const s = buildSnapshot(['dev', 'study']);
    const raw = JSON.parse(await serializeSnapshot({ ...s, workspaces: s.workspaces.map((w) => ({ ...w, color: 'rosa' as const })) }, { includeAssets: false }));
    raw.workspaces[1].color = 'neon';
    const { snapshot, report } = parseBackup(raw);
    expect(snapshot.workspaces.map((w) => w.color)).toEqual(['rosa', undefined]);
    expect(report.skipped).toEqual([]);
  });
  it('rejects a file that is not a hub backup', () => {
    expect(() => parseBackup('{"a":1}')).toThrow(/backup/);
  });

  it('merge adds without overwriting', () => {
    const current = buildSnapshot(['dev']);
    const incoming = buildSnapshot(['study']);
    const { snapshot } = mergeSnapshots(current, incoming);
    expect(snapshot.workspaces).toHaveLength(2);
    expect(snapshot.settings).toBe(current.settings);
    expect(mergeSnapshots(snapshot, incoming).report.items).toBe(0);
  });

  it('o backup guarda a escolha de esconder a mesa', async () => {
    const s = buildSnapshot(['dev']);
    s.settings.behavior.showDesk = false;
    const { snapshot } = parseBackup(await serializeSnapshot(s, { includeAssets: false }));
    expect(snapshot.settings.behavior.showDesk).toBe(false);
  });

  it('o backup guarda a personalização e descarta só o valor estragado', async () => {
    const s = buildSnapshot(['dev']);
    const look = { ...s.settings.globalTheme, base: '#5a1f2b', handle: 'knob' as const, metal: 'copper' as const, label: '#fff3d6', lettering: 'hand' as const, material: 'wood' as const, shape: 'round' as const, clock: 'hands' as const, scale: 'large' as const };
    s.settings = { ...s.settings, globalTheme: look, plaque: 'Oficina', looks: [{ id: 'v1', name: 'Vinho', theme: look }], night: { when: 'hours', from: '18:00', to: '07:00', theme: look } };
    s.groups[0] = { ...s.groups[0]!, color: '#234a3a', symbol: 'codigo', material: 'wood', metal: 'copper', label: '#fff3d6', stickers: [{ id: 'a1', kind: 'fita', x: 0.2, y: 0.5, size: 1, angle: -6, text: 'oi' }] };
    s.workspaces[0] = { ...s.workspaces[0]!, color: '#123456', niche: { at: 'top', pieces: [{ id: 'n1', kind: 'gato', x: 0.8, y: 1, size: 1.2, angle: 0, flip: true }] } };
    const text = await serializeSnapshot(s, { includeAssets: false });
    expect(parseBackup(text).snapshot.settings).toEqual(s.settings);
    expect(parseBackup(text).snapshot.groups[0]).toEqual(s.groups[0]);
    expect(parseBackup(text).snapshot.workspaces[0]).toEqual(s.workspaces[0]);
    // Um enfeite que esta versão não conhece sai sozinho.
    expect(parseBackup(text.replace('"kind": "gato"', '"kind": "dragao"')).snapshot.workspaces[0]!.niche).toEqual({ at: 'top', pieces: [] });
    const broken = JSON.parse(text);
    broken.settings.globalTheme.metal = 'ouro';
    expect(parseBackup(JSON.stringify(broken)).snapshot.settings.globalTheme).toMatchObject({ base: '#5a1f2b', handle: 'knob' });
  });

  it('imagem de fundo de um visual guardado não é apagada como sobra', () => {
    const s = buildSnapshot(['dev']);
    const theme = { ...s.settings.globalTheme, wallpaper: { kind: 'image' as const, value: '', assetId: 'fundo', blur: 0, scrim: 0.5 } };
    expect(assetsInUse({ ...s, workspaces: [{ ...s.workspaces[0]!, niche: { at: 'top', pieces: [{ id: 'r', kind: 'retrato', x: 0, y: 0, size: 1, angle: 0, assetId: 'foto' }] } }] }).has('foto')).toBe(true);
    expect(assetsInUse({ ...s, settings: { ...s.settings, night: { when: 'system', from: '18:00', to: '07:00', theme } } }).has('fundo')).toBe(true);
    expect(assetsInUse({ ...s, settings: { ...s.settings, looks: [{ id: 'v1', name: 'Praia', theme }] } }).has('fundo')).toBe(true);
  });

  it('junta as notas do mesmo workspace em vez de esconder uma', () => {
    const pad = (id: string, content: string) => ({ id, workspaceId: null, content, updatedAt: 1 });
    const base = buildSnapshot(['dev']);
    const incoming = { ...base, scratchpads: [pad('b', 'outra')] };
    const { snapshot } = mergeSnapshots({ ...base, scratchpads: [pad('a', 'minha')] }, incoming);
    expect(snapshot.scratchpads).toEqual([pad('a', 'minha\n\noutra')]);
    expect(mergeSnapshots(snapshot, incoming).snapshot.scratchpads).toEqual(snapshot.scratchpads);
  });

  it('remove só as imagens que ninguém usa', () => {
    const base = buildSnapshot(['dev']);
    const asset = (id: string) => ({ id, kind: 'icon' as const, blob: new Blob([id]) });
    const s = { ...base, items: base.items.map((i, n) => (n ? i : { ...i, iconAssetId: 'a' })), assets: [asset('a'), asset('b')] };
    expect(dropUnusedAssets(s).assets.map((a) => a.id)).toEqual(['a']);
    const clean = dropUnusedAssets(s);
    expect(dropUnusedAssets(clean)).toBe(clean);
  });
});

describe('crypto backup', () => {
  it('hides content and only opens with the right password', async () => {
    const enc = await encryptText('{"url":"https://segredo.example"}', 'senha-certa');
    expect(isEncrypted(enc)).toBe(true);
    expect(enc).not.toContain('segredo');
    await expect(decryptText(enc, 'errada')).rejects.toThrow(/Senha/);
    expect(await decryptText(enc, 'senha-certa')).toContain('segredo.example');
  });
});
