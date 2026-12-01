<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Tabs as BitsTabs } from 'bits-ui';
  import { cn } from './utils.js';

  export interface TabItem {
    value: string;
    label: string;
    count?: number;
  }

  type Props = {
    value?: string;
    items: TabItem[];
    onValueChange?: (value: string) => void;
    class?: string;
    listClass?: string;
    children?: Snippet;
  };

  let {
    value = $bindable(''),
    items,
    onValueChange,
    class: className = '',
    listClass = '',
    children,
  }: Props = $props();
</script>

<BitsTabs.Root bind:value {onValueChange} class={cn('w-full', className)}>
  <BitsTabs.List
    class={cn(
      'flex w-full items-center gap-1 overflow-x-auto rounded-2xl liquid-glass-well p-1',
      listClass
    )}
  >
    {#each items as item (item.value)}
      <BitsTabs.Trigger
        value={item.value}
        class={cn(
          'inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0 touch-manipulation',
          'text-muted transition-[background-color,color,transform,box-shadow] duration-150 active:scale-[0.97]',
          'data-[state=active]:liquid-glass data-[state=active]:text-ink'
        )}
      >
        <span>{item.label}</span>
        {#if item.count !== undefined}
          <span class="font-mono text-xs tabular-nums text-muted">{item.count}</span>
        {/if}
      </BitsTabs.Trigger>
    {/each}
  </BitsTabs.List>

  {#if children}
    {@render children()}
  {/if}
</BitsTabs.Root>
