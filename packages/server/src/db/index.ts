import Database, { type Database as SqliteDatabase } from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import * as schema from './schema.js';

export type DrizzleDB = BetterSQLite3Database<typeof schema>;

export interface DatabaseClient {
  db: DrizzleDB;
  sqlite: SqliteDatabase;
  close: () => void;
  flush: () => void;
}

export interface DatabaseOptions {
  databaseUrl: string;
  busyTimeoutMs?: number;
  synchronous?: string;
}

/**
 * Creates a Drizzle + better-sqlite3 client with WAL mode, integrity check,
 * and versioned schema migrations. Stateless factory: caller owns lifecycle.
 */
export function createDatabaseClient(options: DatabaseOptions): DatabaseClient {
  const dbDir = path.dirname(options.databaseUrl);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  const busyTimeout = options.busyTimeoutMs ?? 15_000;
  const synchronous = options.synchronous ?? 'FULL';

  const sqlite = new Database(options.databaseUrl, { timeout: busyTimeout });
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma(`busy_timeout = ${busyTimeout}`);
  sqlite.pragma(`synchronous = ${synchronous}`);
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('temp_store = MEMORY');

  const integrity = sqlite.pragma('integrity_check') as Array<{ integrity_check: string }>;
  if (!integrity[0] || integrity[0].integrity_check !== 'ok') {
    throw new Error(`[Database] SQLite integrity check failed: ${JSON.stringify(integrity)}`);
  }

  runMigrations(sqlite);

  const db = drizzle(sqlite, { schema });

  return {
    db,
    sqlite,
    flush: () => {
      try {
        sqlite.pragma('wal_checkpoint(TRUNCATE)');
      } catch {
        // Ignore checkpoint error during teardown
      }
    },
    close: () => {
      try {
        sqlite.pragma('wal_checkpoint(TRUNCATE)');
      } catch {
        // Ignore
      }
      sqlite.close();
    },
  };
}

function runMigrations(sqlite: SqliteDatabase): void {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const v1 = sqlite
    .prepare('SELECT version FROM schema_migrations WHERE version = 1')
    .get() as { version: number } | undefined;

  if (!v1) {
    const migrateV1 = sqlite.transaction(() => {
      sqlite.exec(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          display_name TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'user',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS notes (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          content TEXT NOT NULL DEFAULT '',
          completed INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_notes_user_updated
          ON notes(user_id, updated_at DESC);

        INSERT OR IGNORE INTO schema_migrations (version, applied_at)
        VALUES (1, datetime('now'));
      `);
    });
    migrateV1();
  }
}
