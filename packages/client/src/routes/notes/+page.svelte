<script lang="ts">
  import { onMount } from 'svelte';
  import {
    Check,
    CheckCircle2,
    Clock,
    CloudOff,
    Info,
    Plus,
    RefreshCw,
    Search,
    Trash2,
  } from '@lucide/svelte';
  import { Button, Card, Input, Separator, Tabs, Textarea, cn } from '$lib/components/ui/index.js';
  import { notesCtrl } from '$lib/controllers/NotesCtrl.svelte.js';
  import { authCtrl } from '$lib/controllers/AuthCtrl.svelte.js';
  import { configCtrl } from '$lib/controllers/ConfigCtrl.svelte.js';
  import { pwaService } from '$lib/services/pwa.svelte.js';

  let title = $state('');
  let content = $state('');
  let searchQuery = $state('');
  let activeFilter = $state<'all' | 'active' | 'completed'>('all');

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

  let counts = $derived.by(() => {
    const all = notesCtrl.notes.length;
    const completed = notesCtrl.notes.filter((n) => n.completed).length;
    return { all, active: all - completed, completed };
  });

  let filteredNotes = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase();
    return notesCtrl.notes.filter((note) => {
      if (activeFilter === 'active' && note.completed) return false;
      if (activeFilter === 'completed' && !note.completed) return false;
      if (!q) return true;
      return (
        note.title.toLowerCase().includes(q) ||
        note.content.toLowerCase().includes(q)
      );
    });
  });

  let filterTabs = $derived([
    { value: 'all', label: 'All', count: counts.all },
    { value: 'active', label: 'Active', count: counts.active },
    { value: 'completed', label: 'Completed', count: counts.completed },
  ]);
</script>

