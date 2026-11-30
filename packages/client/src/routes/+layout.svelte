<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import { Dialog as BitsDialog, DropdownMenu, Tooltip } from 'bits-ui';
  import {
    AlertCircle,
    ChevronDown,
    Download,
    FlaskConical,
    House,
    LogIn,
    LogOut,
    Menu,
    Moon,
    NotebookText,
    RefreshCw,
    Settings,
    Sun,
    User,
    Wifi,
    WifiOff,
    X,
  } from '@lucide/svelte';
  import { Button, Separator, cn } from '$lib/components/ui/index.js';
  import { configCtrl } from '$lib/controllers/ConfigCtrl.svelte.js';
  import { authCtrl } from '$lib/controllers/AuthCtrl.svelte.js';
  import { themeCtrl } from '$lib/controllers/ThemeCtrl.svelte.js';
  import { notesCtrl } from '$lib/controllers/NotesCtrl.svelte.js';
  import { errorCtrl } from '$lib/controllers/ErrorCtrl.svelte.js';
  import { pwaService } from '$lib/services/pwa.svelte.js';

  let { children } = $props();
  let mobileMenuOpen = $state(false);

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
    { href: '/', label: 'Overview', icon: House },
    { href: '/notes', label: 'Offline Notes', icon: NotebookText },
    { href: '/offline-lab', label: 'PWA Lab', icon: FlaskConical },
    { href: '/settings', label: 'Settings', icon: Settings },
  ];

  const routeMeta: Record<string, { section: string; title: string }> = {
    '/': { section: 'Workspace', title: 'Overview' },
    '/notes': { section: 'Workspace', title: 'Offline Notes' },
    '/offline-lab': { section: 'Diagnostics', title: 'PWA Lab' },
    '/settings': { section: 'Preferences', title: 'Settings' },
    '/login': { section: 'Account', title: 'Authentication' },
  };

  let currentBreadcrumb = $derived(
    routeMeta[$page.url.pathname] ?? { section: 'Workspace', title: 'App' }
  );

  function isActive(href: string, pathname: string): boolean {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  }
</script>

