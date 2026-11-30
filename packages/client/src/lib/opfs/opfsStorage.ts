/**
 * Origin Private File System (OPFS) helper with Web Locks multi-tab coordination.
 *
 * Ideal for storing large offline binary blobs (media, models, archives) outside
 * IndexedDB, using asynchronous non-blocking I/O.
 */

const OPFS_LOCK_PREFIX = 'bp_opfs_lock:';

function sanitizeFileName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed || trimmed.includes('/') || trimmed.includes('\\') || trimmed === '.' || trimmed === '..') {
    throw new Error(`Invalid OPFS filename: "${name}"`);
  }
  return trimmed;
}

async function withOpfsLock<T>(
  name: string,
  mode: 'shared' | 'exclusive',
  fn: () => Promise<T>
): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request(`${OPFS_LOCK_PREFIX}${name}`, { mode }, fn);
  }
  return fn();
}

export class OpfsStorage {
  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.storage?.getDirectory === 'function';
  }

  private async getRoot(): Promise<FileSystemDirectoryHandle> {
    if (!this.isSupported()) {
      throw new Error('Origin Private File System (OPFS) is not supported in this environment.');
    }
    return navigator.storage.getDirectory();
  }

  public async writeFile(name: string, data: Blob | BufferSource | string): Promise<void> {
    const safeName = sanitizeFileName(name);
    await withOpfsLock(safeName, 'exclusive', async () => {
      const root = await this.getRoot();
      const handle = await root.getFileHandle(safeName, { create: true });
      const writable = await handle.createWritable();
      try {
        await writable.write(data);
      } finally {
        await writable.close();
      }
    });
  }

  public async readFile(name: string): Promise<Uint8Array | null> {
    const safeName = sanitizeFileName(name);
    return withOpfsLock(safeName, 'shared', async () => {
      const root = await this.getRoot();
      try {
        const handle = await root.getFileHandle(safeName, { create: false });
        const file = await handle.getFile();
        const buf = await file.arrayBuffer();
        return new Uint8Array(buf);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'NotFoundError') {
          return null;
        }
        throw err;
      }
    });
  }

  public async readText(name: string): Promise<string | null> {
    const bytes = await this.readFile(name);
    if (!bytes) return null;
    return new TextDecoder().decode(bytes);
  }

  public async exists(name: string): Promise<boolean> {
    const safeName = sanitizeFileName(name);
    const root = await this.getRoot();
    try {
      await root.getFileHandle(safeName, { create: false });
      return true;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotFoundError') {
        return false;
      }
      throw err;
    }
  }

  public async deleteFile(name: string): Promise<boolean> {
    const safeName = sanitizeFileName(name);
    return withOpfsLock(safeName, 'exclusive', async () => {
      const root = await this.getRoot();
      try {
        await root.removeEntry(safeName);
        return true;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'NotFoundError') {
          return false;
        }
        throw err;
      }
    });
  }

  public async listFiles(): Promise<string[]> {
    const root = await this.getRoot();
    const names: string[] = [];
    const entries = (root as unknown as { keys?: () => AsyncIterable<string> }).keys;
    if (typeof entries === 'function') {
      for await (const key of entries.call(root)) {
        names.push(key);
      }
    }
    return names.sort();
  }
}

export const opfsStorage = new OpfsStorage();
