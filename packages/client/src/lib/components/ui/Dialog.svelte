<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Dialog as BitsDialog } from 'bits-ui';
  import { X } from '@lucide/svelte';
  import { cn } from './utils.js';

  type Props = {
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    title: string;
    description?: string;
    class?: string;
    children?: Snippet;
    footer?: Snippet;
  };

  let {
    open = $bindable(false),
    onOpenChange,
    title,
    description,
    class: className = '',
    children,
    footer,
  }: Props = $props();
</script>

<!-- 3D Liquid Glass Bottom Sheet on mobile/tablet adapting to centered frosted modal on desktop -->
<BitsDialog.Root bind:open {onOpenChange}>
  <BitsDialog.Portal>
    <BitsDialog.Overlay
      class="fixed inset-0 z-50 bg-ink/35 backdrop-blur-md liquid-fade-in"
    />
    <BitsDialog.Content
      class={cn(
        'fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-[28px] liquid-glass-bar border-t border-line text-ink liquid-sheet-in',
        'sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[calc(100%-2rem)] sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border',
        'pb-[max(1.25rem,env(safe-area-inset-bottom))] focus:outline-none',
        className
      )}
    >
      <!-- Centered Mobile Grab Handle -->
      <div class="pt-3 pb-1 sm:hidden" aria-hidden="true">
        <div class="mx-auto h-1.5 w-11 rounded-full bg-ink/20"></div>
      </div>

      <div class="flex items-start justify-between gap-3 px-5 pt-3 pb-2 sm:px-6 sm:pt-5">
        <div class="space-y-1">
          <BitsDialog.Title class="font-display text-lg font-bold tracking-tight text-ink">
            {title}
          </BitsDialog.Title>
          {#if description}
            <BitsDialog.Description class="text-sm text-muted">
              {description}
            </BitsDialog.Description>
          {/if}
        </div>
        <BitsDialog.Close
          class="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-2xl text-muted transition-[background-color,color,transform] duration-150 active:scale-95 active:bg-subtle hover:bg-subtle hover:text-ink touch-manipulation"
          aria-label="Close sheet"
        >
          <X size={20} aria-hidden="true" />
        </BitsDialog.Close>
      </div>

      {#if children}
        <div class="flex-1 overflow-y-auto px-5 py-3 sm:px-6">
          {@render children()}
        </div>
      {/if}

      {#if footer}
        <div class="mt-2 flex flex-col-reverse gap-2.5 border-t border-line px-5 pt-4 sm:flex-row sm:justify-end sm:px-6">
          {@render footer()}
        </div>
      {/if}
    </BitsDialog.Content>
  </BitsDialog.Portal>
</BitsDialog.Root>