<Tooltip.Provider delayDuration={250}>
  <div class="flex min-h-dvh bg-canvas text-ink">
    <!-- Persistent Desktop Workspace Sidebar -->
    <aside
      class="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-line lg:bg-surface"
    >
      <div class="flex h-16 items-center px-5">
        <a
          href="/"
          class="flex items-center gap-2.5 text-ink no-underline transition-opacity hover:opacity-85 whitespace-nowrap shrink-0"
        >
          <span
            class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-contrast font-display text-xs font-bold tracking-tight"
            aria-hidden="true"
          >
            S
          </span>
          <span class="truncate font-display text-sm font-bold tracking-tight max-w-[168px]">
            {configCtrl.config.appName}
          </span>
        </a>
      </div>

      <Separator />

      <nav class="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main Navigation">
        {#each navItems as item (item.href)}
          {@const active = isActive(item.href, $page.url.pathname)}
          {@const NavIcon = item.icon}
          <a
            href={item.href}
            class={cn(
              'flex h-10 items-center justify-between gap-3 rounded-lg px-3 text-sm font-medium no-underline transition-colors duration-150 whitespace-nowrap',
              active
                ? 'bg-brand-soft text-brand'
                : 'text-muted hover:bg-subtle hover:text-ink'
            )}
            aria-current={active ? 'page' : undefined}
          >
            <span class="flex items-center gap-2.5 truncate">
              <NavIcon size={17} class="shrink-0" aria-hidden="true" />
              <span class="truncate">{item.label}</span>
            </span>
            {#if item.href === '/notes' && notesCtrl.pendingSyncCount > 0}
              <span class="font-mono text-xs font-semibold tabular-nums text-warning">
                {notesCtrl.pendingSyncCount}
              </span>
            {/if}
          </a>
        {/each}
      </nav>

      <div class="space-y-3 border-t border-line p-4">
        {#if pwaService.installAvailable}
          <Button
            variant="secondary"
            size="sm"
            class="w-full"
            onclick={() => pwaService.promptInstall()}
          >
            <Download size={15} aria-hidden="true" />
            <span>Install App</span>
          </Button>
        {/if}

        <div class="flex items-center justify-between text-xs text-muted">
          <span class="truncate font-mono tabular-nums">v{configCtrl.config.version}</span>
          <span class="capitalize">{configCtrl.config.appEnv}</span>
        </div>
      </div>
    </aside>

    <!-- Main Viewport Column -->
    <div class="flex min-w-0 flex-1 flex-col">
      <!-- Top Contextual Bar -->
      <header
        class="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface/90 px-4 backdrop-blur-md sm:px-6 lg:px-8"
      >
        <div class="flex min-w-0 items-center gap-3">
          <!-- Mobile Drawer Trigger -->
          <Button
            variant="ghost"
            size="icon"
            class="lg:hidden"
            aria-label="Open navigation menu"
            onclick={() => (mobileMenuOpen = true)}
          >
            <Menu size={18} aria-hidden="true" />
          </Button>

          <!-- Contextual Breadcrumb -->
          <div class="flex min-w-0 items-center gap-2 text-sm whitespace-nowrap">
            <span class="hidden text-muted sm:inline">{currentBreadcrumb.section}</span>
            <span class="hidden text-muted/50 sm:inline" aria-hidden="true">/</span>
            <span class="truncate font-display font-semibold text-ink">
              {currentBreadcrumb.title}
            </span>
          </div>
        </div>

        <div class="flex items-center gap-3 sm:gap-4 shrink-0">
          <!-- Live Network Connectivity Telemetry (strictly unique testid across viewports) -->
          <div
            class={cn(
              'inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0',
              pwaService.isOnline ? 'text-success' : 'text-warning'
            )}
            data-testid="network-status"
          >
            {#if pwaService.isOnline}
              <Wifi size={14} aria-hidden="true" />
              <span>Online</span>
            {:else}
              <WifiOff size={14} aria-hidden="true" />
              <span>Offline</span>
            {/if}
          </div>

          <Separator orientation="vertical" class="h-4" />

          <!-- Theme Switcher with Bits UI Tooltip -->
          <Tooltip.Root>
            <Tooltip.Trigger>
              {#snippet child({ props })}
                <button
                  {...props}
                  type="button"
                  aria-label="Toggle theme"
                  onclick={() => themeCtrl.toggle()}
                  class="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors duration-150 hover:bg-subtle hover:text-ink"
                >
                  {#if themeCtrl.mode === 'light'}
                    <Moon size={16} aria-hidden="true" />
                  {:else}
                    <Sun size={16} aria-hidden="true" />
                  {/if}
                </button>
              {/snippet}
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content
                sideOffset={6}
                class="z-50 rounded-md border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink shadow-md"
              >
                {themeCtrl.mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>

          <!-- Primary Auth Action or Bits UI Account Dropdown -->
          {#if authCtrl.isAuthenticated && authCtrl.user}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger>
                {#snippet child({ props })}
                  <button
                    {...props}
                    type="button"
                    class="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink transition-colors duration-150 hover:bg-subtle whitespace-nowrap shrink-0"
                  >
                    <User size={15} class="text-muted shrink-0" aria-hidden="true" />
                    <span class="hidden max-w-[120px] truncate sm:inline">
                      {authCtrl.user?.displayName}
                    </span>
                    <ChevronDown size={14} class="text-muted shrink-0" aria-hidden="true" />
                  </button>
                {/snippet}
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={8}
                  class="z-50 min-w-[220px] rounded-xl border border-line bg-surface p-1.5 text-ink shadow-lg"
                >
                  <div class="px-2.5 py-2">
                    <p class="truncate text-sm font-semibold text-ink">
                      {authCtrl.user.displayName}
                    </p>
                    <p class="truncate text-xs text-muted">{authCtrl.user.email}</p>
                  </div>
                  <DropdownMenu.Separator class="my-1 h-px bg-line" />
                  <DropdownMenu.Item
                    class="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-ink outline-none transition-colors data-[highlighted]:bg-subtle"
                  >
                    {#snippet child({ props })}
                      <a {...props} href="/settings" class="flex items-center gap-2 no-underline text-ink">
                        <Settings size={15} class="text-muted" aria-hidden="true" />
                        <span>Settings</span>
                      </a>
                    {/snippet}
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    onSelect={() => void authCtrl.logout()}
                    class="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-danger outline-none transition-colors data-[highlighted]:bg-danger-soft"
                  >
                    <LogOut size={15} aria-hidden="true" />
                    <span>Sign out</span>
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          {:else}
            <Button href="/login" variant="primary" size="sm">
              <LogIn size={15} aria-hidden="true" />
              <span>Sign in</span>
            </Button>
          {/if}
        </div>
      </header>

      <!-- PWA Update Notification -->
      {#if pwaService.updateAvailable}
        <div
          class="flex flex-wrap items-center justify-center gap-3 border-b border-line bg-brand-soft px-4 py-2.5 text-sm font-medium text-ink"
          role="status"
        >
          <span>A new version of the application is ready.</span>
          <Button variant="primary" size="sm" onclick={() => pwaService.applyUpdate()}>
            <RefreshCw size={14} aria-hidden="true" />
            <span>Refresh Now</span>
          </Button>
        </div>
      {/if}

      <!-- Global Error Stack -->
      {#if $errorCtrl.length > 0}
        <div class="mx-auto mt-4 w-full max-w-6xl space-y-2 px-4 sm:px-6 lg:px-8" role="alert">
          {#each $errorCtrl as err (err.id)}
            <div
              class="flex items-center justify-between gap-4 rounded-xl border border-danger/30 bg-surface px-4 py-3 text-sm text-ink"
            >
              <div class="flex items-center gap-2.5 min-w-0">
                <AlertCircle size={16} class="shrink-0 text-danger" aria-hidden="true" />
                <span class="truncate">{err.message}</span>
              </div>
              <Button variant="ghost" size="sm" onclick={() => errorCtrl.dismiss(err.id)}>
                Dismiss
              </Button>
            </div>
          {/each}
        </div>
      {/if}

      <!-- Main Route Viewport -->
      <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {@render children()}
      </main>
    </div>
  </div>

  <!-- Mobile Navigation Drawer (Bits UI Dialog) -->
  <BitsDialog.Root bind:open={mobileMenuOpen}>
    <BitsDialog.Portal>
      <BitsDialog.Overlay class="fixed inset-0 z-50 bg-ink/40 backdrop-blur-xs lg:hidden" />
      <BitsDialog.Content
        class="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-line bg-surface text-ink shadow-xl focus:outline-none lg:hidden"
      >
        <div class="flex h-16 items-center justify-between border-b border-line px-5">
          <BitsDialog.Title class="flex items-center gap-2.5 font-display text-sm font-bold text-ink">
            <span
              class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-contrast text-xs font-bold"
              aria-hidden="true"
            >
              S
            </span>
            <span class="truncate">{configCtrl.config.appName}</span>
          </BitsDialog.Title>
          <BitsDialog.Close
            class="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-ink"
            aria-label="Close navigation menu"
          >
            <X size={16} aria-hidden="true" />
          </BitsDialog.Close>
        </div>

        <nav class="flex-1 space-y-1 p-3" aria-label="Mobile Navigation">
          {#each navItems as item (item.href)}
            {@const active = isActive(item.href, $page.url.pathname)}
            {@const NavIcon = item.icon}
            <a
              href={item.href}
              onclick={() => (mobileMenuOpen = false)}
              class={cn(
                'flex h-11 items-center justify-between gap-3 rounded-lg px-3 text-sm font-medium no-underline transition-colors',
                active ? 'bg-brand-soft text-brand' : 'text-muted hover:bg-subtle hover:text-ink'
              )}
            >
              <span class="flex items-center gap-2.5">
                <NavIcon size={17} aria-hidden="true" />
                <span>{item.label}</span>
              </span>
              {#if item.href === '/notes' && notesCtrl.pendingSyncCount > 0}
                <span class="font-mono text-xs font-semibold tabular-nums text-warning">
                  {notesCtrl.pendingSyncCount}
                </span>
              {/if}
            </a>
          {/each}
        </nav>

        {#if pwaService.installAvailable}
          <div class="border-t border-line p-4">
            <Button
              variant="secondary"
              size="md"
              class="w-full"
              onclick={() => {
                mobileMenuOpen = false;
                void pwaService.promptInstall();
              }}
            >
              <Download size={15} aria-hidden="true" />
              <span>Install App</span>
            </Button>
          </div>
        {/if}
      </BitsDialog.Content>
    </BitsDialog.Portal>
  </BitsDialog.Root>
</Tooltip.Provider>
