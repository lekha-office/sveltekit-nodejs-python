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
  import { Button, Card, Dialog, Separator, Switch, cn } from '$lib/components/ui/index.js';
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

<div class="mx-auto max-w-3xl space-y-6">
  <div class="space-y-1">
    <h1 class="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">Settings</h1>
    <p class="text-sm text-muted">
      Customize visual appearance, manage local offline storage, and inspect your active session.
    </p>
  </div>

  <!-- Appearance Section -->
  <Card>
    <div class="flex items-start justify-between gap-4">
      <div class="space-y-1">
        <div class="flex items-center gap-2 text-ink">
          <Palette size={17} class="text-brand shrink-0" aria-hidden="true" />
          <h2 class="font-display text-base font-semibold">Appearance</h2>
        </div>
        <p class="text-xs text-muted">
          Theme tokens sync via semantic CSS variables in <code class="font-mono text-ink">src/app.css</code>.
        </p>
      </div>

      <div class="flex items-center gap-2.5 shrink-0">
        <span class="text-xs font-medium text-muted">Dark Mode</span>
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
          'flex cursor-pointer items-center justify-between rounded-xl border p-4 text-left transition-colors duration-150',
          themeCtrl.mode === 'light'
            ? 'border-brand bg-brand-soft/60 text-ink'
            : 'border-line bg-canvas text-muted hover:bg-subtle hover:text-ink'
        )}
      >
        <div class="flex items-center gap-3">
          <span class="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink">
            <Sun size={17} aria-hidden="true" />
          </span>
          <div>
            <p class="font-display text-sm font-semibold text-ink">Light Mode</p>
            <p class="text-xs text-muted">Crisp architectural alabaster</p>
          </div>
        </div>
        {#if themeCtrl.mode === 'light'}
          <CheckCircle2 size={17} class="text-brand shrink-0" aria-hidden="true" />
        {/if}
      </button>

      <button
        type="button"
        onclick={() => themeCtrl.setTheme('dark')}
        class={cn(
          'flex cursor-pointer items-center justify-between rounded-xl border p-4 text-left transition-colors duration-150',
          themeCtrl.mode === 'dark'
            ? 'border-brand bg-brand-soft/60 text-ink'
            : 'border-line bg-canvas text-muted hover:bg-subtle hover:text-ink'
        )}
      >
        <div class="flex items-center gap-3">
          <span class="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink">
            <Moon size={17} aria-hidden="true" />
          </span>
          <div>
            <p class="font-display text-sm font-semibold text-ink">Dark Mode</p>
            <p class="text-xs text-muted">Obsidian zinc low-glare canvas</p>
          </div>
        </div>
        {#if themeCtrl.mode === 'dark'}
          <CheckCircle2 size={17} class="text-brand shrink-0" aria-hidden="true" />
        {/if}
      </button>
    </div>
  </Card>

  <!-- Local Offline Storage Section -->
  <Card>
    <div class="space-y-1">
      <div class="flex items-center gap-2 text-ink">
        <Database size={17} class="text-brand shrink-0" aria-hidden="true" />
        <h2 class="font-display text-base font-semibold">Local Offline Storage</h2>
      </div>
      <p class="text-xs text-muted">
        Export cached IndexedDB notes as JSON or wipe local offline tables on this device.
      </p>
    </div>

    <Separator class="my-4" />

    <div class="flex flex-wrap items-center gap-3">
      <Button variant="outline" size="md" onclick={exportNotes}>
        <Download size={15} aria-hidden="true" />
        <span>Export Notes (JSON)</span>
      </Button>
      <Button variant="destructive" size="md" onclick={() => (confirmClearOpen = true)}>
        <Trash2 size={15} aria-hidden="true" />
        <span>Clear Local IndexedDB Data</span>
      </Button>
    </div>

    {#if cleared}
      <p class="mt-3 flex items-center gap-1.5 text-xs font-medium text-success">
        <CheckCircle2 size={14} aria-hidden="true" />
        <span>Local IndexedDB stores cleared.</span>
      </p>
    {/if}
  </Card>

  <!-- Session & Server Info Section -->
  <Card>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2 text-ink">
        <Server size={17} class="text-brand shrink-0" aria-hidden="true" />
        <h2 class="font-display text-base font-semibold">Session & Server Info</h2>
      </div>
      {#if authCtrl.isAuthenticated}
        <Button variant="outline" size="sm" onclick={() => authCtrl.logout()}>
          <LogOut size={14} aria-hidden="true" />
          <span>Sign out</span>
        </Button>
      {:else}
        <Button href="/login" variant="primary" size="sm">
          <LogIn size={14} aria-hidden="true" />
          <span>Sign in</span>
        </Button>
      {/if}
    </div>

    <Separator class="my-4" />

    <dl class="divide-y divide-line text-sm">
      <div class="flex items-center justify-between gap-4 py-2.5">
        <dt class="text-muted">Signed in as</dt>
        <dd class="truncate font-medium text-ink">
          {authCtrl.user ? `${authCtrl.user.displayName} (${authCtrl.user.email})` : 'Guest'}
        </dd>
      </div>
      <div class="flex items-center justify-between gap-4 py-2.5">
        <dt class="text-muted">App Version</dt>
        <dd class="font-mono text-xs font-medium tabular-nums text-ink">
          {configCtrl.config.version} ({configCtrl.config.appEnv})
        </dd>
      </div>
    </dl>
  </Card>
</div>

<!-- Accessible Bits UI Confirmation Dialog for Destructive Local Clear -->
<Dialog
  bind:open={confirmClearOpen}
  title="Clear Local IndexedDB Data?"
  description="This permanently removes cached notes, queued offline mutations, and local cache entries stored on this browser."
>
  {#snippet footer()}
    <Button variant="outline" size="sm" onclick={() => (confirmClearOpen = false)}>
      Cancel
    </Button>
    <Button variant="destructive" size="sm" onclick={clearLocalData}>
      Clear Local Data
    </Button>
  {/snippet}
</Dialog>
