<script lang="ts">
  import {
    Check,
    Download,
    FlaskConical,
    House,
    LogIn,
    LogOut,
    Moon,
    NotebookText,
    Plus,
    RefreshCw,
    Settings,
    Sun,
    Trash2,
    Wifi,
    WifiOff,
  } from '@lucide/svelte';

  export type IconName =
    | 'home'
    | 'notes'
    | 'lab'
    | 'settings'
    | 'sun'
    | 'moon'
    | 'wifi'
    | 'wifi-off'
    | 'sync'
    | 'plus'
    | 'trash'
    | 'check'
    | 'download'
    | 'login'
    | 'logout';

  let { name, size = 18, class: className = '' }: { name: IconName; size?: number; class?: string } = $props();
</script>

{#if name === 'home'}
  <House {size} class={className} aria-hidden="true" />
{:else if name === 'notes'}
  <NotebookText {size} class={className} aria-hidden="true" />
{:else if name === 'lab'}
  <FlaskConical {size} class={className} aria-hidden="true" />
{:else if name === 'settings'}
  <Settings {size} class={className} aria-hidden="true" />
{:else if name === 'sun'}
  <Sun {size} class={className} aria-hidden="true" />
{:else if name === 'moon'}
  <Moon {size} class={className} aria-hidden="true" />
{:else if name === 'wifi'}
  <Wifi {size} class={className} aria-hidden="true" />
{:else if name === 'wifi-off'}
  <WifiOff {size} class={className} aria-hidden="true" />
{:else if name === 'sync'}
  <RefreshCw {size} class={className} aria-hidden="true" />
{:else if name === 'plus'}
  <Plus {size} class={className} aria-hidden="true" />
{:else if name === 'trash'}
  <Trash2 {size} class={className} aria-hidden="true" />
{:else if name === 'check'}
  <Check {size} class={className} aria-hidden="true" />
{:else if name === 'download'}
  <Download {size} class={className} aria-hidden="true" />
{:else if name === 'login'}
  <LogIn {size} class={className} aria-hidden="true" />
{:else if name === 'logout'}
  <LogOut {size} class={className} aria-hidden="true" />
{/if}
