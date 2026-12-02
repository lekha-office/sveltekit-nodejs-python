<script lang="ts">
  import {
    CheckCircle2,
    Database,
    Download,
    Layers,
    LogIn,
    LogOut,
    Moon,
    Palette,
    Server,
    SlidersHorizontal,
    Sun,
    Trash2,
  } from '@lucide/svelte';
  import { Button, Card, Separator, Sheet, Switch, cn } from '$lib/components/ui/index.js';
  import { THEME_STYLE_OPTIONS, themeCtrl, type ThemeStyle } from '$lib/controllers/ThemeCtrl.svelte.js';
  import { authCtrl } from '$lib/controllers/AuthCtrl.svelte.js';
  import { configCtrl } from '$lib/controllers/ConfigCtrl.svelte.js';
  import { notesCtrl } from '$lib/controllers/NotesCtrl.svelte.js';
  import { clientDb } from '$lib/db/clientDb.js';
  import { downloadService } from '$lib/services/downloadService.js';

  let cleared = $state(false);
  let confirmClearOpen = $state(false);
  let themeDialogOpen = $state(false);

  const SWATCH_CLASS: Record<ThemeStyle, string> = {
    'glass-3d': 'theme-swatch-3d',
    'glass-flat': 'theme-swatch-flat',
    'glass-135-3d': 'theme-swatch-135-3d',
    'glass-135-flat': 'theme-swatch-135-flat',
  };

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
      Customize surface themes, light or dark mode, offline storage, and your active session.
    </p>
  </div>

  <!-- Appearance Section -->
  <Card>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="space-y-1">
        <div class="flex items-center gap-2 text-ink">
          <Palette size={18} class="shrink-0 text-brand" aria-hidden="true" />
          <h2 class="font-display text-base font-semibold">Appearance</h2>
        </div>
        <p class="text-xs text-muted">
          Active theme: <span class="font-medium text-ink">{themeCtrl.activeStyleOption.label}</span>
          ({themeCtrl.mode === 'dark' ? 'Dark' : 'Light'}).
        </p>
      </div>

      <div class="flex items-center gap-2.5 shrink-0">
        <Button
          variant="outline"
          size="sm"
          aria-haspopup="dialog"
          onclick={() => (themeDialogOpen = true)}
          data-testid="open-theme-settings-dialog"
        >
          <SlidersHorizontal size={15} aria-hidden="true" />
          <span>Theme Settings</span>
        </Button>
      </div>
    </div>

    <Separator class="my-4" />

    <!-- Surface Theme Selector -->
    <div class="space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
          <Layers size={14} aria-hidden="true" />
          <span>Surface Theme</span>
        </div>
        <span class="text-xs text-muted">Static 9-patch WebP</span>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Surface theme">
        {#each THEME_STYLE_OPTIONS as option (option.id)}
          {@const selected = themeCtrl.style === option.id}
          <button
            type="button"
            role="radio"
            aria-checked={selected}
            data-testid={`theme-style-${option.id}`}
            onclick={() => themeCtrl.setStyle(option.id)}
            class={cn(
              'flex min-h-[84px] cursor-pointer items-center justify-between gap-3 rounded-2xl p-4 text-left touch-manipulation',
              'transition-transform duration-150 active:scale-[0.985]',
              selected
                ? 'liquid-glass-control ring-2 ring-brand/70 text-ink'
                : 'liquid-glass-well text-muted hover:text-ink'
            )}
          >
            <div class="flex items-center gap-3.5 min-w-0">
              <span
                class={cn(
                  'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl overflow-hidden liquid-ambient-backdrop p-1.5'
                )}
                aria-hidden="true"
              >
                <span
                  class={cn('block h-full w-full rounded-lg', SWATCH_CLASS[option.id])}
                ></span>
              </span>
              <div class="min-w-0">
                <p class="font-display text-sm font-semibold text-ink">{option.label}</p>
                <p class="text-xs text-muted leading-snug">{option.description}</p>
              </div>
            </div>
            {#if selected}
              <CheckCircle2 size={20} class="shrink-0 text-brand" aria-hidden="true" />
            {/if}
          </button>
        {/each}
      </div>
    </div>

    <Separator class="my-4" />

    <!-- Color Mode Selector -->
    <div class="space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-semibold uppercase tracking-wider text-muted">Color Mode</span>
        <div class="flex items-center gap-2 shrink-0">
          <span class="text-xs font-medium text-muted">Dark Mode</span>
          <Switch
            checked={themeCtrl.mode === 'dark'}
            ariaLabel="Toggle dark mode"
            onCheckedChange={(checked) => themeCtrl.setTheme(checked ? 'dark' : 'light')}
          />
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onclick={() => themeCtrl.setTheme('light')}
          class={cn(
            'flex min-h-[76px] cursor-pointer items-center justify-between rounded-2xl p-4 text-left touch-manipulation',
            'transition-transform duration-150 active:scale-[0.985]',
            themeCtrl.mode === 'light'
              ? 'liquid-glass-control ring-2 ring-brand/70 text-ink'
              : 'liquid-glass-well text-muted hover:text-ink'
          )}
        >
          <div class="flex items-center gap-3.5">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl liquid-glass-control text-ink">
              <Sun size={19} aria-hidden="true" />
            </span>
            <div>
              <p class="font-display text-sm font-semibold text-ink">Light Mode</p>
              <p class="text-xs text-muted">Refractive cool-pearl atmosphere</p>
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
            'flex min-h-[76px] cursor-pointer items-center justify-between rounded-2xl p-4 text-left touch-manipulation',
            'transition-transform duration-150 active:scale-[0.985]',
            themeCtrl.mode === 'dark'
              ? 'liquid-glass-control ring-2 ring-brand/70 text-ink'
              : 'liquid-glass-well text-muted hover:text-ink'
          )}
        >
          <div class="flex items-center gap-3.5">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl liquid-glass-control text-ink">
              <Moon size={19} aria-hidden="true" />
            </span>
            <div>
              <p class="font-display text-sm font-semibold text-ink">Dark Mode</p>
              <p class="text-xs text-muted">Deep slate frosted glass depth</p>
            </div>
          </div>
          {#if themeCtrl.mode === 'dark'}
            <CheckCircle2 size={20} class="shrink-0 text-brand" aria-hidden="true" />
          {/if}
        </button>
      </div>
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
      <p
        class="mt-3 flex items-center gap-1.5 text-xs font-medium text-success"
        role="status"
        data-message-type="info"
      >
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

<!-- Theme Settings Dialog (Selectable Multi-Theme + Color Mode) -->
<Sheet
  bind:open={themeDialogOpen}
  title="Theme Settings"
  description="Choose a glass surface style and color mode. Changes apply immediately and persist on this device."
>
  <div class="space-y-4">
    <div class="space-y-2.5">
      <div class="flex items-center justify-between">
        <span class="text-xs font-semibold uppercase tracking-wider text-muted">Surface Theme</span>
        <span class="text-xs font-medium text-ink">{themeCtrl.activeStyleOption.label}</span>
      </div>

      <div class="grid grid-cols-1 gap-3" role="radiogroup" aria-label="Dialog surface theme">
        {#each THEME_STYLE_OPTIONS as option (option.id)}
          {@const selected = themeCtrl.style === option.id}
          <button
            type="button"
            role="radio"
            aria-checked={selected}
            data-testid={`dialog-theme-style-${option.id}`}
            onclick={() => themeCtrl.setStyle(option.id)}
            class={cn(
              'flex min-h-[92px] w-full cursor-pointer items-center justify-between gap-3.5 rounded-2xl p-3.5 text-left touch-manipulation',
              'transition-transform duration-150 active:scale-[0.985]',
              selected
                ? 'liquid-glass-control ring-2 ring-brand/70 text-ink'
                : 'liquid-glass-well text-muted hover:text-ink'
            )}
          >
            <div class="flex items-center gap-3.5 min-w-0">
              <div
                class="flex h-14 w-16 shrink-0 items-center justify-center rounded-xl overflow-hidden liquid-ambient-backdrop p-2"
                aria-hidden="true"
              >
                <div
                  class={cn(
                    'flex h-full w-full flex-col justify-center gap-1 rounded-lg px-2',
                    SWATCH_CLASS[option.id]
                  )}
                >
                  <span class="h-1.5 w-6 rounded-full bg-brand/85"></span>
                  <span class="h-1 w-8 rounded-full bg-ink/30"></span>
                </div>
              </div>
              <div class="min-w-0 space-y-0.5">
                <p class="font-display text-sm font-semibold text-ink">{option.label}</p>
                <p class="text-xs text-muted leading-snug">{option.description}</p>
              </div>
            </div>
            {#if selected}
              <CheckCircle2 size={20} class="shrink-0 text-brand" aria-hidden="true" />
            {/if}
          </button>
        {/each}
      </div>
    </div>

    <Separator />

    <div class="flex min-h-[56px] items-center justify-between rounded-2xl liquid-glass-well px-4">
      <div class="space-y-0.5">
        <p class="text-sm font-medium text-ink">Dark Mode</p>
        <p class="text-xs text-muted">
          {themeCtrl.mode === 'dark' ? 'Deep slate canvas active' : 'Cool pearl canvas active'}
        </p>
      </div>
      <Switch
        checked={themeCtrl.mode === 'dark'}
        ariaLabel="Toggle dark mode in theme settings"
        onCheckedChange={(checked) => themeCtrl.setTheme(checked ? 'dark' : 'light')}
      />
    </div>
  </div>

  {#snippet footer()}
    <Button
      variant="primary"
      size="lg"
      class="w-full sm:w-auto"
      onclick={() => (themeDialogOpen = false)}
    >
      Done
    </Button>
  {/snippet}
</Sheet>
