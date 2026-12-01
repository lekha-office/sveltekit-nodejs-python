<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { cn } from './utils.js';

  type Props = {
    padded?: boolean;
    class?: string;
    children?: Snippet;
  } & HTMLAttributes<HTMLDivElement>;

  let { padded = true, class: className = '', children, ...rest }: Props = $props();
</script>

<div
  class={cn(
    'rounded-2xl border border-line bg-surface text-ink',
    padded && 'p-5 sm:p-6',
    className
  )}
  {...rest}
>
  {@render children?.()}
</div>
