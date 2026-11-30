import { sanitizeText, type ApiResponse, type NoteItem, type SyncMutation } from '@boilerplate/shared-lib';
import { authFetch } from '$lib/api/authFetch.js';
import { safeAuthFetch } from '$lib/api/safeApi.js';
import { clientDb } from '$lib/db/clientDb.js';
import { pwaService } from '$lib/services/pwa.svelte.js';
import { authCtrl } from '$lib/controllers/AuthCtrl.svelte.js';
import { errorCtrl } from '$lib/controllers/ErrorCtrl.svelte.js';
import { formatHttpError } from '$lib/utils/errorFormatter.js';

export class NotesCtrl {
  public notes = $state<NoteItem[]>([]);
  public pendingSyncCount = $state<number>(0);
  public loading = $state<boolean>(false);
  public syncing = $state<boolean>(false);
  public lastSyncedAt = $state<string | null>(null);
  public statusMessage = $state<string | null>(null);

  private _initialized = false;

  public init(): void {
    if (typeof window === 'undefined' || this._initialized) return;
    this._initialized = true;

    window.addEventListener('online', () => {
      void this.flushSyncQueue();
    });
  }

  private getCurrentUserId(): string {
    return authCtrl.user?.id || 'local-guest';
  }

  public async refreshPendingCount(): Promise<void> {
    try {
      this.pendingSyncCount = await clientDb.syncQueue.count();
    } catch {
      this.pendingSyncCount = 0;
    }
  }

  /**
   * Offline-First Read:
   * 1. Immediately hydrate from IndexedDB so UI renders with zero network wait.
   * 2. If online & authenticated, revalidate from server and merge/update local DB.
   */
  public async loadNotes(): Promise<void> {
    this.loading = true;
    const userId = this.getCurrentUserId();

    try {
      const local = await clientDb.notes.where('userId').equals(userId).toArray();
      local.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      this.notes = local;
      await this.refreshPendingCount();
    } catch {
      // Ignore IndexedDB unavailability
    } finally {
      this.loading = false;
    }

    if (pwaService.isOnline && authCtrl.isAuthenticated) {
      await this.flushSyncQueue();
      await this.fetchRemoteNotes();
    }
  }

  private async fetchRemoteNotes(): Promise<void> {
    try {
      const result = await safeAuthFetch<{ notes: NoteItem[] }>('/api/notes');
      if (!result.ok || !result.data) {
        if (result.status >= 500) {
          errorCtrl.push(formatHttpError(result.status, result.error ?? undefined).summary, 'network');
        }
        return;
      }

      const userId = this.getCurrentUserId();
      const pending = await clientDb.syncQueue.toArray();
      const pendingIds = new Set(pending.map((m) => m.entityId));

      // Preserve any locally-queued optimistic items not yet flushed
      const localOptimistic = this.notes.filter((n) => pendingIds.has(n.id));
      const mergedMap = new Map<string, NoteItem>();
      for (const remoteNote of result.data.notes) {
        mergedMap.set(remoteNote.id, remoteNote);
      }
      for (const opt of localOptimistic) {
        mergedMap.set(opt.id, opt);
      }

      const merged = Array.from(mergedMap.values()).sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt)
      );
      this.notes = merged;

      await clientDb.notes.where('userId').equals(userId).delete();
      if (merged.length > 0) {
        await clientDb.notes.bulkPut(merged);
      }
      this.lastSyncedAt = new Date().toISOString();
    } catch {
      // Offline or transient error: keep local notes
    }
  }

  public async createNote(title: string, content: string): Promise<void> {
    const trimmedTitle = sanitizeText(title, 120);
    if (!trimmedTitle) return;

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const userId = this.getCurrentUserId();

    const newNote: NoteItem = {
      id,
      userId,
      title: trimmedTitle,
      content: sanitizeText(content, 4000),
      completed: false,
      createdAt: now,
      updatedAt: now,
      pendingSync: true,
    };

    // Optimistic local write
    this.notes = [newNote, ...this.notes];
    await clientDb.notes.put(newNote).catch(() => {});

    await this.enqueueMutation({
      mutationId: crypto.randomUUID(),
      type: 'upsert_note',
      entityId: id,
      payload: {
        title: newNote.title,
        content: newNote.content,
        completed: false,
        updatedAt: now,
      },
      timestamp: now,
    });

    if (pwaService.isOnline && authCtrl.isAuthenticated) {
      await this.flushSyncQueue();
    }
  }

  public async toggleNote(id: string): Promise<void> {
    const target = this.notes.find((n) => n.id === id);
    if (!target) return;

    const now = new Date().toISOString();
    const updated: NoteItem = {
      ...target,
      completed: !target.completed,
      updatedAt: now,
      pendingSync: true,
    };

    this.notes = this.notes.map((n) => (n.id === id ? updated : n));
    await clientDb.notes.put(updated).catch(() => {});

    await this.enqueueMutation({
      mutationId: crypto.randomUUID(),
      type: 'upsert_note',
      entityId: id,
      payload: {
        title: updated.title,
        content: updated.content,
        completed: updated.completed,
        updatedAt: now,
      },
      timestamp: now,
    });

    if (pwaService.isOnline && authCtrl.isAuthenticated) {
      await this.flushSyncQueue();
    }
  }

  public async deleteNote(id: string): Promise<void> {
    const now = new Date().toISOString();
    this.notes = this.notes.filter((n) => n.id !== id);
    await clientDb.notes.delete(id).catch(() => {});

    await this.enqueueMutation({
      mutationId: crypto.randomUUID(),
      type: 'delete_note',
      entityId: id,
      timestamp: now,
    });

    if (pwaService.isOnline && authCtrl.isAuthenticated) {
      await this.flushSyncQueue();
    }
  }

  private async enqueueMutation(mutation: SyncMutation): Promise<void> {
    try {
      await clientDb.syncQueue.add(mutation);
      await this.refreshPendingCount();
    } catch {
      // Ignore IndexedDB error
    }
  }

  public async flushSyncQueue(): Promise<void> {
    if (this.syncing || !pwaService.isOnline || !authCtrl.isAuthenticated) {
      return;
    }

    const queue = await clientDb.syncQueue.toArray().catch(() => []);
    if (queue.length === 0) {
      await this.refreshPendingCount();
      return;
    }

    this.syncing = true;
    try {
      const res = await authFetch('/api/notes/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mutations: queue }),
      });

      if (res.ok) {
        const json = (await res.json()) as ApiResponse<{ applied: number; notes: NoteItem[] }>;
        if (json.success && json.data) {
          const ids = queue.map((m) => m.id).filter((id): id is number => id !== undefined);
          await clientDb.syncQueue.bulkDelete(ids);
          this.notes = json.data.notes;
          const userId = this.getCurrentUserId();
          await clientDb.notes.where('userId').equals(userId).delete();
          if (json.data.notes.length > 0) {
            await clientDb.notes.bulkPut(json.data.notes);
          }
          this.lastSyncedAt = new Date().toISOString();
          this.statusMessage = `Synced ${json.data.applied} offline change(s)`;
        }
      }
    } catch {
      // Retain queue on network/5xx error without burning data
    } finally {
      this.syncing = false;
      await this.refreshPendingCount();
    }
  }
}

export const notesCtrl = new NotesCtrl();
