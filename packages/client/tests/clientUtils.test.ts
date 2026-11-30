import { describe, it, expect, afterEach, vi } from 'vitest';
import { safeJson, safeAuthFetch, extractErrorMessage } from '../src/lib/api/safeApi.js';
import { OpfsStorage } from '../src/lib/opfs/opfsStorage.js';
import { dataUrlToBlob, downloadService } from '../src/lib/services/downloadService.js';
import { ClientTestTracker } from '../src/lib/testing/clientTestTracker.js';
import { safeWindowFetchPlugin } from '../vite.config.js';

describe('client resilience & OPFS utilities', () => {
  const tracker = new ClientTestTracker();

  afterEach(async () => {
    await tracker.cleanup();
    vi.restoreAllMocks();
  });

  it('safeJson handles valid JSON, empty bodies, and HTML error pages without throwing', async () => {
    const okRes = new Response(JSON.stringify({ hello: 'world' }), { status: 200 });
    expect(await safeJson(okRes)).toEqual({ hello: 'world' });

    const emptyRes = new Response(null, { status: 204 });
    expect(await safeJson(emptyRes, { fallback: true })).toEqual({ fallback: true });

    const htmlRes = new Response('<html>502 Bad Gateway</html>', { status: 502 });
    expect(await safeJson(htmlRes, null)).toBeNull();
  });

  it('safeAuthFetch normalizes HTTP and network errors into SafeApiResult', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, data: { count: 42 } }), { status: 200 })
      )
    );
    const ok = await safeAuthFetch<{ count: number }>('/api/example');
    expect(ok).toEqual({ ok: true, status: 200, data: { count: 42 }, error: null });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch'))
    );
    const netErr = await safeAuthFetch('/api/example');
    expect(netErr.ok).toBe(false);
    expect(netErr.status).toBe(0);
    expect(netErr.error).toContain('Network unavailable');

    expect(extractErrorMessage(new DOMException('Aborted', 'AbortError'))).toContain('timed out');
  });

  it('OpfsStorage validates filenames and works with mocked navigator.storage', async () => {
    const store = new Map<string, Uint8Array>();
    const mockRoot = {
      async getFileHandle(name: string, opts?: { create?: boolean }) {
        if (!store.has(name) && !opts?.create) {
          throw new DOMException('Not found', 'NotFoundError');
        }
        return {
          async createWritable() {
            return {
              async write(data: string | Uint8Array) {
                const bytes =
                  typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
                store.set(name, bytes);
              },
              async close() {},
            };
          },
          async getFile() {
            const bytes = store.get(name) ?? new Uint8Array();
            return {
              async arrayBuffer() {
                return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
              },
            };
          },
        };
      },
      async removeEntry(name: string) {
        if (!store.has(name)) {
          throw new DOMException('Not found', 'NotFoundError');
        }
        store.delete(name);
      },
      async *keys() {
        for (const k of store.keys()) yield k;
      },
    };

    vi.stubGlobal('navigator', {
      storage: { getDirectory: async () => mockRoot },
    });

    const opfs = new OpfsStorage();
    expect(opfs.isSupported()).toBe(true);

    await expect(opfs.writeFile('../escape.bin', 'bad')).rejects.toThrow(/Invalid OPFS filename/);

    await opfs.writeFile('sample.txt', 'offline-ready');
    expect(await opfs.exists('sample.txt')).toBe(true);
    expect(await opfs.readText('sample.txt')).toBe('offline-ready');
    expect(await opfs.listFiles()).toEqual(['sample.txt']);
    expect(await opfs.deleteFile('sample.txt')).toBe(true);
    expect(await opfs.readText('sample.txt')).toBeNull();
  });

  it('downloadService decodes data URLs and rejects failed HTTP responses', async () => {
    const plainBlob = dataUrlToBlob('data:text/plain,hello%20world');
    expect(plainBlob.type).toBe('text/plain');
    expect(await plainBlob.text()).toBe('hello world');

    const b64Blob = dataUrlToBlob('data:text/plain;base64,aGVsbG8=');
    expect(await b64Blob.text()).toBe('hello');

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('Not Found', { status: 404 })));
    await expect(downloadService.resolveBlob('/missing.bin')).rejects.toThrow(/404/);
  });

  it('safeWindowFetchPlugin guards SvelteKit fetcher.js when window.fetch is getter-only', () => {
    const plugin = safeWindowFetchPlugin();
    const transform = typeof plugin.transform === 'function' ? plugin.transform : plugin.transform?.handler;
    expect(transform).toBeTypeOf('function');

    const source = `
      const native_fetch = window.fetch;
      window.fetch = (input, init) => native_fetch(input, init);
    `;
    const kitId = '/app/node_modules/@sveltejs/kit/src/runtime/client/fetcher.js?v=1234';
    const result = (transform as (code: string, id: string) => { code: string } | null)(source, kitId);
    expect(result).not.toBeNull();
    expect(result?.code).toContain('__getKitFetchHost().fetch =');

    // Unrelated modules should not be transformed
    expect(
      (transform as (code: string, id: string) => { code: string } | null)(source, '/app/src/other.js')
    ).toBeNull();

    // Case 1: configurable getter-only window.fetch -> safely redefined without throwing
    const originalFetch = vi.fn(() => 'ok');
    const configurableWindow: Record<string, unknown> = {};
    Object.defineProperty(configurableWindow, 'fetch', {
      get: () => originalFetch,
      configurable: true,
      enumerable: true,
    });
    const runWithWindow = new Function('window', `'use strict';\n${result!.code}`);
    expect(() => runWithWindow(configurableWindow)).not.toThrow();
    expect((configurableWindow.fetch as (u: string) => unknown)('/test')).toBe('ok');
    expect(originalFetch).toHaveBeenCalledWith('/test', undefined);

    // Case 2: non-configurable getter-only window.fetch -> does not throw and keeps host fetch
    const lockedFetch = vi.fn(() => 'locked');
    const lockedWindow: Record<string, unknown> = {};
    Object.defineProperty(lockedWindow, 'fetch', {
      get: () => lockedFetch,
      configurable: false,
      enumerable: true,
    });
    expect(() => runWithWindow(lockedWindow)).not.toThrow();
    expect((lockedWindow.fetch as (u: string) => unknown)('/locked')).toBe('locked');
    expect(lockedFetch).toHaveBeenCalledWith('/locked');
  });
});
