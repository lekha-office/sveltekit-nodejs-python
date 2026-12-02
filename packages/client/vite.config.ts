import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv, type Plugin, type ProxyOptions } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function pwaCacheHeadersPlugin(): Plugin {
  const applyNoCache = (res: { setHeader: (k: string, v: string) => void }) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
  };

  const isNoCacheUrl = (urlStr?: string): boolean => {
    if (!urlStr) return false;
    const pathname = urlStr.split('?')[0].toLowerCase();
    if (
      pathname.endsWith('/service-worker.js') ||
      pathname.endsWith('/sw.js') ||
      pathname.endsWith('.webmanifest') ||
      pathname.endsWith('/manifest.json') ||
      pathname.includes('version.json')
    ) {
      return true;
    }
    return (
      pathname === '/' ||
      pathname.endsWith('.html') ||
      (!pathname.startsWith('/api') && !pathname.startsWith('/_app') && !pathname.includes('.'))
    );
  };

  const middleware = (req: { url?: string }, res: { setHeader: (k: string, v: string) => void }, next: () => void) => {
    const url = req.url || '';
    if (url.includes('/_app/immutable/')) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (isNoCacheUrl(url)) {
      applyNoCache(res);
    }
    next();
  };

  return {
    name: 'pwa-cache-headers',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export function pwaSpaFallbackPlugin(): Plugin {
  return {
    name: 'pwa-spa-fallback',
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (
          req.method === 'GET' &&
          req.url &&
          !req.url.startsWith('/api') &&
          !req.url.startsWith('/app-config') &&
          !req.url.startsWith('/_app') &&
          !req.url.includes('.')
        ) {
          const indexPath = path.resolve(__dirname, 'build', 'index.html');
          if (fs.existsSync(indexPath)) {
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
            res.setHeader('Surrogate-Control', 'no-store');
            return fs.createReadStream(indexPath).pipe(res);
          }
        }
        next();
      });
    },
  };
}

/**
 * Guards SvelteKit's client `fetcher.js` against hosting environments (such as
 * embedded preview iframes or browser shims) where `window.fetch` is defined
 * with a getter-only property descriptor, which otherwise throws a strict-mode
 * TypeError on `window.fetch = ...` and aborts app startup.
 */
export function safeWindowFetchPlugin(): Plugin {
  const helper = `
function __getKitFetchHost() {
  if (typeof window === 'undefined') return {};
  try {
    let target = window;
    let desc;
    for (let depth = 0; target && depth < 10; depth += 1) {
      desc = Object.getOwnPropertyDescriptor(target, 'fetch');
      if (desc) break;
      target = Object.getPrototypeOf(target);
    }
    if (!desc || desc.writable || typeof desc.set === 'function') {
      return window;
    }
    const ownDesc = Object.getOwnPropertyDescriptor(window, 'fetch');
    if (!ownDesc || ownDesc.configurable) {
      Object.defineProperty(window, 'fetch', {
        value: window.fetch,
        writable: true,
        configurable: true,
        enumerable: desc.enumerable ?? true,
      });
      return window;
    }
  } catch {
    // Host forbids overriding window.fetch; keep host fetch without crashing startup.
  }
  return {};
}
`;

  return {
    name: 'safe-window-fetch',
    transform(code, id) {
      const cleanId = id.split('?')[0].replace(/\\/g, '/');
      if (!cleanId.endsWith('/@sveltejs/kit/src/runtime/client/fetcher.js')) {
        return null;
      }
      if (!/\bwindow\.fetch\s*=/.test(code)) {
        return null;
      }
      const patched = `${code.replace(/\bwindow\.fetch\s*=/g, '__getKitFetchHost().fetch =')}\n${helper}`;
      return { code: patched, map: null };
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const serverPort = env.SERVER_PORT || env.BACKEND_PORT || '5181';
  const backendTarget = env.BACKEND_URL || env.VITE_BACKEND_URL || `http://127.0.0.1:${serverPort}`;
  const clientPort = parseInt(env.PORT || env.CLIENT_PORT || '5180', 10);

  const getCacheDir = (): string | undefined => {
    if (process.env.VITE_CACHE_DIR) return process.env.VITE_CACHE_DIR;
    const userFallback = path.join(
      os.tmpdir(),
      `vite-bp-cache-${process.env.USER || process.env.USERNAME || (process.getuid ? process.getuid() : 'default')}`
    );
    if (process.env.CI) return userFallback;
    try {
      const localCache = path.resolve(__dirname, 'node_modules/.vite');
      if (fs.existsSync(localCache)) {
        for (const sub of ['deps', 'deps_ssr', 'deps_serviceWorker']) {
          const subDir = path.join(localCache, sub);
          if (fs.existsSync(subDir)) {
            const testFile = path.join(subDir, `.write-test-${process.pid}`);
            fs.writeFileSync(testFile, '');
            fs.unlinkSync(testFile);
            const metaFile = path.join(subDir, '_metadata.json');
            if (fs.existsSync(metaFile)) {
              fs.accessSync(metaFile, fs.constants.W_OK);
            }
          }
        }
      }
      return undefined;
    } catch {
      return userFallback;
    }
  };

  const apiProxy: ProxyOptions = {
    target: backendTarget,
    changeOrigin: true,
    secure: false,
    ws: true,
    configure: (proxy) => {
      proxy.on('error', (_err, _req, res) => {
        if (res && 'headersSent' in res && !res.headersSent && typeof res.writeHead === 'function') {
          res.writeHead(503, {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store, no-cache, must-revalidate',
          });
          res.end(
            JSON.stringify({
              success: false,
              error: {
                code: 'SERVER_RECONNECTING',
                message: 'API server is temporarily unavailable. Please retry.',
              },
            })
          );
        }
      });
    },
  };

  return {
    cacheDir: getCacheDir(),
    define: {
      __APP_VERSION__: JSON.stringify(
        process.env.APP_VERSION || new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19) + 'Z'
      ),
    },
    plugins: [
      tailwindcss(),
      safeWindowFetchPlugin(),
      sveltekit({
        preprocess: vitePreprocess(),
        alias: {
          $lib: 'src/lib',
        },
        prerender: {
          handleUnseenRoutes: 'ignore',
        },
        serviceWorker: {
          register: false,
        },
        adapter: adapter({
          pages: 'build',
          assets: 'build',
          fallback: 'index.html',
          precompress: false,
          strict: false,
        }),
      }),
      pwaCacheHeadersPlugin(),
      pwaSpaFallbackPlugin(),
    ],
    server: {
      host: '0.0.0.0',
      port: clientPort,
      strictPort: false,
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
      },
      proxy: {
        '/api': apiProxy,
        '/app-config': apiProxy,
        '/health': apiProxy,
      },
    },
    preview: {
      host: '0.0.0.0',
      port: parseInt(env.PORT || env.PREVIEW_PORT || '4180', 10),
      strictPort: false,
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
      },
      proxy: {
        '/api': apiProxy,
        '/app-config': apiProxy,
        '/health': apiProxy,
      },
    },
    build: {
      target: 'es2022',
      cssCodeSplit: true,
      reportCompressedSize: false,
    },
  };
});
