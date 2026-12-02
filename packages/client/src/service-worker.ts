/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />

import { assets, immutable, prerendered } from '$app/manifest';
import { version } from '$app/env';
import { runWithConcurrency } from '@boilerplate/shared-lib';

const sw = self as unknown as ServiceWorkerGlobalScope;

const STATIC_CACHE = `bp-static-v${version}`;
const RUNTIME_CACHE = `bp-runtime-v${version}`;
const CONFIG_CACHE = 'bp-config-v1';
const CURRENT_CACHES = new Set([STATIC_CACHE, RUNTIME_CACHE, CONFIG_CACHE]);

function isApiOrProbePath(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  return (
    lower === '/api' ||
    lower.startsWith('/api/') ||
    lower === '/health' ||
    lower === '/ready' ||
    lower.endsWith('/service-worker.js') ||
    lower.endsWith('/sw.js')
  );
}

function isViteDevRequest(url: URL): boolean {
  const p = url.pathname;
  return (
    p.startsWith('/@') ||
    p.startsWith('/src/') ||
    p.includes('/node_modules/') ||
    p.includes('__vite') ||
    url.searchParams.has('t') ||
    url.searchParams.has('import') ||
    url.searchParams.has('svelte')
  );
}

const PRECACHE_URLS = Array.from(
  new Set([
    ...[...immutable, ...assets, ...prerendered].map((entry) =>
      entry.path.startsWith('/') ? entry.path : `/${entry.path}`
    ),
    '/',
    '/manifest.webmanifest',
  ])
).filter((u) => !isApiOrProbePath(u));

sw.addEventListener('install', (event: ExtendableEvent) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      await runWithConcurrency(PRECACHE_URLS, 4, async (url) => {
        try {
          const res = await fetch(url, { cache: 'no-store' });
          if (res.ok) {
            await cache.put(url, res.clone());
            if (url === '/') {
              await cache.put('/index.html', res.clone());
            }
          }
        } catch {
          // Skip unreachable asset during install
        }
      });
    })()
  );
});

sw.addEventListener('activate', (event: ExtendableEvent) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => !CURRENT_CACHES.has(k)).map((k) => caches.delete(k))
      );
      await sw.clients.claim();
    })()
  );
});

sw.addEventListener('message', (event: ExtendableMessageEvent) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    sw.skipWaiting();
  }
});

async function fetchWithTimeout(request: Request, timeoutMs = 2500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(request, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

sw.addEventListener('fetch', (event: FetchEvent) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== sw.location.origin) return;
  if (isApiOrProbePath(url.pathname) || isViteDevRequest(url)) {
    // Bypass Service Worker completely for APIs, probes, and Vite dev HMR
    return;
  }

  // Public bootstrap config: Network-First with dedicated offline cache fallback
  if (url.pathname.toLowerCase() === '/app-config') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CONFIG_CACHE);
        try {
          const networkRes = await fetchWithTimeout(new Request(req, { cache: 'no-store' }), 2500);
          if (networkRes.ok) {
            cache.put(req, networkRes.clone()).catch(() => {});
            return networkRes;
          }
        } catch {
          // Offline: fall back to cached config
        }
        return (
          (await cache.match(req)) ||
          new Response(JSON.stringify({ success: false, error: { code: 'OFFLINE', message: 'Offline' } }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          })
        );
      })()
    );
    return;
  }

  // SPA Navigation: Network-First with timeout, fallback to precached shell
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkRes = await fetchWithTimeout(req, 2500);
          if (networkRes.ok) return networkRes;
        } catch {
          // Offline or timeout: serve precached SPA shell
        }
        const cache = await caches.open(STATIC_CACHE);
        return (
          (await cache.match('/index.html')) ||
          (await cache.match('/')) ||
          new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } })
        );
      })()
    );
    return;
  }

  // Immutable chunks & precached theme textures: Cache-First
  if (url.pathname.includes('/_app/immutable/') || url.pathname.startsWith('/themes/')) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        const networkRes = await fetch(req);
        if (networkRes.ok) {
          const cache = await caches.open(STATIC_CACHE);
          cache.put(req, networkRes.clone()).catch(() => {});
        }
        return networkRes;
      })()
    );
    return;
  }

  // Other static assets: Stale-While-Revalidate
  event.respondWith(
    (async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      const cached = await cache.match(req);
      const fetchPromise = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone()).catch(() => {});
          return res;
        })
        .catch(() => null);

      if (cached) return cached;
      const net = await fetchPromise;
      return net || (await caches.match(req)) || new Response('', { status: 504 });
    })()
  );
});
