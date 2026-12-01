<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
  import { tv, type VariantProps } from 'tailwind-variants';
  import { cn } from './utils.js';

  const buttonVariants = tv({
    base: [
      'inline-flex items-center justify-center gap-2 rounded-2xl font-medium',
      'whitespace-nowrap shrink-0 select-none cursor-pointer touch-manipulation',
      'transition-[transform,opacity,background-color,border-color,color,box-shadow] duration-150 ease-out',
      'active:scale-[0.97]',
      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
      'disabled:pointer-events-none disabled:opacity-50',
    ],
    variants: {
      variant: {
        primary:
          'liquid-glass-brand text-brand-contrast border border-white/25 hover:brightness-105',
        secondary:
          'liquid-glass text-ink hover:brightness-[1.03] dark:hover:brightness-110',
        outline:
          'liquid-glass-well text-ink hover:bg-surface active:bg-subtle',
        ghost:
          'bg-transparent text-muted hover:text-ink hover:bg-subtle/70 active:bg-subtle',
        destructive:
          'bg-danger-soft text-danger border border-danger/25 backdrop-blur-md hover:bg-danger hover:text-white active:bg-danger active:text-white',
      },
      size: {
        sm: 'min-h-[44px] px-3.5 text-sm',
        md: 'min-h-[44px] px-4 text-sm',
        lg: 'min-h-[48px] px-5 text-base font-semibold',
        icon: 'min-h-[44px] min-w-[44px] p-0',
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
