<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import {
    AlertCircle,
    ChevronRight,
    Download,
    FlaskConical,
    House,
    LogIn,
    LogOut,
    Moon,
    NotebookText,
    RefreshCw,
    Settings,
    Sun,
    User,
    Wifi,
    WifiOff,
  } from '@lucide/svelte';
  import { Button, Separator, Sheet, Switch, cn } from '$lib/components/ui/index.js';
  import { configCtrl } from '$lib/controllers/ConfigCtrl.svelte.js';
  import { authCtrl } from '$lib/controllers/AuthCtrl.svelte.js';
  import { themeCtrl } from '$lib/controllers/ThemeCtrl.svelte.js';
  import { notesCtrl } from '$lib/controllers/NotesCtrl.svelte.js';
  import { errorCtrl } from '$lib/controllers/ErrorCtrl.svelte.js';
  import { pwaService } from '$lib/services/pwa.svelte.js';

  let { children } = $props();
  let accountSheetOpen = $state(false);

  onMount(() => {
    themeCtrl.apply();
    pwaService.init();
    notesCtrl.init();
    void configCtrl.load();
    void authCtrl.checkAuth();

    return () => {
      pwaService.destroy();
    };
  });

  const navItems = [
    { href: '/', label: 'Home', desktopLabel: 'Overview', icon: House },
    { href: '/notes', label: 'Notes', desktopLabel: 'Offline Notes', icon: NotebookText },
    { href: '/offline-lab', label: 'Lab', desktopLabel: 'PWA Lab', icon: FlaskConical },
    { href: '/settings', label: 'Settings', desktopLabel: 'Settings', icon: Settings },
  ];

  const routeTitles: Record<string, string> = {
    '/': 'Overview',
    '/notes': 'Offline Notes',
    '/offline-lab': 'PWA Lab',
    '/settings': 'Settings',
    '/login': 'Sign In',
  };

  let currentTitle = $derived(routeTitles[$page.url.pathname] ?? configCtrl.config.appName);

  function isActive(href: string, pathname: string): boolean {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  }
</script>

