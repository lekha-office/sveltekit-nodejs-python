import crypto from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import type { NoteItem, SyncMutation } from '@boilerplate/shared-lib';
import type { DrizzleDB } from '../db/index.js';
import { notes, type NoteRow } from '../db/schema.js';

function toNoteItem(row: NoteRow): NoteItem {
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    content: row.content,
    completed: Boolean(row.completed),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class NotesRepository {
  constructor(private readonly db: DrizzleDB) {}

  public listByUser(userId: string): NoteItem[] {
    const rows = this.db
      .select()
      .from(notes)
      .where(eq(notes.userId, userId))
      .orderBy(desc(notes.updatedAt))
      .all();
    return rows.map(toNoteItem);
  }

  public findByIdAndUser(id: string, userId: string): NoteItem | undefined {
    const row = this.db
      .select()
      .from(notes)
      .where(and(eq(notes.id, id), eq(notes.userId, userId)))
      .get();
    return row ? toNoteItem(row) : undefined;
  }

  public upsert(input: {
    id?: string;
    userId: string;
    title: string;
    content: string;
    completed?: boolean;
    updatedAt?: string;
  }): NoteItem {
    const now = input.updatedAt || new Date().toISOString();
    const id = input.id || crypto.randomUUID();
    const existing = this.findByIdAndUser(id, input.userId);

    if (existing) {
      this.db
        .update(notes)
        .set({
          title: input.title,
          content: input.content,
          completed: Boolean(input.completed ?? existing.completed),
          updatedAt: now,
        })
        .where(and(eq(notes.id, id), eq(notes.userId, input.userId)))
        .run();
      return {
        ...existing,
        title: input.title,
        content: input.content,
        completed: Boolean(input.completed ?? existing.completed),
        updatedAt: now,
      };
    }

    this.db
      .insert(notes)
      .values({
        id,
        userId: input.userId,
        title: input.title,
        content: input.content,
        completed: Boolean(input.completed ?? false),
        createdAt: now,
        updatedAt: now,
      })
      .run();

    return {
      id,
      userId: input.userId,
      title: input.title,
      content: input.content,
      completed: Boolean(input.completed ?? false),
      createdAt: now,
      updatedAt: now,
    };
  }

  public delete(id: string, userId: string): boolean {
    const result = this.db
      .delete(notes)
      .where(and(eq(notes.id, id), eq(notes.userId, userId)))
      .run();
    return result.changes > 0;
  }

  public applySyncBatch(userId: string, mutations: SyncMutation[]): { applied: number } {
    let applied = 0;
    this.db.transaction(() => {
      for (const mut of mutations) {
        if (mut.type === 'upsert_note' && mut.payload) {
          this.upsert({
            id: mut.entityId,
            userId,
            title: mut.payload.title ?? 'Untitled Note',
            content: mut.payload.content ?? '',
            completed: mut.payload.completed ?? false,
            updatedAt: mut.payload.updatedAt || mut.timestamp,
          });
          applied++;
        } else if (mut.type === 'delete_note') {
          this.delete(mut.entityId, userId);
          applied++;
        }
      }
    });
    return { applied };
  }
}
