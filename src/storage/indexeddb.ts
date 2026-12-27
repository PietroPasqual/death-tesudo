import { TABLES, type HubSnapshot } from '../lib/model';
import type { ImportReport, StorageAdapter } from './adapter';
import { HubDB } from './db';

function changedFields<T extends object>(before: T, after: T): Partial<T> {
  const keys = Object.keys({ ...before, ...after }) as (keyof T)[];
  return Object.fromEntries(keys.filter((k) => before[k] !== after[k]).map((k) => [k, after[k]])) as Partial<T>;
}

export class IndexedDBAdapter implements StorageAdapter {
  readonly name = 'indexeddb' as const;
  private queue: Promise<unknown> = Promise.resolve();
  onSaved: () => void = () => {};

  constructor(readonly db = new HubDB()) {}

  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = this.queue.then(job, job);
    this.queue = run.catch(() => {});
    return run;
  }

  loadSnapshot(): Promise<HubSnapshot | null> {
    return this.enqueue(() => this.readDisk());
  }

  private async readDisk(): Promise<HubSnapshot | null> {
    return this.db.transaction('r', this.db.tables, async () => {
        const settings = await this.db.settings.get('singleton');
        if (!settings) return null;
        const entries = await Promise.all(TABLES.map(async (t) => [t, await this.db.table(t).toArray()] as const));
        return { settings, ...Object.fromEntries(entries) } as HubSnapshot;
      });
  }

  /**
   * Grava só a diferença entre `previous` (o que estava na tela quando a edição
   * foi feita) e `next`. Sem `previous`, substitui o banco inteiro.
   */
  saveSnapshot(next: HubSnapshot, previous: HubSnapshot | null): Promise<void> {
    return this.enqueue(async () => {
      await this.db.transaction('rw', this.db.tables, async () => {
        if (next.settings !== previous?.settings) {
          const disk = previous && (await this.db.settings.get('singleton'));
          await this.db.settings.put(disk ? { ...disk, ...changedFields(previous.settings, next.settings) } : next.settings);
        }
        for (const table of TABLES) {
          if (previous && next[table] === previous[table]) continue;
          const before = new Map<string, unknown>((previous?.[table] ?? []).map((r) => [r.id, r]));
          const changed = next[table].filter((r) => before.get(r.id) !== r);
          for (const r of next[table]) before.delete(r.id);
          // sem estado anterior = substituição completa
          if (!previous) await this.db.table(table).clear();
          else if (before.size) await this.db.table(table).bulkDelete([...before.keys()]);
          if (changed.length) await this.db.table(table).bulkPut(changed);
        }
      });
      this.onSaved();
    });
  }

  replaceSnapshot(next: HubSnapshot): Promise<void> {
    return this.saveSnapshot(next, null);
  }

  async exportJSON(options: { includeAssets: boolean }): Promise<Blob> {
    const { serializeSnapshot } = await import('./serialize');
    const snapshot = await this.loadSnapshot();
    if (!snapshot) throw new Error('Não há dados para exportar.');
    return new Blob([await serializeSnapshot(snapshot, options)], { type: 'application/json' });
  }

  async importJSON(raw: unknown, mode: 'merge' | 'replace'): Promise<ImportReport> {
    const { parseBackup, mergeSnapshots } = await import('./serialize');
    const { snapshot, report } = parseBackup(raw);
    const current = await this.loadSnapshot();
    if (mode === 'replace' || !current) {
      await this.replaceSnapshot({ ...snapshot, settings: { ...snapshot.settings, lastBackupAt: Date.now() } });
      return report;
    }
    const merged = mergeSnapshots(current, snapshot);
    await this.saveSnapshot(merged.snapshot, current);
    return { ...merged.report, skipped: [...report.skipped, ...merged.report.skipped] };
  }

  async getStorageUsage() {
    const estimate = await navigator.storage?.estimate?.();
    const persistent = (await navigator.storage?.persisted?.()) ?? false;
    return { bytes: estimate?.usage ?? 0, persistent };
  }

  async getMeta<T>(key: string): Promise<T | undefined> {
    return (await this.db.meta.get(key))?.value as T | undefined;
  }
  async setMeta(key: string, value: unknown): Promise<void> {
    if (value === undefined) await this.db.meta.delete(key);
    else await this.db.meta.put({ key, value });
  }
}
