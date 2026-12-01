<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { cn } from './utils.js';

  type Props = {
    padded?: boolean;
    interactive?: boolean;
    class?: string;
    children?: Snippet;
  } & HTMLAttributes<HTMLDivElement>;

  let {
    padded = true,
    interactive = false,
    class: className = '',
    children,
    ...rest
  }: Props = $props();
</script>

<div
  class={cn(
    'relative rounded-3xl liquid-glass text-ink',
    interactive && 'liquid-glass-interactive hover:-translate-y-0.5',
    padded && 'p-5 sm:p-6',
    className
  )}
  {...rest}
>
  {@render children?.()}
</div>