<div class="space-y-6">
  <!-- Header Row -->
  <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div class="space-y-1">
      <h1 class="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
        Offline-First Notes
      </h1>
      <p class="text-sm text-muted">
        Works 100% offline with IndexedDB and a durable sync queue that flushes automatically on reconnect.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-3 shrink-0">
      {#if notesCtrl.pendingSyncCount > 0}
        <span
          class="inline-flex items-center gap-1.5 font-mono text-xs font-medium tabular-nums text-warning"
          data-testid="pending-sync-badge"
        >
          <CloudOff size={14} aria-hidden="true" />
          <span>{notesCtrl.pendingSyncCount} pending sync</span>
        </span>
      {:else}
        <span class="inline-flex items-center gap-1.5 text-xs font-medium text-success">
          <CheckCircle2 size={14} aria-hidden="true" />
          <span>All synced</span>
        </span>
      {/if}

      <Button
        variant="outline"
        size="sm"
        disabled={!pwaService.isOnline || !authCtrl.isAuthenticated || notesCtrl.syncing}
        onclick={() => notesCtrl.flushSyncQueue()}
      >
        <RefreshCw
          size={14}
          class={notesCtrl.syncing ? 'animate-spin' : ''}
          aria-hidden="true"
        />
        <span>{notesCtrl.syncing ? 'Syncing...' : 'Sync Now'}</span>
      </Button>
    </div>
  </div>

  <!-- Guest Mode Info Notice -->
  {#if !authCtrl.isAuthenticated}
    <div
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-subtle/70 px-4 py-3 text-sm text-muted"
    >
      <div class="flex items-center gap-2.5">
        <Info size={16} class="shrink-0 text-brand" aria-hidden="true" />
        <p>
          Running in <strong class="font-medium text-ink">local guest mode</strong>. Notes persist in
          IndexedDB on this device.
        </p>
      </div>
      <a
        href="/login"
        class="text-sm font-medium text-brand hover:underline whitespace-nowrap shrink-0"
      >
        Sign in to sync across devices
      </a>
    </div>
  {/if}

  <!-- Two-Column Workspace: Sticky Composer + Searchable Notes Feed -->
  <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
    <!-- Composer Panel -->
    <div class="lg:sticky lg:top-24 lg:col-span-5 xl:col-span-4">
      <Card>
        <h2 class="font-display text-base font-semibold text-ink">New Note</h2>
        <p class="mt-1 text-xs text-muted">Saved immediately to local storage, online or offline.</p>

        <Separator class="my-4" />

        <form class="space-y-4" onsubmit={handleAdd}>
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <label for="note-title" class="text-xs font-medium text-ink">Title</label>
              <span class="font-mono text-[11px] tabular-nums text-muted">
                {title.length}/{configCtrl.config.limits.maxNoteTitleLength}
              </span>
            </div>
            <Input
              id="note-title"
              type="text"
              bind:value={title}
              maxlength={configCtrl.config.limits.maxNoteTitleLength}
              placeholder="Add an offline-capable note..."
              autocomplete="off"
              data-form-type="other"
              spellcheck={false}
              required
            />
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <label for="note-content" class="text-xs font-medium text-ink">Details</label>
              <span class="font-mono text-[11px] tabular-nums text-muted">
                {content.length}/{configCtrl.config.limits.maxNoteBodyLength}
              </span>
            </div>
            <Textarea
              id="note-content"
              rows={4}
              bind:value={content}
              maxlength={configCtrl.config.limits.maxNoteBodyLength}
              placeholder="Optional context, checklist notes, or offline scratchpad..."
              autocomplete="off"
              data-form-type="other"
              spellcheck={false}
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            class="w-full"
            data-testid="add-note-btn"
          >
            <Plus size={16} aria-hidden="true" />
            <span>Add Note</span>
          </Button>
        </form>
      </Card>
    </div>

    <!-- Notes Feed Panel -->
    <section class="space-y-4 lg:col-span-7 xl:col-span-8" aria-label="Notes">
      <!-- Filter & Search Toolbar -->
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="relative flex-1 sm:max-w-xs">
          <Search
            size={15}
            class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            bind:value={searchQuery}
            placeholder="Filter notes..."
            aria-label="Filter notes"
            autocomplete="off"
            data-form-type="other"
            spellcheck={false}
            class="h-9 pl-9 text-xs"
          />
        </div>

        <Tabs
          bind:value={activeFilter}
          items={filterTabs}
          class="w-auto"
          listClass="w-full sm:w-auto"
        />
      </div>

      <!-- Populated / Loading / Empty List -->
      {#if notesCtrl.loading && notesCtrl.notes.length === 0}
        <Card padded={false} class="divide-y divide-line">
          {#each [1, 2, 3] as idx (idx)}
            <div class="flex items-start gap-3.5 p-4 animate-pulse">
              <div class="mt-0.5 h-5 w-5 rounded-md bg-subtle"></div>
              <div class="flex-1 space-y-2">
                <div class="h-4 w-48 rounded bg-subtle"></div>
                <div class="h-3 w-full max-w-md rounded bg-subtle"></div>
              </div>
            </div>
          {/each}
        </Card>
      {:else if notesCtrl.notes.length === 0}
        <Card class="py-12 text-center">
          <p class="font-display text-base font-semibold text-ink">No notes yet</p>
          <p class="mt-1 text-sm text-muted">
            Create your first note in the composer—even while offline.
          </p>
        </Card>
      {:else if filteredNotes.length === 0}
        <Card class="py-10 text-center">
          <p class="font-display text-sm font-semibold text-ink">No matching notes</p>
          <p class="mt-1 text-xs text-muted">Try adjusting your search query or status filter.</p>
          <div class="mt-4">
            <Button
              variant="outline"
              size="sm"
              onclick={() => {
                searchQuery = '';
                activeFilter = 'all';
              }}
            >
              Reset Filters
            </Button>
          </div>
        </Card>
      {:else}
        <Card padded={false} class="divide-y divide-line overflow-hidden">
          {#each filteredNotes as note (note.id)}
            <article
              class="group flex items-start justify-between gap-4 p-4 transition-colors duration-150 hover:bg-subtle/40 sm:p-5"
            >
              <div class="flex min-w-0 flex-1 items-start gap-3.5">
                <button
                  type="button"
                  aria-label={note.completed ? 'Mark incomplete' : 'Mark complete'}
                  aria-pressed={note.completed}
                  onclick={() => notesCtrl.toggleNote(note.id)}
                  class={cn(
                    'mt-0.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md border transition-colors duration-150',
                    note.completed
                      ? 'border-brand bg-brand text-brand-contrast'
                      : 'border-muted/50 bg-canvas text-transparent hover:border-brand'
                  )}
                >
                  <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                </button>

                <div class="min-w-0 flex-1 space-y-1">
                  <h3
                    class={cn(
                      'font-display text-sm font-semibold leading-snug text-ink sm:text-base',
                      note.completed && 'text-muted line-through'
                    )}
                  >
                    {note.title}
                  </h3>

                  {#if note.content}
                    <p class="text-sm leading-relaxed text-muted whitespace-pre-wrap break-words">
                      {note.content}
                    </p>
                  {/if}

                  <div class="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs text-muted">
                    <span class="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Clock size={12} aria-hidden="true" />
                      <span>Updated {new Date(note.updatedAt).toLocaleString()}</span>
                    </span>
                    {#if note.pendingSync}
                      <span aria-hidden="true">·</span>
                      <span class="font-medium text-warning">Pending sync</span>
                    {/if}
                  </div>
                </div>
              </div>

              <Button
                variant="ghost"
                size="icon"
                aria-label="Delete note"
                onclick={() => notesCtrl.deleteNote(note.id)}
                class="h-8 w-8 text-muted hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 size={15} aria-hidden="true" />
              </Button>
            </article>
          {/each}
        </Card>
      {/if}
    </section>
  </div>
</div>
