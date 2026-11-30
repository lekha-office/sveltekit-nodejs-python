<script lang="ts">
  import type { HTMLTextareaAttributes } from 'svelte/elements';
  import { cn } from './utils.js';

  type Props = {
    value?: string;
    class?: string;
  } & Omit<HTMLTextareaAttributes, 'value'>;

  let { value = $bindable(''), class: className = '', ...rest }: Props = $props();
</script>

<textarea
  bind:value
  class={cn(
    'flex min-h-[88px] w-full resize-y rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink',
    'placeholder:text-muted/70 transition-colors duration-150',
    'hover:border-muted/40 focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand/30',
    'disabled:cursor-not-allowed disabled:opacity-50',
    className
  )}
  {...rest}
></textarea>
