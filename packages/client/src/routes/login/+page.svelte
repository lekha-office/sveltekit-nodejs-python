<script lang="ts">
  import { goto } from '$app/navigation';
  import { AlertCircle, Eye, EyeOff, Lock, Mail, ShieldCheck, User } from '@lucide/svelte';
  import { Button, Card, Input, Separator, Tabs } from '$lib/components/ui/index.js';
  import { authCtrl } from '$lib/controllers/AuthCtrl.svelte.js';
  import { configCtrl } from '$lib/controllers/ConfigCtrl.svelte.js';

  let mode = $state<'login' | 'register'>('login');
  let email = $state('');
  let displayName = $state('');
  let password = $state('');
  let showPassword = $state(false);

  const authTabs = [
    { value: 'login', label: 'Sign In' },
    { value: 'register', label: 'Create Account' },
  ];

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    const ok =
      mode === 'login'
        ? await authCtrl.login(email, password)
        : await authCtrl.register(email, displayName, password);

    if (ok) {
      await goto('/notes');
    }
  }
</script>

<div class="mx-auto flex w-full max-w-md flex-col justify-center py-2 sm:py-10">
  <Card class="p-5 sm:p-8">
    <div class="space-y-2">
      <div class="flex items-center gap-2 text-xs font-semibold text-brand">
        <ShieldCheck size={16} aria-hidden="true" />
        <span>JWT + HttpOnly Refresh + CSRF</span>
      </div>
      <h1 class="font-display text-2xl font-bold tracking-tight text-ink">
        {mode === 'login' ? 'Sign In' : 'Create Account'}
      </h1>
      <p class="text-sm text-muted">
        Authenticate to synchronize your offline notes across devices.
      </p>
    </div>

    {#if configCtrl.config.features.registration}
      <div class="mt-5">
        <Tabs
          bind:value={mode}
          items={authTabs}
          onValueChange={() => {
            authCtrl.error = null;
          }}
        />
      </div>
    {/if}

    <Separator class="my-5" />

    <form class="space-y-4" onsubmit={handleSubmit}>
      {#if authCtrl.error}
        <div
          class="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
          role="alert"
          data-message-type="error"
        >
          <AlertCircle size={18} class="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{authCtrl.error}</span>
        </div>
      {/if}

      {#if mode === 'register'}
        <div class="space-y-1.5">
          <label for="display-name" class="text-sm font-medium text-ink">Display Name</label>
          <div class="relative">
            <User
              size={18}
              class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              id="display-name"
              type="text"
              bind:value={displayName}
              placeholder="Alex Morgan"
              class="pl-11"
              required
            />
          </div>
        </div>
      {/if}

      <div class="space-y-1.5">
        <label for="email" class="text-sm font-medium text-ink">Email</label>
        <div class="relative">
          <Mail
            size={18}
            class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <Input
            id="email"
            type="email"
            bind:value={email}
            placeholder="demo@example.com"
            autocomplete="username"
            inputmode="email"
            class="pl-11"
            required
          />
        </div>
      </div>

      <div class="space-y-1.5">
        <label for="password" class="text-sm font-medium text-ink">Password</label>
        <div class="relative">
          <Lock
            size={18}
            class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <Input
            id="password"
            type={showPassword ? 'text' : 'password'}
            bind:value={password}
            placeholder="Enter password"
            autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
            class="pl-11 pr-12"
            required
          />
          <button
            type="button"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            onclick={() => (showPassword = !showPassword)}
            class="absolute right-1 top-1/2 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-xl text-muted transition-colors active:bg-subtle hover:bg-subtle hover:text-ink touch-manipulation"
          >
            {#if showPassword}
              <EyeOff size={18} aria-hidden="true" />
            {:else}
              <Eye size={18} aria-hidden="true" />
            {/if}
          </button>
        </div>
      </div>

      <Button type="submit" variant="primary" size="lg" class="mt-2 w-full" disabled={authCtrl.loading}>
        {authCtrl.loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
      </Button>
    </form>
  </Card>
</div>
