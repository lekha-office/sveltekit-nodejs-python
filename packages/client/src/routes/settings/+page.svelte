<script lang="ts">
  import {
    CheckCircle2,
    Database,
    Download,
    LogIn,
    LogOut,
    Moon,
    Palette,
    Server,
    Sun,
    Trash2,
  } from '@lucide/svelte';
  import { Button, Card, Separator, Sheet, Switch, cn } from '$lib/components/ui/index.js';
  import { themeCtrl } from '$lib/controllers/ThemeCtrl.svelte.js';
  import { authCtrl } from '$lib/controllers/AuthCtrl.svelte.js';
  import { configCtrl } from '$lib/controllers/ConfigCtrl.svelte.js';
  import { notesCtrl } from '$lib/controllers/NotesCtrl.svelte.js';
  import { clientDb } from '$lib/db/clientDb.js';
  import { downloadService } from '$lib/services/downloadService.js';

  let cleared = $state(false);
  let confirmClearOpen = $state(false);

  async function exportNotes() {
    const notes = await clientDb.notes.toArray();
    const blob = new Blob([JSON.stringify(notes, null, 2)], { type: 'application/json' });
    await downloadService.download(blob, 'offline-notes-backup.json');
  }

  async function clearLocalData() {
    await clientDb.notes.clear();
    await clientDb.syncQueue.clear();
    await clientDb.cacheEntries.clear();
    await notesCtrl.loadNotes();
    confirmClearOpen = false;
    cleared = true;
  }
</script>

