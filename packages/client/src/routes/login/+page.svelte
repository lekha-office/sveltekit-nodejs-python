<script lang="ts">
  import { goto } from '$app/navigation';
  import { authCtrl } from '$lib/controllers/AuthCtrl.svelte.js';
  import { configCtrl } from '$lib/controllers/ConfigCtrl.svelte.js';

  let mode = $state<'login' | 'register'>('login');
  let email = $state('');
  let displayName = $state('');
  let password = $state('');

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

<div class="auth-wrap">
  <form class="card auth-card" onsubmit={handleSubmit}>
    <h1>{mode === 'login' ? 'Sign In' : 'Create Account'}</h1>
    <p class="muted">
      Authenticate with JWT access & refresh tokens + CSRF protection.
    </p>

    {#if authCtrl.error}
      <div class="error-box" role="alert">{authCtrl.error}</div>
    {/if}

    {#if mode === 'register'}
      <div class="field">
        <label for="display-name">Display Name</label>
        <input
          id="display-name"
          class="input"
          type="text"
          bind:value={displayName}
          required
        />
      </div>
    {/if}

    <div class="field">
      <label for="email">Email</label>
      <input
        id="email"
        class="input"
        type="email"
        bind:value={email}
        autocomplete="username"
        required
      />
    </div>

    <div class="field">
      <label for="password">Password</label>
      <input
        id="password"
        class="input"
        type="password"
        bind:value={password}
        autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
        required
      />
    </div>

    <button type="submit" class="btn btn-primary" disabled={authCtrl.loading}>
      {authCtrl.loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
    </button>

    {#if configCtrl.config.features.registration}
      <button
        type="button"
        class="btn"
        onclick={() => {
          mode = mode === 'login' ? 'register' : 'login';
          authCtrl.error = null;
        }}
      >
        {mode === 'login' ? 'Need an account? Register' : 'Already have an account? Sign In'}
      </button>
    {/if}
  </form>
</div>

<style>
  .auth-wrap {
    max-width: 420px;
    margin: 2rem auto;
  }

  .auth-card {
    display: grid;
    gap: 1rem;
  }

  h1 {
    margin: 0;
    font-size: 1.5rem;
  }

  .muted {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .field {
    display: grid;
    gap: 0.35rem;
  }

  label {
    font-size: 0.85rem;
    font-weight: 600;
  }

  .error-box {
    padding: 0.6rem 0.75rem;
    border-radius: var(--radius-sm);
    background: var(--color-danger-soft);
    color: var(--color-danger);
    font-size: 0.9rem;
    font-weight: 600;
  }
</style>
