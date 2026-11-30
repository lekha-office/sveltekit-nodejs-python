<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import Icon from '$lib/components/Icon.svelte';
  import { configCtrl } from '$lib/controllers/ConfigCtrl.svelte.js';
  import { authCtrl } from '$lib/controllers/AuthCtrl.svelte.js';
  import { themeCtrl } from '$lib/controllers/ThemeCtrl.svelte.js';
  import { notesCtrl } from '$lib/controllers/NotesCtrl.svelte.js';
  import { errorCtrl } from '$lib/controllers/ErrorCtrl.svelte.js';
  import { pwaService } from '$lib/services/pwa.svelte.js';

  let { children } = $props();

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
    { href: '/', label: 'Home', icon: 'home' as const },
    { href: '/notes', label: 'Offline Notes', icon: 'notes' as const },
    { href: '/offline-lab', label: 'PWA Lab', icon: 'lab' as const },
    { href: '/settings', label: 'Settings', icon: 'settings' as const },
  ];
</script>

<div class="app-shell">
  <header class="topbar">
    <div class="topbar-inner">
      <a href="/" class="brand">
        <span class="brand-dot" aria-hidden="true"></span>
        <span>{configCtrl.config.appName}</span>
      </a>

      <nav class="nav" aria-label="Main Navigation">
        {#each navItems as item}
          <a
            href={item.href}
            class="nav-link"
            class:active={$page.url.pathname === item.href}
          >
            <Icon name={item.icon} size={16} />
            <span>{item.label}</span>
          </a>
        {/each}
      </nav>

      <div class="actions">
        <span
          class="badge"
          class:badge-success={pwaService.isOnline}
          class:badge-warning={!pwaService.isOnline}
          data-testid="network-status"
        >
          <Icon name={pwaService.isOnline ? 'wifi' : 'wifi-off'} size={14} />
          <span>{pwaService.isOnline ? 'Online' : 'Offline'}</span>
        </span>

        {#if pwaService.installAvailable}
          <button type="button" class="btn" onclick={() => pwaService.promptInstall()}>
            <Icon name="download" size={16} />
            <span>Install</span>
          </button>
        {/if}

        <button
          type="button"
          class="btn icon-btn"
          aria-label="Toggle theme"
          onclick={() => themeCtrl.toggle()}
        >
          <Icon name={themeCtrl.mode === 'light' ? 'moon' : 'sun'} size={16} />
        </button>

        {#if authCtrl.isAuthenticated}
          <button
            type="button"
            class="btn"
            onclick={() => authCtrl.logout()}
            title="Sign out"
          >
            <Icon name="logout" size={16} />
            <span>Sign out</span>
          </button>
        {:else}
          <a href="/login" class="btn btn-primary">
            <Icon name="login" size={16} />
            <span>Sign in</span>
          </a>
        {/if}
      </div>
    </div>
  </header>

  {#if pwaService.updateAvailable}
    <div class="update-banner" role="status">
      <span>A new version of the app is ready.</span>
      <button type="button" class="btn btn-primary" onclick={() => pwaService.applyUpdate()}>
        Refresh Now
      </button>
    </div>
  {/if}

  {#if $errorCtrl.length > 0}
    <div class="error-stack" role="alert">
      {#each $errorCtrl as err (err.id)}
        <div class="error-banner">
          <span>{err.message}</span>
          <button type="button" class="btn" onclick={() => errorCtrl.dismiss(err.id)}>Dismiss</button>
        </div>
      {/each}
    </div>
  {/if}

  <main class="main-content">
    {@render children()}
  </main>
</div>

<style>
  .app-shell {
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
  }

  .topbar {
    position: sticky;
    top: 0;
    z-index: 20;
    background: var(--bg-surface);
    border-bottom: 1px solid var(--border-color);
    box-shadow: var(--shadow-sm);
  }

  .topbar-inner {
    max-width: 1120px;
    margin: 0 auto;
    padding: 0.75rem 1rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
  }

  .brand {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    font-weight: 700;
    font-size: 1.05rem;
    color: var(--text-primary);
    text-decoration: none;
  }

  .brand-dot {
    width: 10px;
    height: 10px;
    border-radius: 9999px;
    background: var(--color-primary);
  }

  .nav {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    flex-wrap: wrap;
  }

  .nav-link {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.45rem 0.75rem;
    border-radius: var(--radius-sm);
    color: var(--text-muted);
    font-weight: 600;
    font-size: 0.9rem;
    text-decoration: none;
  }

  .nav-link:hover {
    background: var(--bg-subtle);
    color: var(--text-primary);
    text-decoration: none;
  }

  .nav-link.active {
    background: var(--color-primary-soft);
    color: var(--color-primary);
  }

  .actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .icon-btn {
    padding: 0.5rem;
  }

  .update-banner {
    background: var(--color-primary-soft);
    border-bottom: 1px solid var(--border-color);
    padding: 0.6rem 1rem;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 1rem;
    font-size: 0.9rem;
    font-weight: 600;
  }

  .error-stack {
    max-width: 1120px;
    width: 100%;
    margin: 0.75rem auto 0;
    padding: 0 1rem;
    display: grid;
    gap: 0.5rem;
  }

  .error-banner {
    background: var(--bg-surface);
    border: 1px solid var(--color-danger, var(--border-color));
    color: var(--text-primary);
    border-radius: var(--radius-sm);
    padding: 0.6rem 0.9rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    font-size: 0.9rem;
  }

  .main-content {
    flex: 1;
    width: 100%;
    max-width: 1120px;
    margin: 0 auto;
    padding: 1.5rem 1rem 3rem;
  }
</style>