<div class="flex min-h-dvh flex-col bg-canvas text-ink">
  <!-- Compact Touch-First Top App Bar (56px height) -->
  <header
    class="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-md"
  >
    <div class="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
      <!-- Left: Brand Emblem + Single-Line Title -->
      <a
        href="/"
        class="flex min-h-[44px] min-w-0 items-center gap-2.5 text-ink no-underline active:opacity-80 whitespace-nowrap shrink-0"
      >
        <span
          class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand font-display text-sm font-bold text-brand-contrast"
          aria-hidden="true"
        >
          S
        </span>
        <span class="truncate font-display text-sm font-bold tracking-tight sm:text-base max-w-[160px] sm:max-w-[220px]">
          <span class="lg:hidden">{currentTitle}</span>
          <span class="hidden lg:inline">{configCtrl.config.appName}</span>
        </span>
      </a>

      <!-- Center: Desktop Touch-Sized Navigation Links (Mobile uses Fixed Bottom Tab Bar) -->
      <nav class="hidden lg:flex lg:items-center lg:gap-1" aria-label="Main Navigation">
        {#each navItems as item (item.href)}
          {@const active = isActive(item.href, $page.url.pathname)}
          {@const NavIcon = item.icon}
          <a
            href={item.href}
            aria-current={active ? 'page' : undefined}
            class={cn(
              'inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 text-sm font-medium no-underline whitespace-nowrap shrink-0 touch-manipulation',
              'transition-[background-color,color,transform] duration-150 active:scale-[0.98]',
              active ? 'bg-brand-soft text-brand' : 'text-muted hover:bg-subtle hover:text-ink'
            )}
          >
            <NavIcon size={17} aria-hidden="true" />
            <span>{item.desktopLabel}</span>
            {#if item.href === '/notes' && notesCtrl.pendingSyncCount > 0}
              <span class="font-mono text-xs font-semibold tabular-nums text-warning">
                {notesCtrl.pendingSyncCount}
              </span>
            {/if}
          </a>
        {/each}
      </nav>

      <!-- Right: Live Network Status + Tactile Theme Toggle + Account Bottom Sheet Trigger -->
      <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <div
          class={cn(
            'inline-flex items-center gap-1.5 px-1.5 text-xs font-medium whitespace-nowrap shrink-0',
            pwaService.isOnline ? 'text-success' : 'text-warning'
          )}
          data-testid="network-status"
        >
          {#if pwaService.isOnline}
            <Wifi size={15} aria-hidden="true" />
            <span>Online</span>
          {:else}
            <WifiOff size={15} aria-hidden="true" />
            <span>Offline</span>
          {/if}
        </div>

        <button
          type="button"
          aria-label="Toggle theme"
          onclick={() => themeCtrl.toggle()}
          class="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl text-muted transition-[background-color,color,transform] duration-150 hover:bg-subtle hover:text-ink active:scale-95 active:bg-subtle touch-manipulation"
        >
          {#if themeCtrl.mode === 'light'}
            <Moon size={19} aria-hidden="true" />
          {:else}
            <Sun size={19} aria-hidden="true" />
          {/if}
        </button>

        {#if authCtrl.isAuthenticated && authCtrl.user}
          <button
            type="button"
            aria-label="Open account sheet"
            onclick={() => (accountSheetOpen = true)}
            class="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-surface px-2.5 text-sm font-medium text-ink transition-[background-color,transform] duration-150 hover:bg-subtle active:scale-95 touch-manipulation sm:px-3.5"
          >
            <User size={18} class="text-brand shrink-0" aria-hidden="true" />
            <span class="hidden max-w-[110px] truncate sm:inline">
              {authCtrl.user.displayName}
            </span>
          </button>
        {:else}
          <Button href="/login" variant="primary" size="sm">
            <LogIn size={16} aria-hidden="true" />
            <span>Sign in</span>
          </Button>
        {/if}
      </div>
    </div>
  </header>

  <!-- PWA Update Notification Bar -->
  {#if pwaService.updateAvailable}
    <div
      class="border-b border-line bg-brand-soft px-4 py-2.5 text-sm font-medium text-ink"
      role="status"
    >
      <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
        <span>A new version of the app is ready.</span>
        <Button variant="primary" size="sm" onclick={() => pwaService.applyUpdate()}>
          <RefreshCw size={15} aria-hidden="true" />
          <span>Refresh Now</span>
        </Button>
      </div>
    </div>
  {/if}

  <!-- Global Error Stack -->
  {#if $errorCtrl.length > 0}
    <div class="mx-auto mt-4 w-full max-w-6xl space-y-2 px-4 sm:px-6 lg:px-8" role="alert">
      {#each $errorCtrl as err (err.id)}
        <div
          class="flex items-center justify-between gap-3 rounded-2xl border border-danger/30 bg-surface px-4 py-3 text-sm text-ink"
        >
          <div class="flex min-w-0 items-center gap-2.5">
            <AlertCircle size={18} class="shrink-0 text-danger" aria-hidden="true" />
            <span class="break-words">{err.message}</span>
          </div>
          <Button variant="ghost" size="sm" onclick={() => errorCtrl.dismiss(err.id)}>
            Dismiss
          </Button>
        </div>
      {/each}
    </div>
  {/if}

  <!-- Main Scrollable Viewport (extra bottom clearance for fixed mobile tab bar) -->
  <main class="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-24 sm:px-6 sm:pt-7 lg:px-8 lg:pb-12">
    {@render children()}
  </main>

  <!-- Fixed Mobile & Tablet Bottom Tab Bar (Natural Thumb Zone, 64px + safe-area) -->
  <nav
    class="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/92 backdrop-blur-md pb-[env(safe-area-inset-bottom)] lg:hidden"
    aria-label="Bottom Navigation"
  >
    <div class="grid h-16 grid-cols-4 items-center px-1">
      {#each navItems as item (item.href)}
        {@const active = isActive(item.href, $page.url.pathname)}
        {@const NavIcon = item.icon}
        <a
          href={item.href}
          aria-current={active ? 'page' : undefined}
          class={cn(
            'relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl no-underline touch-manipulation',
            'transition-[color,transform] duration-150 active:scale-95',
            active ? 'text-brand' : 'text-muted'
          )}
        >
          <span class="relative inline-flex items-center justify-center">
            <NavIcon size={22} strokeWidth={active ? 2.25 : 1.85} aria-hidden="true" />
            {#if item.href === '/notes' && notesCtrl.pendingSyncCount > 0}
              <span
                class="absolute -right-3 -top-1 font-mono text-[10px] font-bold tabular-nums text-warning"
              >
                {notesCtrl.pendingSyncCount}
              </span>
            {/if}
          </span>
          <span class="text-[11px] font-medium tracking-tight leading-none">{item.label}</span>
        </a>
      {/each}
    </div>
  </nav>
</div>

<!-- Touch-First Account & Quick Controls Bottom Sheet (Replaces desktop dropdown menus) -->
<Sheet
  bind:open={accountSheetOpen}
  title={authCtrl.user?.displayName ?? 'Account'}
  description={authCtrl.user?.email ?? 'Signed in session'}
>
  <div class="space-y-3">
    <div class="flex min-h-[56px] items-center justify-between rounded-2xl border border-line bg-canvas px-4">
      <div class="space-y-0.5">
        <p class="text-sm font-medium text-ink">Dark Mode</p>
        <p class="text-xs text-muted">Switch light or obsidian dark canvas</p>
      </div>
      <Switch
        checked={themeCtrl.mode === 'dark'}
        ariaLabel="Toggle dark mode"
        onCheckedChange={(checked) => themeCtrl.setTheme(checked ? 'dark' : 'light')}
      />
    </div>

    {#if pwaService.installAvailable}
      <button
        type="button"
        onclick={() => {
          accountSheetOpen = false;
          void pwaService.promptInstall();
        }}
        class="flex min-h-[56px] w-full cursor-pointer items-center justify-between rounded-2xl border border-line bg-canvas px-4 text-left transition-colors active:bg-subtle hover:bg-subtle touch-manipulation"
      >
        <span class="flex items-center gap-3 text-sm font-medium text-ink">
          <Download size={18} class="text-brand" aria-hidden="true" />
          <span>Install App to Home Screen</span>
        </span>
        <ChevronRight size={18} class="text-muted" aria-hidden="true" />
      </button>
    {/if}

    <a
      href="/settings"
      onclick={() => (accountSheetOpen = false)}
      class="flex min-h-[56px] w-full items-center justify-between rounded-2xl border border-line bg-canvas px-4 text-sm font-medium text-ink no-underline transition-colors active:bg-subtle hover:bg-subtle touch-manipulation"
    >
      <span class="flex items-center gap-3">
        <Settings size={18} class="text-muted" aria-hidden="true" />
        <span>App Settings & Storage</span>
      </span>
      <ChevronRight size={18} class="text-muted" aria-hidden="true" />
    </a>

    <Separator />

    <div class="flex items-center justify-between px-1 text-xs text-muted">
      <span class="font-mono tabular-nums">Version {configCtrl.config.version}</span>
      <span class="capitalize">{configCtrl.config.appEnv}</span>
    </div>
  </div>

  {#snippet footer()}
    <Button
      variant="destructive"
      size="lg"
      class="w-full"
      onclick={() => {
        accountSheetOpen = false;
        void authCtrl.logout();
      }}
    >
      <LogOut size={18} aria-hidden="true" />
      <span>Sign out</span>
    </Button>
  {/snippet}
</Sheet>
