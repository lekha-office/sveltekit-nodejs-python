<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Dialog as BitsDialog } from 'bits-ui';
  import { X } from '@lucide/svelte';
  import { cn } from './utils.js';

  type Props = {
    open?: boolean;
    title: string;
    description?: string;
    class?: string;
    children?: Snippet;
    footer?: Snippet;
  };

  let {
    open = $bindable(false),
    title,
    description,
    class: className = '',
    children,
    footer,
  }: Props = $props();
</script>

<BitsDialog.Root bind:open>
  <BitsDialog.Portal>
    <BitsDialog.Overlay
      class="fixed inset-0 z-50 bg-ink/40 backdrop-blur-xs transition-opacity duration-150"
    />
    <BitsDialog.Content
      class={cn(
        'fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2',
        'rounded-xl border border-line bg-surface p-6 text-ink shadow-xl',
        'focus:outline-none',
        className
      )}
    >
      <div class="flex items-start justify-between gap-4">
        <div class="space-y-1.5">
          <BitsDialog.Title class="font-display text-lg font-semibold tracking-tight text-ink">
            {title}
          </BitsDialog.Title>
          {#if description}
            <BitsDialog.Description class="text-sm text-muted">
              {description}
            </BitsDialog.Description>
          {/if}
        </div>
        <BitsDialog.Close
          class="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-ink"
          aria-label="Close dialog"
        >
          <X size={16} />
        </BitsDialog.Close>
      </div>

      {#if children}
        <div class="mt-4">
          {@render children()}
        </div>
      {/if}

      {#if footer}
        <div class="mt-6 flex items-center justify-end gap-2.5">
          {@render footer()}
        </div>
      {/if}
    </BitsDialog.Content>
  </BitsDialog.Portal>
</BitsDialog.Root>
