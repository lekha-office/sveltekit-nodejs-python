<script lang="ts">
  import { onMount } from 'svelte';
  import type { NoteItem } from '@boilerplate/shared-lib';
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
  import { Button, Card, Input, Separator, Sheet, Tabs, Textarea, cn } from '$lib/components/ui/index.js';
  import { notesCtrl } from '$lib/controllers/NotesCtrl.svelte.js';
  import { authCtrl } from '$lib/controllers/AuthCtrl.svelte.js';
  import { configCtrl } from '$lib/controllers/ConfigCtrl.svelte.js';
  import { pwaService } from '$lib/services/pwa.svelte.js';

  let title = $state('');
  let content = $state('');
  let searchQuery = $state('');
  let activeFilter = $state<'all' | 'active' | 'completed'>('all');
  let selectedNoteId = $state<string | null>(null);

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

  let selectedNote = $derived<NoteItem | null>(
    selectedNoteId ? (notesCtrl.notes.find((n) => n.id === selectedNoteId) ?? null) : null
  );

  let noteSheetOpen = $derived(selectedNote !== null);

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
    { value: 'completed', label: 'Done', count: counts.completed },
  ]);
</script>

<div class="space-y-5 sm:space-y-6">
  <!-- Header Row -->
  <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div class="space-y-1">
      <h1 class="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
        Offline-First Notes
      </h1>
      <p class="text-sm text-muted">
        Stored locally in IndexedDB with automatic sync when connectivity returns.
      </p>
    </div>

    <div class="flex items-center justify-between gap-3 sm:justify-end shrink-0">
      {#if notesCtrl.pendingSyncCount > 0}
        <span
          class="inline-flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums text-warning"
          data-testid="pending-sync-badge"
        >
          <CloudOff size={15} aria-hidden="true" />
          <span>{notesCtrl.pendingSyncCount} pending sync</span>
        </span>
      {:else}
        <span class="inline-flex items-center gap-1.5 text-xs font-medium text-success">
          <CheckCircle2 size={15} aria-hidden="true" />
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
          size={15}
          class={notesCtrl.syncing ? 'animate-spin' : ''}
          aria-hidden="true"
        />
        <span>{notesCtrl.syncing ? 'Syncing...' : 'Sync Now'}</span>
      </Button>
    </div>
  </div>

  <!-- Guest Mode Notice -->
  {#if !authCtrl.isAuthenticated}
    <div
      class="flex flex-col gap-3 rounded-3xl liquid-glass p-4 text-sm text-muted sm:flex-row sm:items-center sm:justify-between"
      data-message-type="info"
    >
      <div class="flex items-start gap-2.5 sm:items-center">
        <Info size={18} class="mt-0.5 shrink-0 text-brand sm:mt-0" aria-hidden="true" />
        <p>
          Running in <strong class="font-semibold text-ink">local guest mode</strong>. Notes persist
          in IndexedDB on this device.
        </p>
      </div>
      <Button href="/login" variant="outline" size="sm" class="w-full sm:w-auto">
        Sign in to sync
      </Button>
    </div>
  {/if}

  <!-- Two-Column Responsive Layout: Composer + Touch-Friendly Notes List -->
  <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
    <!-- Note Composer (Always directly accessible in DOM for fast capture) -->
    <div class="lg:sticky lg:top-20 lg:col-span-5 xl:col-span-4">
      <Card>
        <h2 class="font-display text-base font-semibold text-ink">New Note</h2>
        <p class="mt-1 text-xs text-muted">Captures instantly offline or online.</p>

        <Separator class="my-4" />

        <form class="space-y-4" onsubmit={handleAdd}>
          <div class="space-y-1.5">
            <div class="flex items-center justify-between">
              <label for="note-title" class="text-sm font-medium text-ink">Title</label>
              <span class="font-mono text-xs tabular-nums text-muted">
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
              <label for="note-content" class="text-sm font-medium text-ink">Details</label>
              <span class="font-mono text-xs tabular-nums text-muted">
                {content.length}/{configCtrl.config.limits.maxNoteBodyLength}
              </span>
            </div>
            <Textarea
              id="note-content"
              rows={3}
              bind:value={content}
              maxlength={configCtrl.config.limits.maxNoteBodyLength}
              placeholder="Optional details or checklist notes..."
              autocomplete="off"
              data-form-type="other"
              spellcheck={false}
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            class="w-full"
            data-testid="add-note-btn"
          >
            <Plus size={18} aria-hidden="true" />
            <span>Add Note</span>
          </Button>
        </form>
      </Card>
    </div>

    <!-- Notes Feed -->
    <section class="space-y-4 lg:col-span-7 xl:col-span-8" aria-label="Notes">
      <!-- Search & Segmented Touch Tabs -->
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="relative flex-1">
          <Search
            size={18}
            class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            bind:value={searchQuery}
            placeholder="Search notes..."
            aria-label="Filter notes"
            autocomplete="off"
            data-form-type="other"
            spellcheck={false}
            class="pl-11"
          />
        </div>

        <Tabs bind:value={activeFilter} items={filterTabs} class="sm:w-auto" />
      </div>

      <!-- List States -->
      {#if notesCtrl.loading && notesCtrl.notes.length === 0}
        <Card padded={false} class="divide-y divide-line">
          {#each [1, 2, 3] as idx (idx)}
            <div class="flex min-h-[72px] items-center gap-3.5 p-4 animate-pulse">
              <div class="h-6 w-6 rounded-lg bg-subtle"></div>
              <div class="flex-1 space-y-2">
                <div class="h-4 w-44 rounded bg-subtle"></div>
                <div class="h-3 w-full max-w-sm rounded bg-subtle"></div>
              </div>
            </div>
          {/each}
        </Card>
      {:else if notesCtrl.notes.length === 0}
        <Card class="py-12 text-center">
          <p class="font-display text-base font-semibold text-ink">No notes yet</p>
          <p class="mt-1 text-sm text-muted">
            Create your first note above—even while completely offline.
          </p>
        </Card>
      {:else if filteredNotes.length === 0}
        <Card class="py-10 text-center">
          <p class="font-display text-sm font-semibold text-ink">No matching notes</p>
          <p class="mt-1 text-xs text-muted">Try clearing your search or switching tabs.</p>
          <div class="mt-4">
            <Button
              variant="outline"
              size="md"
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
            <article class="flex min-h-[72px] items-start justify-between gap-1 px-2 py-2.5 sm:px-3">
              <!-- 44x44px Touch Checkbox Hitbox -->
              <button
                type="button"
                aria-label={note.completed ? 'Mark incomplete' : 'Mark complete'}
                aria-pressed={note.completed}
                onclick={() => notesCtrl.toggleNote(note.id)}
                class="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl transition-transform duration-150 active:scale-90 touch-manipulation"
              >
                <span
                  class={cn(
                    'flex h-6 w-6 items-center justify-center rounded-lg border transition-all duration-150',
                    note.completed
                      ? 'border-transparent liquid-glass-brand text-brand-contrast'
                      : 'border-muted/40 liquid-glass-well text-transparent'
                  )}
                >
                  <Check size={14} strokeWidth={2.75} aria-hidden="true" />
                </span>
              </button>

              <!-- Tappable Note Body (opens touch Bottom Sheet for full inspection & thumb actions) -->
              <button
                type="button"
                onclick={() => (selectedNoteId = note.id)}
                class="min-h-[44px] min-w-0 flex-1 cursor-pointer rounded-xl px-2 py-1.5 text-left transition-colors active:bg-subtle/70 hover:bg-subtle/50 touch-manipulation"
              >
                <h3
                  class={cn(
                    'font-display text-base font-semibold leading-snug text-ink',
                    note.completed && 'text-muted line-through'
                  )}
                >
                  {note.title}
                </h3>

                {#if note.content}
                  <p class="mt-1 line-clamp-2 text-sm leading-relaxed text-muted">
                    {note.content}
                  </p>
                {/if}

                <div class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                  <span class="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Clock size={12} aria-hidden="true" />
                    <span>Updated {new Date(note.updatedAt).toLocaleString()}</span>
                  </span>
                  {#if note.pendingSync}
                    <span aria-hidden="true">·</span>
                    <span class="font-semibold text-warning">Pending sync</span>
                  {/if}
                </div>
              </button>

              <!-- 44x44px Touch Delete Hitbox -->
              <Button
                variant="ghost"
                size="icon"
                aria-label="Delete note"
                onclick={() => notesCtrl.deleteNote(note.id)}
                class="text-muted hover:bg-danger-soft hover:text-danger active:bg-danger-soft active:text-danger"
              >
                <Trash2 size={18} aria-hidden="true" />
              </Button>
            </article>
          {/each}
        </Card>
      {/if}
    </section>
  </div>
</div>

<!-- Touch Bottom Sheet for Reading & Acting on a Selected Note -->
<Sheet
  open={noteSheetOpen}
  onOpenChange={(isOpen) => {
    if (!isOpen) selectedNoteId = null;
  }}
  title={selectedNote?.title ?? 'Note Details'}
  description={selectedNote
    ? `Updated ${new Date(selectedNote.updatedAt).toLocaleString()}`
    : undefined}
>
  {#if selectedNote}
    <div class="space-y-4">
      <div class="flex items-center gap-2 text-xs text-muted">
        <span class={selectedNote.completed ? 'font-semibold text-success' : 'font-medium text-ink'}>
          {selectedNote.completed ? 'Completed' : 'Active'}
        </span>
        {#if selectedNote.pendingSync}
          <span aria-hidden="true">·</span>
          <span class="font-semibold text-warning">Pending sync</span>
        {/if}
      </div>

      {#if selectedNote.content}
        <p
          class="whitespace-pre-wrap break-words rounded-2xl liquid-glass-well p-4 text-sm leading-relaxed text-ink"
          data-selectable="true"
        >
          {selectedNote.content}
        </p>
      {:else}
        <p class="text-sm text-muted">No additional details attached to this note.</p>
      {/if}
    </div>
  {/if}

  {#snippet footer()}
    {#if selectedNote}
      <Button
        variant="outline"
        size="lg"
        class="w-full sm:w-auto"
        onclick={() => {
          void notesCtrl.toggleNote(selectedNote.id);
        }}
      >
        <Check size={17} aria-hidden="true" />
        <span>{selectedNote.completed ? 'Mark Active' : 'Mark Complete'}</span>
      </Button>
      <Button
        variant="destructive"
        size="lg"
        class="w-full sm:w-auto"
        onclick={() => {
          const id = selectedNote.id;
          selectedNoteId = null;
          void notesCtrl.deleteNote(id);
        }}
      >
        <Trash2 size={17} aria-hidden="true" />
        <span>Delete Note</span>
      </Button>
    {/if}
  {/snippet}
</Sheet>
