<script lang="ts">
  import { onMount } from 'svelte';
  import {
    ArrowRight,
    CheckCircle2,
    ChevronRight,
    Download,
    FlaskConical,
    LogIn,
    NotebookText,
    Server,
    Settings,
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

  let completionRatio = $derived.by(() => {
    const total = notesCtrl.notes.length;
    if (total === 0) return 0;
    const completed = notesCtrl.notes.filter((n) => n.completed).length;
    return completed / total;
  });

  const ringRadius = 15;
  const ringCircumference = 2 * Math.PI * ringRadius;
  let ringOffset = $derived(ringCircumference * (1 - completionRatio));
</script>

<div class="space-y-6 sm:space-y-8">
  <!-- Hero Section -->
  <section class="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
    <div class="max-w-2xl space-y-2.5">
      <p class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-muted">
        <span class="font-semibold text-brand">Offline-First SvelteKit PWA</span>
        <span aria-hidden="true">·</span>
        <span>Express API</span>
        <span aria-hidden="true">·</span>
        <span class="font-mono tabular-nums">v{configCtrl.config.version}</span>
      </p>
      <h1 class="font-display text-2xl font-bold tracking-tight text-ink sm:text-4xl">
        {configCtrl.config.appName}
      </h1>
      <p class="text-sm leading-relaxed text-muted sm:text-base">
        Touch-ready SvelteKit SPA (<code class="rounded bg-subtle px-1.5 py-0.5 text-xs text-ink"
          >ssr = false</code
        >) backed by Express runtime configuration, JWT + CSRF auth, Drizzle SQLite, and Dexie
        IndexedDB offline sync.
      </p>
    </div>

    <!-- Primary Touch CTAs (Full-width stacked on mobile, inline on sm+) -->
    <div class="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center shrink-0">
      <Button href="/notes" variant="primary" size="lg" class="w-full sm:w-auto">
        <NotebookText size={18} aria-hidden="true" />
        <span>Try Offline Notes Demo</span>
        <ArrowRight size={16} aria-hidden="true" />
      </Button>
      <div class="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
        <Button href="/offline-lab" variant="outline" size="md" class="w-full sm:w-auto">
          <FlaskConical size={17} aria-hidden="true" />
          <span>PWA Lab</span>
        </Button>
        {#if !authCtrl.isAuthenticated}
          <Button href="/login" variant="secondary" size="md" class="w-full sm:w-auto">
            <LogIn size={17} aria-hidden="true" />
            <span>Sign In</span>
          </Button>
        {:else if pwaService.installAvailable}
          <Button
            variant="secondary"
            size="md"
            class="w-full sm:w-auto"
            onclick={() => pwaService.promptInstall()}
          >
            <Download size={17} aria-hidden="true" />
            <span>Install</span>
          </Button>
        {/if}
      </div>
    </div>
  </section>

  <!-- 2x2 Touch Metric Summary Grid (expands to 4 columns on lg:) -->
  <section class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" aria-label="Live runtime metrics">
    <Card interactive class="p-4 sm:p-5">
      <p class="text-xs font-medium text-muted">Connectivity</p>
      <div class="mt-2.5 flex items-center gap-2">
        {#if pwaService.isOnline}
          <Wifi size={18} class="shrink-0 text-success" aria-hidden="true" />
          <span class="font-display text-lg font-bold tracking-tight text-ink sm:text-xl">
            Online
          </span>
        {:else}
          <WifiOff size={18} class="shrink-0 text-warning" aria-hidden="true" />
          <span class="font-display text-lg font-bold tracking-tight text-warning sm:text-xl">
            Offline
          </span>
        {/if}
      </div>
      <p class="mt-1 truncate text-xs text-muted">
        {pwaService.isOnline ? 'Live Express origin' : 'Local cache active'}
      </p>
    </Card>

    <Card interactive class="p-4 sm:p-5">
      <p class="text-xs font-medium text-muted">Service Worker</p>
      <p class="mt-2.5 truncate font-display text-lg font-bold tracking-tight capitalize text-ink sm:text-xl">
        {pwaService.swStatus}
      </p>
      <p class="mt-1 truncate text-xs text-muted">
        {pwaService.isStandalone ? 'Standalone PWA' : 'Browser tab'}
      </p>
    </Card>

    <Card interactive class="p-4 sm:p-5">
      <div class="flex items-start justify-between gap-2">
        <div>
          <p class="text-xs font-medium text-muted">Local Notes</p>
          <p class="mt-2 font-mono text-2xl font-bold tabular-nums text-ink">
            {notesCtrl.notes.length}
          </p>
        </div>
        <!-- Micro SVG Progress Ring -->
        <svg class="h-10 w-10 -rotate-90 shrink-0" viewBox="0 0 36 36" aria-hidden="true">
          <circle
            cx="18"
            cy="18"
            r={ringRadius}
            fill="none"
            stroke="var(--border-color)"
            stroke-width="3"
          />
          <circle
            cx="18"
            cy="18"
            r={ringRadius}
            fill="none"
            stroke="var(--color-primary)"
            stroke-width="3"
            stroke-linecap="round"
            stroke-dasharray={ringCircumference}
            stroke-dashoffset={ringOffset}
            class="transition-[stroke-dashoffset] duration-300 ease-out"
          />
        </svg>
      </div>
      <p class="mt-1 truncate text-xs text-muted tabular-nums">
        {Math.round(completionRatio * 100)}% completed
      </p>
    </Card>

    <Card interactive class="p-4 sm:p-5">
      <p class="text-xs font-medium text-muted">Pending Sync</p>
      <p
        class="mt-2 font-mono text-2xl font-bold tabular-nums {notesCtrl.pendingSyncCount > 0
          ? 'text-warning'
          : 'text-ink'}"
      >
        {notesCtrl.pendingSyncCount}
      </p>
      <p class="mt-1 truncate text-xs text-muted">
        {notesCtrl.pendingSyncCount > 0 ? 'Queued offline' : 'All synchronized'}
      </p>
    </Card>
  </section>

  <!-- Quick Touch Navigation Rows (min-h 64px interactive tap rows) -->
  <Card padded={false} class="overflow-hidden">
    <div class="divide-y divide-line">
      <a
        href="/notes"
        class="flex min-h-[64px] items-center justify-between gap-3 px-4 py-3 text-ink no-underline transition-[background-color,transform] duration-150 active:scale-[0.99] active:bg-subtle/70 hover:bg-subtle/50 touch-manipulation sm:px-5"
      >
        <div class="flex min-w-0 items-center gap-3.5">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl liquid-glass-brand border border-white/25 text-brand-contrast">
            <NotebookText size={19} aria-hidden="true" />
          </span>
          <div class="min-w-0">
            <p class="truncate font-display text-sm font-semibold text-ink">Offline-First Notes</p>
            <p class="truncate text-xs text-muted">Create, check off, and queue notes offline</p>
          </div>
        </div>
        <ChevronRight size={18} class="shrink-0 text-muted" aria-hidden="true" />
      </a>

      <a
        href="/offline-lab"
        class="flex min-h-[64px] items-center justify-between gap-3 px-4 py-3 text-ink no-underline transition-[background-color,transform] duration-150 active:scale-[0.99] active:bg-subtle/70 hover:bg-subtle/50 touch-manipulation sm:px-5"
      >
        <div class="flex min-w-0 items-center gap-3.5">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl liquid-glass-well text-ink">
            <FlaskConical size={19} aria-hidden="true" />
          </span>
          <div class="min-w-0">
            <p class="truncate font-display text-sm font-semibold text-ink">PWA & Diagnostics Lab</p>
            <p class="truncate text-xs text-muted">Inspect CacheStorage, IndexedDB, OPFS, and health</p>
          </div>
        </div>
        <ChevronRight size={18} class="shrink-0 text-muted" aria-hidden="true" />
      </a>

      <a
        href="/settings"
        class="flex min-h-[64px] items-center justify-between gap-3 px-4 py-3 text-ink no-underline transition-[background-color,transform] duration-150 active:scale-[0.99] active:bg-subtle/70 hover:bg-subtle/50 touch-manipulation sm:px-5"
      >
        <div class="flex min-w-0 items-center gap-3.5">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl liquid-glass-well text-ink">
            <Settings size={19} aria-hidden="true" />
          </span>
          <div class="min-w-0">
            <p class="truncate font-display text-sm font-semibold text-ink">Appearance & Local Data</p>
            <p class="truncate text-xs text-muted">Switch light/dark theme and export or clear storage</p>
          </div>
        </div>
        <ChevronRight size={18} class="shrink-0 text-muted" aria-hidden="true" />
      </a>
    </div>
  </Card>

  <!-- Two-Column Configuration & Runtime Panels -->
  <section class="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
    <Card>
      <div class="flex items-center gap-2 text-ink">
        <Server size={18} class="shrink-0 text-brand" aria-hidden="true" />
        <h2 class="font-display text-base font-semibold">Server Config (Single Source of Truth)</h2>
      </div>
      <p class="mt-1 text-xs text-muted">
        Loaded from <code class="font-mono text-ink">GET /app-config</code> · Source:
        <span class="font-medium capitalize text-ink">{configCtrl.source}</span>
      </p>

      <Separator class="my-4" />

      <dl class="divide-y divide-line text-sm">
        <div class="flex min-h-[44px] items-center justify-between py-2">
          <dt class="text-muted">Environment</dt>
          <dd class="font-mono text-xs font-medium text-ink">{configCtrl.config.appEnv}</dd>
        </div>
        <div class="flex min-h-[44px] items-center justify-between py-2">
          <dt class="text-muted">Version</dt>
          <dd class="font-mono text-xs font-medium tabular-nums text-ink">
            {configCtrl.config.version}
          </dd>
        </div>
        <div class="flex min-h-[44px] items-center justify-between py-2">
          <dt class="text-muted">Offline Sync</dt>
          <dd class="font-medium text-ink">
            {configCtrl.config.features.offlineSync ? 'Enabled' : 'Disabled'}
          </dd>
        </div>
        <div class="flex min-h-[44px] items-center justify-between pt-2">
          <dt class="text-muted">Registration</dt>
          <dd class="font-medium text-ink">
            {configCtrl.config.features.registration ? 'Enabled' : 'Disabled'}
          </dd>
        </div>
      </dl>
    </Card>

    <Card>
      <div class="flex items-center gap-2 text-ink">
        <ShieldCheck size={18} class="shrink-0 text-brand" aria-hidden="true" />
        <h2 class="font-display text-base font-semibold">Runtime & PWA Status</h2>
      </div>
      <p class="mt-1 text-xs text-muted">Live browser connectivity and Service Worker lifecycle</p>

      <Separator class="my-4" />

      <dl class="divide-y divide-line text-sm">
        <div class="flex min-h-[44px] items-center justify-between py-2">
          <dt class="text-muted">Network</dt>
          <dd class="font-medium {pwaService.isOnline ? 'text-success' : 'text-warning'}">
            {pwaService.isOnline ? 'Online' : 'Offline'}
          </dd>
        </div>
        <div class="flex min-h-[44px] items-center justify-between py-2">
          <dt class="text-muted">Service Worker</dt>
          <dd class="font-mono text-xs font-medium capitalize text-ink">{pwaService.swStatus}</dd>
        </div>
        <div class="flex min-h-[44px] items-center justify-between py-2">
          <dt class="text-muted">Display Mode</dt>
          <dd class="font-medium text-ink">
            {pwaService.isStandalone ? 'Standalone PWA' : 'Browser Tab'}
          </dd>
        </div>
        <div class="flex min-h-[44px] items-center justify-between gap-3 pt-2">
          <dt class="shrink-0 text-muted">User</dt>
          <dd class="inline-flex min-w-0 items-center gap-1.5 font-medium text-ink">
            <CheckCircle2 size={14} class="shrink-0 text-success" aria-hidden="true" />
            <span class="truncate">
              {authCtrl.user ? authCtrl.user.email : 'Guest (Local-Only)'}
            </span>
          </dd>
        </div>
      </dl>
    </Card>
  </section>
</div>
