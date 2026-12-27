import { TABLES, type HubSnapshot } from '../lib/model';
import type { ImportReport, StorageAdapter } from './adapter';
import { HubDB } from './db';

export class IndexedDBAdapter implements StorageAdapter {
  readonly name = 'indexeddb' as const;
  /** Último estado conhecido em disco; só o que mudou em relação a ele é gravado. */
  private last: HubSnapshot | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  onSaved: () => void = () => {};

  constructor(readonly db = new HubDB()) {}

  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = this.queue.then(job, job);
    this.queue = run.catch(() => {});
    return run;
  }

  /** Lê o disco e passa a comparar as próximas gravações com este estado. */
  loadSnapshot(): Promise<HubSnapshot | null> {
    return this.enqueue(async () => (this.last = await this.readDisk()));
  }

  /** Leitura sem efeito colateral (exportação): não muda a base de comparação. */
  readSnapshot(): Promise<HubSnapshot | null> {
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

  saveSnapshot(next: HubSnapshot): Promise<void> {
    const previous = this.last;
    this.last = next;
    return this.enqueue(async () => {
      await this.db.transaction('rw', this.db.tables, async () => {
        if (next.settings !== previous?.settings) await this.db.settings.put(next.settings);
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

  /** Substitui todo o banco, ignorando o estado conhecido. */
  replaceSnapshot(next: HubSnapshot): Promise<void> {
    this.last = null;
    return this.saveSnapshot(next);
  }

  async exportJSON(options: { includeAssets: boolean }): Promise<Blob> {
    const { serializeSnapshot } = await import('./serialize');
    const snapshot = await this.readSnapshot();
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
    await this.saveSnapshot(merged.snapshot);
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
