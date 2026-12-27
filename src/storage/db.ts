import Dexie, { type Table } from 'dexie';
import type { Asset, Group, InboxItem, Item, Scratchpad, SearchEngine, Settings, Workspace } from '../lib/model';

export class HubDB extends Dexie {
  settings!: Table<Settings, string>;
  workspaces!: Table<Workspace, string>;
  groups!: Table<Group, string>;
  items!: Table<Item, string>;
  inboxItems!: Table<InboxItem, string>;
  scratchpads!: Table<Scratchpad, string>;
  searchEngines!: Table<SearchEngine, string>;
  assets!: Table<Asset, string>;
  /** Estado do dispositivo (ex.: handle do Vault). Nunca entra em backup. */
  meta!: Table<{ key: string; value: unknown }, string>;

  constructor(name = 'hub') {
    super(name);
    // Migrations: nunca edite uma versão publicada; acrescente this.version(n+1).
    this.version(1).stores({
      settings: 'id',
      workspaces: 'id, slug, sortOrder',
      groups: 'id, workspaceId, [workspaceId+sortOrder]',
      items: 'id, workspaceId, groupId, isDockPinned, [workspaceId+sortOrder], *tags',
      inboxItems: 'id, createdAt',
      scratchpads: 'id, workspaceId, updatedAt',
      searchEngines: 'id, &prefix',
      assets: 'id, kind',
      meta: 'key',
    });
  }
}
