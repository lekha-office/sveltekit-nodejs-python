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
    'peer inline-flex min-h-[44px] min-w-[56px] shrink-0 cursor-pointer items-center justify-center rounded-xl touch-manipulation',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
    'disabled:cursor-not-allowed disabled:opacity-50',
    className
  )}
>
  <span
    class={cn(
      'inline-flex h-7 w-12 items-center rounded-full border p-0.5 transition-colors duration-150 ease-out',
      checked ? 'border-brand bg-brand' : 'border-line bg-subtle'
    )}
  >
    <BitsSwitch.Thumb
      class={cn(
        'pointer-events-none block h-5.5 w-5.5 rounded-full bg-surface shadow-xs transition-transform duration-150 ease-out',
        'data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0'
      )}
    />
  </span>
</BitsSwitch.Root>
