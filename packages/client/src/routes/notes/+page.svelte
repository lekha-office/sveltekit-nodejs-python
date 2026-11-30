<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { notesCtrl } from '$lib/controllers/NotesCtrl.svelte.js';
  import { authCtrl } from '$lib/controllers/AuthCtrl.svelte.js';
  import { configCtrl } from '$lib/controllers/ConfigCtrl.svelte.js';
  import { pwaService } from '$lib/services/pwa.svelte.js';

  let title = $state('');
  let content = $state('');

  onMount(() => {
    void notesCtrl.loadNotes();
  });

  async function handleAdd(e: SubmitEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await notesCtrl.createNote(title, content);
    title = '';
    content = '';
  }
</script>

<div class="page-head">
  <div>
    <h1>Offline-First Notes</h1>
    <p class="muted">
      Works 100% offline using IndexedDB + a durable sync queue. Changes sync automatically on reconnect.
    </p>
  </div>
  <div class="sync-controls">
    {#if notesCtrl.pendingSyncCount > 0}
      <span class="badge badge-warning" data-testid="pending-sync-badge">
        {notesCtrl.pendingSyncCount} pending sync
      </span>
    {:else}
      <span class="badge badge-success">All synced</span>
    {/if}

    <button
      type="button"
      class="btn"
      disabled={!pwaService.isOnline || !authCtrl.isAuthenticated || notesCtrl.syncing}
      onclick={() => notesCtrl.flushSyncQueue()}
    >
      <Icon name="sync" size={16} />
      <span>{notesCtrl.syncing ? 'Syncing...' : 'Sync Now'}</span>
    </button>
  </div>
</div>

{#if !authCtrl.isAuthenticated}
  <div class="card notice">
    <p>
      You are currently in <strong>local guest mode</strong>. Notes are saved to IndexedDB on this device.
      <a href="/login">Sign in</a> to sync across devices with the Express backend.
    </p>
  </div>
{/if}

<form class="card form" onsubmit={handleAdd}>
  <div class="field">
    <label for="note-title">Title</label>
    <input
      id="note-title"
      class="input"
      type="text"
      bind:value={title}
      maxlength={configCtrl.config.limits.maxNoteTitleLength}
      placeholder="Add an offline-capable note..."
      autocomplete="off"
      data-form-type="other"
      spellcheck="false"
      required
    />
  </div>
  <div class="field">
    <label for="note-content">Details</label>
    <textarea
      id="note-content"
      class="textarea"
      rows="2"
      bind:value={content}
      maxlength={configCtrl.config.limits.maxNoteBodyLength}
      placeholder="Optional details..."
      autocomplete="off"
      data-form-type="other"
      spellcheck="false"
    ></textarea>
  </div>
  <div>
    <button type="submit" class="btn btn-primary" data-testid="add-note-btn">
      <Icon name="plus" size={16} />
      <span>Add Note</span>
    </button>
  </div>
</form>

<section class="notes-list" aria-label="Notes">
  {#if notesCtrl.loading && notesCtrl.notes.length === 0}
    <p class="muted">Loading local notes...</p>
  {:else if notesCtrl.notes.length === 0}
    <div class="card empty">
      <p class="muted">No notes yet. Create one above—even while offline!</p>
    </div>
  {:else}
    {#each notesCtrl.notes as note (note.id)}
      <article class="card note-card" class:completed={note.completed}>
        <div class="note-main">
          <button
            type="button"
            class="check-btn"
            aria-label={note.completed ? 'Mark incomplete' : 'Mark complete'}
            onclick={() => notesCtrl.toggleNote(note.id)}
          >
            {#if note.completed}
              <Icon name="check" size={16} />
            {/if}
          </button>
          <div>
            <h3>{note.title}</h3>
            {#if note.content}
              <p>{note.content}</p>
            {/if}
            <div class="meta">
              <span>Updated {new Date(note.updatedAt).toLocaleString()}</span>
              {#if note.pendingSync}
                <span class="badge badge-warning">Pending sync</span>
              {/if}
            </div>
          </div>
        </div>
        <button
          type="button"
          class="btn btn-danger"
          aria-label="Delete note"
          onclick={() => notesCtrl.deleteNote(note.id)}
        >
          <Icon name="trash" size={16} />
        </button>
      </article>
    {/each}
  {/if}
</section>

<style>
  .page-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    flex-wrap: wrap;
    margin-bottom: 1.25rem;
  }

  h1 {
    margin: 0 0 0.25rem;
    font-size: 1.6rem;
  }

  .muted {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .sync-controls {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }

  .notice {
    margin-bottom: 1rem;
    background: var(--color-primary-soft);
  }

  .notice p {
    margin: 0;
    font-size: 0.9rem;
  }

  .form {
    display: grid;
    gap: 0.9rem;
    margin-bottom: 1.25rem;
  }

  .field {
    display: grid;
    gap: 0.35rem;
  }

  label {
    font-size: 0.85rem;
    font-weight: 600;
  }

  .notes-list {
    display: grid;
    gap: 0.75rem;
  }

  .note-card {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
  }

  .note-main {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
  }

  .check-btn {
    width: 24px;
    height: 24px;
    border-radius: 6px;
    border: 2px solid var(--color-primary);
    background: transparent;
    color: var(--color-primary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    margin-top: 2px;
  }

  .note-card.completed h3 {
    text-decoration: line-through;
    color: var(--text-muted);
  }

  h3 {
    margin: 0 0 0.25rem;
    font-size: 1rem;
  }

  .note-main p {
    margin: 0 0 0.5rem;
    font-size: 0.9rem;
    color: var(--text-muted);
  }

  .meta {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.78rem;
    color: var(--text-muted);
  }
</style>
