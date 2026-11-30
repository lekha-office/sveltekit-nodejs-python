<script lang="ts">
  import { themeCtrl } from '$lib/controllers/ThemeCtrl.svelte.js';
  import { authCtrl } from '$lib/controllers/AuthCtrl.svelte.js';
  import { configCtrl } from '$lib/controllers/ConfigCtrl.svelte.js';
  import { clientDb } from '$lib/db/clientDb.js';
  import { downloadService } from '$lib/services/downloadService.js';

  let cleared = $state(false);

  async function exportNotes() {
    const notes = await clientDb.notes.toArray();
    const blob = new Blob([JSON.stringify(notes, null, 2)], { type: 'application/json' });
    await downloadService.download(blob, 'offline-notes-backup.json');
  }

  async function clearLocalData() {
    await clientDb.notes.clear();
    await clientDb.syncQueue.clear();
    await clientDb.cacheEntries.clear();
    cleared = true;
  }
</script>

<h1>Settings</h1>

<div class="stack">
  <section class="card">
    <h2>Appearance</h2>
    <p class="muted">Theme tokens use semantic CSS variables in <code>src/app.css</code>.</p>
    <div class="row">
      <button
        type="button"
        class="btn"
        class:btn-primary={themeCtrl.mode === 'light'}
        onclick={() => themeCtrl.setTheme('light')}
      >
        Light Mode
      </button>
      <button
        type="button"
        class="btn"
        class:btn-primary={themeCtrl.mode === 'dark'}
        onclick={() => themeCtrl.setTheme('dark')}
      >
        Dark Mode
      </button>
    </div>
  </section>

  <section class="card">
    <h2>Local Offline Storage</h2>
    <p class="muted">Manage IndexedDB offline notes and pending sync queue.</p>
    <div class="row">
      <button type="button" class="btn" onclick={exportNotes}>
        Export Notes (JSON)
      </button>
      <button type="button" class="btn btn-danger" onclick={clearLocalData}>
        Clear Local IndexedDB Data
      </button>
    </div>
    {#if cleared}
      <p class="muted">Local IndexedDB stores cleared.</p>
    {/if}
  </section>

  <section class="card">
    <h2>Session & Server Info</h2>
    <p class="muted">
      Signed in as: <strong>{authCtrl.user ? `${authCtrl.user.displayName} (${authCtrl.user.email})` : 'Guest'}</strong>
    </p>
    <p class="muted">
      App Version: <strong>{configCtrl.config.version}</strong> ({configCtrl.config.appEnv})
    </p>
  </section>
</div>

<style>
  h1 {
    margin: 0 0 1rem;
    font-size: 1.6rem;
  }

  .stack {
    display: grid;
    gap: 1rem;
  }

  h2 {
    margin: 0 0 0.35rem;
    font-size: 1.05rem;
  }

  .muted {
    margin: 0 0 0.75rem;
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .row {
    display: flex;
    gap: 0.6rem;
  }
</style>
