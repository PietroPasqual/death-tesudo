import { describe, expect, it } from 'vitest';
import { plateState } from '../src/lib/plate';
import { buildSnapshot } from '../src/lib/templates';

const day = 86_400_000;
const now = 100 * day;
const settings = (extra: object) => ({ ...buildSnapshot([]).settings, ...extra });
const off = { status: 'off', file: '' };

describe('plateState', () => {
  it('says when there is no backup yet', () => {
    expect(plateState(settings({}), off, now)).toEqual({ tone: 'idle', detail: 'nenhum backup ainda', action: false });
  });
  it('counts days since the last backup', () => {
    expect(plateState(settings({ lastBackupAt: now - 3 * day }), off, now)).toMatchObject({ tone: 'ok', detail: 'backup há 3 dias' });
    expect(plateState(settings({ lastBackupAt: now - 100 }), off, now).detail).toBe('backup hoje');
    expect(plateState(settings({ lastBackupAt: now - day }), off, now).detail).toBe('backup há 1 dia');
  });
  it('asks for a backup after N days with changes', () => {
    const s = settings({ lastBackupAt: now - 20 * day, lastChangeAt: now - day });
    expect(plateState(s, off, now)).toEqual({ tone: 'warn', detail: 'mudanças sem backup há 20 dias', action: true });
  });
  it('shows the linked vault and flags trouble', () => {
    expect(plateState(settings({}), { status: 'ready', file: 'hub.json' }, now)).toMatchObject({ tone: 'ok', detail: 'Vault: hub.json' });
    expect(plateState(settings({}), { status: 'conflict', file: 'hub.json' }, now)).toEqual({ tone: 'warn', detail: 'o Vault hub.json precisa de atenção', action: true });
  });
});
