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
    'flex min-h-[104px] w-full resize-y rounded-xl border border-line bg-canvas px-4 py-3 text-base text-ink sm:text-sm',
    'placeholder:text-muted/70 transition-colors duration-150 touch-manipulation',
    'focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand/30',
    'disabled:cursor-not-allowed disabled:opacity-50',
    className
  )}
  {...rest}
></textarea>
