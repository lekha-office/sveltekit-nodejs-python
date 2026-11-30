<script lang="ts">
  import { onMount } from 'svelte';
  import {
    ArrowRight,
    CheckCircle2,
    FlaskConical,
    LogIn,
    NotebookText,
    Server,
    ShieldCheck,
    Wifi,
    WifiOff,
  } from '@lucide/svelte';
  import { Button, Card, Separator } from '$lib/components/ui/index.js';
  import { configCtrl } from '$lib/controllers/ConfigCtrl.svelte.js';
  import { authCtrl } from '$lib/controllers/AuthCtrl.svelte.js';
  import { notesCtrl } from '$lib/controllers/NotesCtrl.svelte.js';
  import { pwaService } from '$lib/services/pwa.svelte.js';

  onMount(() => {
    void notesCtrl.loadNotes();
  });
</script>

<div class="space-y-8">
  <!-- Editorial Hero Header -->
  <section class="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
    <div class="max-w-2xl space-y-3">
      <p class="flex items-center gap-2 text-xs font-medium text-muted">
        <span class="font-medium text-brand">Offline-First SvelteKit SPA</span>
        <span aria-hidden="true">·</span>
        <span>Express API</span>
        <span aria-hidden="true">·</span>
        <span class="font-mono tabular-nums">v{configCtrl.config.version}</span>
      </p>
      <h1 class="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
        {configCtrl.config.appName}
      </h1>
      <p class="text-sm leading-relaxed text-muted sm:text-base">
        A full-stack monorepo architecture combining SvelteKit (<code
          class="rounded bg-subtle px-1.5 py-0.5 text-xs text-ink">ssr = false</code
        >), ExpressJS runtime configuration, JWT + CSRF authentication, Drizzle SQLite persistence,
        and Dexie IndexedDB offline synchronization.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-2.5 shrink-0">
      <Button href="/notes" variant="primary" size="md">
        <NotebookText size={16} aria-hidden="true" />
        <span>Try Offline Notes Demo</span>
        <ArrowRight size={15} aria-hidden="true" />
      </Button>
      <Button href="/offline-lab" variant="outline" size="md">
        <FlaskConical size={16} aria-hidden="true" />
        <span>Open PWA Lab</span>
      </Button>
      {#if !authCtrl.isAuthenticated}
        <Button href="/login" variant="ghost" size="md">
          <LogIn size={16} aria-hidden="true" />
          <span>Sign In</span>
        </Button>
      {/if}
    </div>
  </section>

  <!-- Live Runtime Summary Strip (Single Elevation, Hairline Divided) -->
  <Card padded={false} class="overflow-hidden">
    <div class="grid grid-cols-1 divide-y divide-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
      <div class="p-5 sm:border-b sm:border-line lg:border-b-0">
        <p class="text-xs font-medium text-muted">Connectivity</p>
        <div class="mt-2 flex items-center gap-2">
          {#if pwaService.isOnline}
            <Wifi size={16} class="text-success shrink-0" aria-hidden="true" />
            <span class="font-display text-xl font-semibold tracking-tight text-ink">Online</span>
          {:else}
            <WifiOff size={16} class="text-warning shrink-0" aria-hidden="true" />
            <span class="font-display text-xl font-semibold tracking-tight text-warning">Offline</span>
          {/if}
        </div>
        <p class="mt-1 text-xs text-muted">
          {pwaService.isOnline ? 'Connected to Express origin' : 'Serving from local cache'}
        </p>
      </div>

      <div class="p-5 sm:border-b sm:border-l sm:border-line lg:border-b-0 lg:border-l-0">
        <p class="text-xs font-medium text-muted">Service Worker</p>
        <p class="mt-2 font-display text-xl font-semibold tracking-tight capitalize text-ink">
          {pwaService.swStatus}
        </p>
        <p class="mt-1 text-xs text-muted">
          {pwaService.isStandalone ? 'Standalone PWA window' : 'Browser tab runtime'}
        </p>
      </div>

      <div class="p-5">
        <p class="text-xs font-medium text-muted">Local Notes</p>
        <p class="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">
          {notesCtrl.notes.length}
        </p>
        <p class="mt-1 text-xs text-muted">Cached in IndexedDB</p>
      </div>

      <div class="p-5 sm:border-l sm:border-line lg:border-l-0">
        <p class="text-xs font-medium text-muted">Pending Sync Queue</p>
        <p
          class="mt-2 font-mono text-2xl font-semibold tabular-nums {notesCtrl.pendingSyncCount > 0
            ? 'text-warning'
            : 'text-ink'}"
        >
          {notesCtrl.pendingSyncCount}
        </p>
        <p class="mt-1 text-xs text-muted">
          {notesCtrl.pendingSyncCount > 0 ? 'Waiting for reconnect' : 'All changes synchronized'}
        </p>
      </div>
    </div>
  </Card>

  <!-- Two-Column Architectural Panels -->
  <section class="grid grid-cols-1 gap-6 lg:grid-cols-2">
    <Card>
      <div class="flex items-start justify-between gap-4">
        <div class="space-y-1">
          <div class="flex items-center gap-2 text-ink">
            <Server size={17} class="text-brand shrink-0" aria-hidden="true" />
            <h2 class="font-display text-base font-semibold">Server Config (Single Source of Truth)</h2>
          </div>
          <p class="text-xs text-muted">
            Loaded from <code class="font-mono text-ink">GET /app-config</code> · Source:
            <span class="font-medium capitalize text-ink">{configCtrl.source}</span>
          </p>
        </div>
      </div>

      <Separator class="my-4" />

      <dl class="divide-y divide-line text-sm">
        <div class="flex items-center justify-between py-2.5">
          <dt class="text-muted">Environment</dt>
          <dd class="font-mono text-xs font-medium text-ink">{configCtrl.config.appEnv}</dd>
        </div>
        <div class="flex items-center justify-between py-2.5">
          <dt class="text-muted">Version</dt>
          <dd class="font-mono text-xs font-medium tabular-nums text-ink">
            {configCtrl.config.version}
          </dd>
        </div>
        <div class="flex items-center justify-between py-2.5">
          <dt class="text-muted">Offline Sync</dt>
          <dd class="font-medium text-ink">
            {configCtrl.config.features.offlineSync ? 'Enabled' : 'Disabled'}
          </dd>
        </div>
        <div class="flex items-center justify-between py-2.5">
          <dt class="text-muted">Registration</dt>
          <dd class="font-medium text-ink">
            {configCtrl.config.features.registration ? 'Enabled' : 'Disabled'}
          </dd>
        </div>
        <div class="flex items-center justify-between pt-2.5">
          <dt class="text-muted">Sync Batch Limit</dt>
          <dd class="font-mono text-xs font-medium tabular-nums text-ink">
            {configCtrl.config.limits.syncBatchMaxLimit} mutations
          </dd>
        </div>
      </dl>
    </Card>

    <Card>
      <div class="flex items-start justify-between gap-4">
        <div class="space-y-1">
          <div class="flex items-center gap-2 text-ink">
            <ShieldCheck size={17} class="text-brand shrink-0" aria-hidden="true" />
            <h2 class="font-display text-base font-semibold">Runtime & PWA Status</h2>
          </div>
          <p class="text-xs text-muted">Live browser connectivity, cache lifecycle, and session identity</p>
        </div>
      </div>

      <Separator class="my-4" />

      <dl class="divide-y divide-line text-sm">
        <div class="flex items-center justify-between py-2.5">
          <dt class="text-muted">Network</dt>
          <dd class="font-medium {pwaService.isOnline ? 'text-success' : 'text-warning'}">
            {pwaService.isOnline ? 'Online' : 'Offline'}
          </dd>
        </div>
        <div class="flex items-center justify-between py-2.5">
          <dt class="text-muted">Service Worker</dt>
          <dd class="font-mono text-xs font-medium capitalize text-ink">{pwaService.swStatus}</dd>
        </div>
        <div class="flex items-center justify-between py-2.5">
          <dt class="text-muted">Display Mode</dt>
          <dd class="font-medium text-ink">
            {pwaService.isStandalone ? 'Standalone PWA' : 'Browser Tab'}
          </dd>
        </div>
        <div class="flex items-center justify-between py-2.5">
          <dt class="text-muted">User</dt>
          <dd class="truncate pl-4 font-medium text-ink">
            {authCtrl.user ? authCtrl.user.email : 'Guest (Local-Only)'}
          </dd>
        </div>
        <div class="flex items-center justify-between pt-2.5">
          <dt class="text-muted">Persistence</dt>
          <dd class="inline-flex items-center gap-1.5 font-medium text-ink">
            <CheckCircle2 size={14} class="text-success shrink-0" aria-hidden="true" />
            <span>Dexie IndexedDB + OPFS</span>
          </dd>
        </div>
      </dl>
    </Card>
  </section>
</div>
