<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { configCtrl } from '$lib/controllers/ConfigCtrl.svelte.js';
  import { authCtrl } from '$lib/controllers/AuthCtrl.svelte.js';
  import { pwaService } from '$lib/services/pwa.svelte.js';
</script>

<section class="hero">
  <div class="badge badge-primary">Offline-First SvelteKit SPA + ExpressJS</div>
  <h1>{configCtrl.config.appName}</h1>
  <p class="subtitle">
    A general-purpose monorepo boilerplate featuring SvelteKit (<code>ssr = false</code>),
    ExpressJS as the single source of truth for configuration, JWT + CSRF auth, Drizzle + SQLite,
    and full IndexedDB + Service Worker offline support.
  </p>
  <div class="cta-row">
    <a href="/notes" class="btn btn-primary">
      <Icon name="notes" size={16} />
      <span>Try Offline Notes Demo</span>
    </a>
    <a href="/offline-lab" class="btn">
      <Icon name="lab" size={16} />
      <span>Open PWA Lab</span>
    </a>
    {#if !authCtrl.isAuthenticated}
      <a href="/login" class="btn">
        <Icon name="login" size={16} />
        <span>Sign In</span>
      </a>
    {/if}
  </div>
</section>

<section class="grid">
  <article class="card">
    <h2>Server Config (Single Source of Truth)</h2>
    <p class="muted">
      Loaded from <code>GET /app-config</code> (source: <strong>{configCtrl.source}</strong>)
    </p>
    <dl class="kv">
      <div><dt>Environment</dt><dd>{configCtrl.config.appEnv}</dd></div>
      <div><dt>Version</dt><dd>{configCtrl.config.version}</dd></div>
      <div><dt>Offline Sync</dt><dd>{configCtrl.config.features.offlineSync ? 'Enabled' : 'Disabled'}</dd></div>
      <div><dt>Registration</dt><dd>{configCtrl.config.features.registration ? 'Enabled' : 'Disabled'}</dd></div>
    </dl>
  </article>

  <article class="card">
    <h2>Runtime & PWA Status</h2>
    <p class="muted">Live browser connectivity and Service Worker lifecycle</p>
    <dl class="kv">
      <div><dt>Network</dt><dd>{pwaService.isOnline ? 'Online' : 'Offline'}</dd></div>
      <div><dt>Service Worker</dt><dd>{pwaService.swStatus}</dd></div>
      <div><dt>Display Mode</dt><dd>{pwaService.isStandalone ? 'Standalone PWA' : 'Browser Tab'}</dd></div>
      <div><dt>User</dt><dd>{authCtrl.user ? authCtrl.user.email : 'Guest (Local-Only)'}</dd></div>
    </dl>
  </article>
</section>

<style>
  .hero {
    padding: 1.5rem 0 2rem;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.9rem;
  }

  h1 {
    margin: 0;
    font-size: clamp(1.75rem, 3vw, 2.4rem);
    line-height: 1.15;
  }

  .subtitle {
    margin: 0;
    max-width: 68ch;
    color: var(--text-muted);
  }

  .cta-row {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
    margin-top: 0.25rem;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 1rem;
  }

  h2 {
    margin: 0 0 0.35rem;
    font-size: 1.1rem;
  }

  .muted {
    margin: 0 0 1rem;
    font-size: 0.88rem;
    color: var(--text-muted);
  }

  .kv {
    margin: 0;
    display: grid;
    gap: 0.5rem;
  }

  .kv > div {
    display: flex;
    justify-content: space-between;
    padding-bottom: 0.4rem;
    border-bottom: 1px solid var(--border-color);
    font-size: 0.9rem;
  }

  dt {
    color: var(--text-muted);
  }

  dd {
    margin: 0;
    font-weight: 600;
  }
</style>