<div class="mx-auto max-w-3xl space-y-5 sm:space-y-6">
  <div class="space-y-1">
    <h1 class="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">Settings</h1>
    <p class="text-sm text-muted">
      Customize light or dark appearance, manage offline storage, and inspect your active session.
    </p>
  </div>

  <!-- Appearance Section -->
  <Card>
    <div class="flex items-center justify-between gap-4">
      <div class="space-y-1">
        <div class="flex items-center gap-2 text-ink">
          <Palette size={18} class="shrink-0 text-brand" aria-hidden="true" />
          <h2 class="font-display text-base font-semibold">Appearance</h2>
        </div>
        <p class="text-xs text-muted">
          Tokens sync via semantic variables in <code class="font-mono text-ink">src/app.css</code>.
        </p>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <span class="hidden text-xs font-medium text-muted sm:inline">Dark Mode</span>
        <Switch
          checked={themeCtrl.mode === 'dark'}
          ariaLabel="Toggle dark mode"
          onCheckedChange={(checked) => themeCtrl.setTheme(checked ? 'dark' : 'light')}
        />
      </div>
    </div>

    <Separator class="my-4" />

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <button
        type="button"
        onclick={() => themeCtrl.setTheme('light')}
        class={cn(
          'flex min-h-[72px] cursor-pointer items-center justify-between rounded-2xl border p-4 text-left touch-manipulation',
          'transition-[background-color,border-color,transform] duration-150 active:scale-[0.99]',
          themeCtrl.mode === 'light'
            ? 'border-brand bg-brand-soft/60 text-ink'
            : 'border-line bg-canvas text-muted hover:bg-subtle hover:text-ink'
        )}
      >
        <div class="flex items-center gap-3.5">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-ink">
            <Sun size={19} aria-hidden="true" />
          </span>
          <div>
            <p class="font-display text-sm font-semibold text-ink">Light Mode</p>
            <p class="text-xs text-muted">High-contrast daylight surface</p>
          </div>
        </div>
        {#if themeCtrl.mode === 'light'}
          <CheckCircle2 size={20} class="shrink-0 text-brand" aria-hidden="true" />
        {/if}
      </button>

      <button
        type="button"
        onclick={() => themeCtrl.setTheme('dark')}
        class={cn(
          'flex min-h-[72px] cursor-pointer items-center justify-between rounded-2xl border p-4 text-left touch-manipulation',
          'transition-[background-color,border-color,transform] duration-150 active:scale-[0.99]',
          themeCtrl.mode === 'dark'
            ? 'border-brand bg-brand-soft/60 text-ink'
            : 'border-line bg-canvas text-muted hover:bg-subtle hover:text-ink'
        )}
      >
        <div class="flex items-center gap-3.5">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-ink">
            <Moon size={19} aria-hidden="true" />
          </span>
          <div>
            <p class="font-display text-sm font-semibold text-ink">Dark Mode</p>
            <p class="text-xs text-muted">Low-glare obsidian canvas</p>
          </div>
        </div>
        {#if themeCtrl.mode === 'dark'}
          <CheckCircle2 size={20} class="shrink-0 text-brand" aria-hidden="true" />
        {/if}
      </button>
    </div>
  </Card>

  <!-- Local Offline Storage Section -->
  <Card>
    <div class="space-y-1">
      <div class="flex items-center gap-2 text-ink">
        <Database size={18} class="shrink-0 text-brand" aria-hidden="true" />
        <h2 class="font-display text-base font-semibold">Local Offline Storage</h2>
      </div>
      <p class="text-xs text-muted">
        Export cached IndexedDB notes as JSON or wipe local offline tables on this device.
      </p>
    </div>

    <Separator class="my-4" />

    <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      <Button variant="outline" size="lg" onclick={exportNotes} class="w-full sm:w-auto">
        <Download size={17} aria-hidden="true" />
        <span>Export Notes (JSON)</span>
      </Button>
      <Button
        variant="destructive"
        size="lg"
        onclick={() => (confirmClearOpen = true)}
        class="w-full sm:w-auto"
      >
        <Trash2 size={17} aria-hidden="true" />
        <span>Clear Local IndexedDB Data</span>
      </Button>
    </div>

    {#if cleared}
      <p class="mt-3 flex items-center gap-1.5 text-xs font-medium text-success">
        <CheckCircle2 size={15} aria-hidden="true" />
        <span>Local IndexedDB stores cleared.</span>
      </p>
    {/if}
  </Card>

  <!-- Session & Server Info Section -->
  <Card>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2 text-ink">
        <Server size={18} class="shrink-0 text-brand" aria-hidden="true" />
        <h2 class="font-display text-base font-semibold">Session & Server Info</h2>
      </div>
      {#if authCtrl.isAuthenticated}
        <Button variant="outline" size="sm" onclick={() => authCtrl.logout()}>
          <LogOut size={16} aria-hidden="true" />
          <span>Sign out</span>
        </Button>
      {:else}
        <Button href="/login" variant="primary" size="sm">
          <LogIn size={16} aria-hidden="true" />
          <span>Sign in</span>
        </Button>
      {/if}
    </div>

    <Separator class="my-4" />

    <dl class="divide-y divide-line text-sm">
      <div class="flex min-h-[44px] items-center justify-between gap-4 py-2">
        <dt class="shrink-0 text-muted">Signed in as</dt>
        <dd class="truncate font-medium text-ink">
          {authCtrl.user ? `${authCtrl.user.displayName} (${authCtrl.user.email})` : 'Guest'}
        </dd>
      </div>
      <div class="flex min-h-[44px] items-center justify-between gap-4 pt-2">
        <dt class="shrink-0 text-muted">App Version</dt>
        <dd class="font-mono text-xs font-medium tabular-nums text-ink">
          {configCtrl.config.version} ({configCtrl.config.appEnv})
        </dd>
      </div>
    </dl>
  </Card>
</div>

<!-- Touch Bottom Sheet Confirmation for Destructive Local Clear -->
<Sheet
  bind:open={confirmClearOpen}
  title="Clear Local IndexedDB Data?"
  description="This permanently removes cached notes, queued offline mutations, and local cache entries stored on this device."
>
  {#snippet footer()}
    <Button
      variant="outline"
      size="lg"
      class="w-full sm:w-auto"
      onclick={() => (confirmClearOpen = false)}
    >
      Cancel
    </Button>
    <Button
      variant="destructive"
      size="lg"
      class="w-full sm:w-auto"
      onclick={clearLocalData}
    >
      Clear Local Data
    </Button>
  {/snippet}
</Sheet>
