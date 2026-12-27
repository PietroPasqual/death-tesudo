import type { HubSnapshot } from '../lib/model';

export interface ImportReport { workspaces: number; groups: number; items: number; skipped: string[] }

export interface StorageAdapter {
  readonly name: 'indexeddb' | 'file-vault';
  loadSnapshot(): Promise<HubSnapshot | null>;
  saveSnapshot(next: HubSnapshot, previous: HubSnapshot | null): Promise<void>;
  exportJSON(options: { includeAssets: boolean }): Promise<Blob>;
  importJSON(raw: unknown, mode: 'merge' | 'replace'): Promise<ImportReport>;
  getStorageUsage(): Promise<{ bytes: number; persistent: boolean }>;
}
