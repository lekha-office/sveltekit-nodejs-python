<script lang="ts">
  import { onMount } from 'svelte';
  import { Tabs as BitsTabs } from 'bits-ui';
  import {
    Activity,
    Check,
    Copy,
    Database,
    HardDrive,
    RefreshCw,
    Server,
  } from '@lucide/svelte';
  import { Button, Card, Separator, Tabs } from '$lib/components/ui/index.js';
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
  let activeTab = $state('storage');
  let pinging = $state(false);

  const labTabs = [
    { value: 'storage', label: 'Storage & Caches' },
    { value: 'health', label: 'Health Probe' },
    { value: 'config', label: 'Server Config' },
  ];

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
      // Ignore IndexedDB inspection failure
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
    if (copied) {
      setTimeout(() => {
        copied = false;
      }, 2200);
    }
  }

  async function checkHealth() {
    pinging = true;
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      const data = await res.json();
      healthJson = JSON.stringify(data, null, 2);
    } catch (err) {
      healthJson = `Offline or unreachable: ${String(err)}`;
    } finally {
      pinging = false;
    }
  }

  onMount(() => {
    void inspectStorage();
    void checkHealth();
  });
</script>

<div class="space-y-6">
  <!-- Header Row -->
  <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div class="space-y-1">
      <h1 class="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
        PWA & Offline Diagnostics Lab
      </h1>
      <p class="text-sm text-muted">
        Inspect Service Worker caches, IndexedDB tables, OPFS storage, and live Express configuration.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-2 shrink-0">
      <Button variant="outline" size="sm" onclick={inspectStorage}>
        <RefreshCw size={14} aria-hidden="true" />
        <span>Refresh Storage Stats</span>
      </Button>
      <Button variant="secondary" size="sm" onclick={copyDiagnostics}>
        {#if copied}
          <Check size={14} class="text-success" aria-hidden="true" />
          <span>Copied!</span>
        {:else}
          <Copy size={14} aria-hidden="true" />
          <span>Copy Diagnostics</span>
        {/if}
      </Button>
    </div>
  </div>

  <!-- Summary Metrics Bar -->
  <Card padded={false} class="overflow-hidden">
    <div class="grid grid-cols-2 divide-y divide-line sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
      <div class="p-4 sm:p-5">
        <p class="text-xs font-medium text-muted">SW Status</p>
        <p class="mt-1.5 font-mono text-base font-semibold capitalize text-ink">
          {pwaService.swStatus}
        </p>
      </div>
      <div class="border-l border-line p-4 sm:border-l-0 sm:p-5">
        <p class="text-xs font-medium text-muted">Cache Buckets</p>
        <p class="mt-1.5 font-mono text-base font-semibold tabular-nums text-ink">
          {cacheNames.length}
        </p>
      </div>
      <div class="p-4 sm:p-5">
        <p class="text-xs font-medium text-muted">IndexedDB Records</p>
        <p class="mt-1.5 font-mono text-base font-semibold tabular-nums text-ink">
          {idbCounts.notes} notes · {idbCounts.syncQueue} queued
        </p>
      </div>
      <div class="border-l border-line p-4 sm:border-l-0 sm:p-5">
        <p class="text-xs font-medium text-muted">OPFS Files</p>
        <p class="mt-1.5 font-mono text-base font-semibold tabular-nums text-ink">
          {opfsInfo.supported ? `${opfsInfo.fileCount} files` : 'Unsupported'}
        </p>
      </div>
    </div>
  </Card>

  <!-- Tabbed Diagnostics Inspector (Bits UI Tabs) -->
  <Tabs bind:value={activeTab} items={labTabs} class="space-y-4">
    <BitsTabs.Content value="storage" class="focus:outline-none">
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <div class="flex items-center gap-2 text-ink">
            <HardDrive size={17} class="text-brand shrink-0" aria-hidden="true" />
            <h2 class="font-display text-base font-semibold">Service Worker & CacheStorage</h2>
          </div>

          <Separator class="my-4" />

          <dl class="divide-y divide-line text-sm">
            <div class="flex items-center justify-between py-2.5">
              <dt class="text-muted">SW Status</dt>
              <dd class="font-mono text-xs font-medium capitalize text-ink">{pwaService.swStatus}</dd>
            </div>
            <div class="flex items-center justify-between gap-4 py-2.5">
              <dt class="text-muted shrink-0">Caches ({cacheNames.length})</dt>
              <dd class="truncate font-mono text-xs text-ink">
                {cacheNames.join(', ') || 'None'}
              </dd>
            </div>
            <div class="flex items-center justify-between py-2.5">
              <dt class="text-muted">OPFS Storage</dt>
              <dd class="font-mono text-xs font-medium tabular-nums text-ink">
                {opfsInfo.supported ? `Supported (${opfsInfo.fileCount} files)` : 'Unsupported'}
              </dd>
            </div>
          </dl>
        </Card>

        <Card>
          <div class="flex items-center gap-2 text-ink">
            <Database size={17} class="text-brand shrink-0" aria-hidden="true" />
            <h2 class="font-display text-base font-semibold">IndexedDB Local Stores</h2>
          </div>

          <Separator class="my-4" />

          <dl class="divide-y divide-line text-sm">
            <div class="flex items-center justify-between py-2.5">
              <dt class="text-muted">IndexedDB Notes</dt>
              <dd class="font-mono text-xs font-semibold tabular-nums text-ink">{idbCounts.notes}</dd>
            </div>
            <div class="flex items-center justify-between py-2.5">
              <dt class="text-muted">Pending Sync Queue</dt>
              <dd
                class="font-mono text-xs font-semibold tabular-nums {idbCounts.syncQueue > 0
                  ? 'text-warning'
                  : 'text-ink'}"
              >
                {idbCounts.syncQueue}
              </dd>
            </div>
            <div class="flex items-center justify-between py-2.5">
              <dt class="text-muted">Config Source</dt>
              <dd class="font-mono text-xs font-medium capitalize text-ink">{configCtrl.source}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </BitsTabs.Content>

    <BitsTabs.Content value="health" class="focus:outline-none">
      <Card>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2 text-ink">
            <Activity size={17} class="text-brand shrink-0" aria-hidden="true" />
            <h2 class="font-display text-base font-semibold">
              Server Health Probe (<code class="font-mono text-xs">/api/health</code>)
            </h2>
          </div>
          <Button variant="outline" size="sm" disabled={pinging} onclick={checkHealth}>
            <RefreshCw size={14} class={pinging ? 'animate-spin' : ''} aria-hidden="true" />
            <span>Ping /api/health</span>
          </Button>
        </div>

        <pre
          class="mt-4 overflow-x-auto rounded-lg border border-line bg-canvas p-4 font-mono text-xs leading-relaxed text-ink"
        >{healthJson}</pre>
      </Card>
    </BitsTabs.Content>

    <BitsTabs.Content value="config" class="focus:outline-none">
      <Card>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2 text-ink">
            <Server size={17} class="text-brand shrink-0" aria-hidden="true" />
            <h2 class="font-display text-base font-semibold">
              Public Server Config (<code class="font-mono text-xs">/app-config</code>)
            </h2>
          </div>
          <Button variant="outline" size="sm" onclick={() => configCtrl.load(true)}>
            <RefreshCw size={14} aria-hidden="true" />
            <span>Reload from Server</span>
          </Button>
        </div>

        <pre
          class="mt-4 overflow-x-auto rounded-lg border border-line bg-canvas p-4 font-mono text-xs leading-relaxed text-ink"
        >{JSON.stringify(configCtrl.config, null, 2)}</pre>
      </Card>
    </BitsTabs.Content>
  </Tabs>
</div>
