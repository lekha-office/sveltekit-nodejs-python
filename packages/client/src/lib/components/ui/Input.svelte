<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements';
  import { cn } from './utils.js';

  type Props = {
    value?: string;
    class?: string;
  } & Omit<HTMLInputAttributes, 'value'>;

  let { value = $bindable(''), class: className = '', ...rest }: Props = $props();
</script>

<input
  bind:value
  class={cn(
    'flex min-h-[48px] w-full rounded-2xl liquid-glass-well px-4 py-2.5 text-base text-ink sm:text-sm',
    'placeholder:text-muted/75 transition-[border-color,box-shadow,background-color] duration-150 touch-manipulation',
    'focus-visible:border-brand/70 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand/30',
    'disabled:cursor-not-allowed disabled:opacity-50',
    className
  )}
  {...rest}
/>
