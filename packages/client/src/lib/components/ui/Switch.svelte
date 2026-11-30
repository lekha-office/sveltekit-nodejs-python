<script lang="ts">
  import { Switch as BitsSwitch } from 'bits-ui';
  import { cn } from './utils.js';

  type Props = {
    checked?: boolean;
    disabled?: boolean;
    id?: string;
    ariaLabel?: string;
    onCheckedChange?: (checked: boolean) => void;
    class?: string;
  };

  let {
    checked = $bindable(false),
    disabled = false,
    id,
    ariaLabel,
    onCheckedChange,
    class: className = '',
  }: Props = $props();
</script>

<BitsSwitch.Root
  {id}
  bind:checked
  {disabled}
  {onCheckedChange}
  aria-label={ariaLabel}
  class={cn(
    'peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-line p-0.5',
    'transition-colors duration-150 ease-out',
    'data-[state=checked]:border-brand data-[state=checked]:bg-brand data-[state=unchecked]:bg-subtle',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
    'disabled:cursor-not-allowed disabled:opacity-50',
    className
  )}
>
  <BitsSwitch.Thumb
    class={cn(
      'pointer-events-none block h-4.5 w-4.5 rounded-full bg-surface shadow-xs transition-transform duration-150 ease-out',
      'data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0'
    )}
  />
</BitsSwitch.Root>
