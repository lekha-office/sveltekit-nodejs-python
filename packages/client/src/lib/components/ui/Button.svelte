<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
  import { tv, type VariantProps } from 'tailwind-variants';
  import { cn } from './utils.js';

  const buttonVariants = tv({
    base: [
      'inline-flex items-center justify-center gap-2 rounded-lg font-medium',
      'whitespace-nowrap shrink-0 select-none cursor-pointer',
      'transition-colors duration-150 ease-out',
      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
      'disabled:pointer-events-none disabled:opacity-50',
    ],
    variants: {
      variant: {
        primary: 'bg-brand text-brand-contrast hover:bg-brand-hover shadow-xs',
        secondary: 'bg-subtle text-ink hover:bg-hover border border-line',
        outline: 'bg-surface text-ink border border-line hover:bg-subtle',
        ghost: 'bg-transparent text-muted hover:text-ink hover:bg-subtle',
        destructive: 'bg-danger-soft text-danger border border-danger/20 hover:bg-danger hover:text-white',
      },
      size: {
        sm: 'h-9 px-3 text-xs',
        md: 'h-10 px-4 text-sm',
        lg: 'h-11 px-5 text-sm',
        icon: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'outline',
      size: 'md',
    },
  });

  type ButtonVariant = VariantProps<typeof buttonVariants>['variant'];
  type ButtonSize = VariantProps<typeof buttonVariants>['size'];

  type Props = {
    variant?: ButtonVariant;
    size?: ButtonSize;
    href?: string;
    class?: string;
    children?: Snippet;
  } & HTMLButtonAttributes &
    HTMLAnchorAttributes;

  let {
    variant = 'outline',
    size = 'md',
    href,
    type = 'button',
    class: className = '',
    children,
    ...rest
  }: Props = $props();
</script>

{#if href}
  <a {href} class={cn(buttonVariants({ variant, size }), className)} {...rest}>
    {@render children?.()}
  </a>
{:else}
  <button {type} class={cn(buttonVariants({ variant, size }), className)} {...rest}>
    {@render children?.()}
  </button>
{/if}
