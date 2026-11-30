<script lang="ts">
  import { onMount } from 'svelte';
  import { configCtrl } from '$lib/controllers/ConfigCtrl.svelte.js';
  import { pwaService } from '$lib/services/pwa.svelte.js';
  import { clientDb } from '$lib/db/clientDb.js';
  import { opfsStorage } from '$lib/opfs/opfsStorage.js';
  import { copyToClipboard } from '$lib/utils/clipboard.js';

  let cacheNames = $state<string[]>([]);
  let idbCounts = $state({ notes: 0, syncQueue: 0 });
  let opfsInfo = $state({ supported: false, fileCount: 0 });
  let copied = $state(false);
  let healthJson = $state<string>('Not checked yet');

  async function inspectStorage() {
    if (typeof caches !== 'undefined') {
      cacheNames = await caches.keys();
    }
    try {
      idbCounts = {
        notes: await clientDb.notes.count(),
        syncQueue: await clientDb.syncQueue.count(),
      };
    } catch {
      // Ignore
    }
    try {
      const supported = opfsStorage.isSupported();
      const files = supported ? await opfsStorage.listFiles() : [];
      opfsInfo = { supported, fileCount: files.length };
    } catch {
      opfsInfo = { supported: opfsStorage.isSupported(), fileCount: 0 };
    }
  }

  async function copyDiagnostics() {
    const payload = JSON.stringify(
      {
        swStatus: pwaService.swStatus,
        caches: cacheNames,
        indexedDb: idbCounts,
        opfs: opfsInfo,
        config: configCtrl.config,
      },
      null,
      2
    );
    copied = await copyToClipboard(payload);
  }

  async function checkHealth() {
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      const data = await res.json();
      healthJson = JSON.stringify(data, null, 2);
    } catch (err) {
      healthJson = `Offline or unreachable: ${String(err)}`;
    }
  }

  onMount(() => {
    void inspectStorage();
    void checkHealth();
  });
</script>

<h1>PWA & Offline Diagnostics Lab</h1>
<p class="muted">Inspect Service Worker caches, IndexedDB state, and live server config.</p>

<div class="grid">
  <section class="card">
    <h2>Service Worker & CacheStorage</h2>
    <p class="row"><span>SW Status:</span> <strong>{pwaService.swStatus}</strong></p>
    <p class="row"><span>Caches ({cacheNames.length}):</span> <strong>{cacheNames.join(', ') || 'None'}</strong></p>
    <p class="row"><span>IndexedDB Notes:</span> <strong>{idbCounts.notes}</strong></p>
    <p class="row"><span>Pending Sync Queue:</span> <strong>{idbCounts.syncQueue}</strong></p>
    <p class="row"><span>OPFS Storage:</span> <strong>{opfsInfo.supported ? `Supported (${opfsInfo.fileCount} files)` : 'Unsupported'}</strong></p>
    <div class="head-row">
      <button type="button" class="btn" onclick={inspectStorage}>Refresh Storage Stats</button>
      <button type="button" class="btn" onclick={copyDiagnostics}>{copied ? 'Copied!' : 'Copy Diagnostics'}</button>
    </div>
  </section>

  <section class="card">
    <h2>Server Health Probe (<code>/api/health</code>)</h2>
    <pre>{healthJson}</pre>
    <button type="button" class="btn" onclick={checkHealth}>Ping /api/health</button>
  </section>

  <section class="card full">
    <div class="head-row">
      <h2>Public Server Config (<code>/app-config</code>)</h2>
      <button type="button" class="btn" onclick={() => configCtrl.load(true)}>
        Reload from Server
      </button>
    </div>
    <pre>{JSON.stringify(configCtrl.config, null, 2)}</pre>
  </section>
</div>

<style>
  h1 {
    margin: 0 0 0.25rem;
    font-size: 1.6rem;
  }

  .muted {
    margin: 0 0 1.25rem;
    color: var(--text-muted);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 1rem;
  }

  .full {
    grid-column: 1 / -1;
  }

  .head-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
  }

  h2 {
    margin: 0 0 0.75rem;
    font-size: 1.05rem;
  }

  .row {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    margin: 0 0 0.5rem;
    font-size: 0.9rem;
  }

  pre {
    background: var(--bg-primary);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
    padding: 0.75rem;
    overflow-x: auto;
    font-family: var(--font-mono);
    font-size: 0.82rem;
  }
</style>
