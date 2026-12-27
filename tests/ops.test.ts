import { describe, expect, it } from 'vitest';
import * as ops from '../src/lib/ops';
import { effectiveTheme, defaultTheme } from '../src/lib/model';
import { buildSnapshot } from '../src/lib/templates';

const base = () => buildSnapshot(['dev']);

describe('ops', () => {
  it('keeps the dock in board order whatever order the database returns', () => {
    const s = buildSnapshot(['dev', 'study', 'personal']);
    const shuffled = { ...s, items: [...s.items].reverse(), groups: [...s.groups].reverse(), workspaces: [...s.workspaces].reverse() };
    expect(ops.dockOf(shuffled).map((i) => i.title)).toEqual(['GitHub', 'YouTube', 'Gmail']);
  });
  it('never removes the last workspace', () => {
    const s = base();
    expect(ops.removeWorkspace(s, s.workspaces[0]!.id)).toBe(s);
  });
  it('keeps each workspace color when others move or leave, and gives new ones a free color', () => {
    const s = buildSnapshot(['dev', 'study', 'personal']);
    const colors = (x: typeof s) => Object.fromEntries(x.workspaces.map((w) => [w.name, ops.tabColor(w)]));
    const before = colors(s);
    expect(new Set(Object.values(before)).size).toBe(3);
    const [first, second] = ops.sortedWorkspaces(s);
    expect(colors(ops.moveWorkspace(s, first!.id, 1))).toEqual(before);
    const { [second!.name]: _gone, ...rest } = before;
    expect(colors(ops.removeWorkspace(s, second!.id))).toEqual(rest);
    const { snapshot, id } = ops.addWorkspace(ops.moveWorkspace(s, first!.id, 1), 'Casa');
    expect(Object.values(before)).not.toContain(ops.tabColor(snapshot.workspaces.find((w) => w.id === id)!));
  });
  it('undo restores a group and its tiles in place', () => {
    const s = base();
    const group = ops.groupsOf(s, s.workspaces[0]!.id)[0]!;
    const before = ops.itemsOf(s, group.id);
    const removal = ops.removeGroup(s, group.id)!;
    const restored = removal.restore(removal.snapshot);
    expect(ops.groupsOf(restored, group.workspaceId)[0]).toBe(group);
    expect(ops.itemsOf(restored, group.id)).toEqual(before);
  });
  it('moves tiles within and across groups', () => {
    const s = base();
    const [g1, g2] = ops.groupsOf(s, s.workspaces[0]!.id);
    const [a, b] = ops.itemsOf(s, g1!.id);
    expect(ops.itemsOf(ops.moveItem(s, a!.id, g1!.id, b!.id), g1!.id)[1]!.id).toBe(a!.id);
    expect(ops.itemsOf(ops.moveItem(s, b!.id, g1!.id, a!.id), g1!.id)[0]!.id).toBe(b!.id);
    expect(ops.itemsOf(ops.moveItem(s, a!.id, g2!.id), g2!.id).at(-1)!.id).toBe(a!.id);
  });
  it('only counts opens when frecency is enabled', () => {
    const s = base();
    const id = s.items[0]!.id;
    expect(ops.recordOpen(s, id).items[0]!.clickCount).toBe(1);
    const off = { ...s, settings: { ...s.settings, behavior: { ...s.settings.behavior, trackFrecency: false } } };
    expect(ops.recordOpen(off, id)).toBe(off);
  });
  it('workspace theme overrides only what it defines', () => {
    const t = effectiveTheme(defaultTheme(), { accent: '#ff0000' });
    expect(t.accent).toBe('#ff0000');
    expect(t.preset).toBe('gaveta');
  });
});
