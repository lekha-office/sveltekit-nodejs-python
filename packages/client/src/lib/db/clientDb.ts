import Dexie, { type Table } from 'dexie';
import type { NoteItem, SyncMutation } from '@boilerplate/shared-lib';

export interface OfflineCacheEntry<T = unknown> {
  key: string;
  data: T;
  updatedAt: number;
}

export class AppClientDatabase extends Dexie {
  notes!: Table<NoteItem, string>;
  syncQueue!: Table<SyncMutation, number>;
  cacheEntries!: Table<OfflineCacheEntry, string>;

  constructor() {
    super('SvelteKitPwaBoilerplateDB');
    this.version(1).stores({
      notes: 'id, userId, updatedAt, completed',
      syncQueue: '++id, mutationId, type, entityId, timestamp',
      cacheEntries: 'key, updatedAt',
    });
  }
}

export const clientDb = new AppClientDatabase();
