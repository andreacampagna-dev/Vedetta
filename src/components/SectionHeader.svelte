<script lang="ts">
  // The top of every section: its name (where the focus lands after a move)
  // and the actions that belong to it
  import type { Snippet } from 'svelte'

  let { title, sub = '', actions }: { title: string; sub?: string; actions?: Snippet } = $props()
</script>

<header class="head">
  <div class="words">
    <h1 tabindex="-1">{title}</h1>
    {#if sub}<p class="sub">{sub}</p>{/if}
  </div>
  {#if actions}
    <div class="actions">{@render actions()}</div>
  {/if}
</header>

<style>
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px 24px;
  }

  .words {
    display: grid;
    gap: 2px;
  }

  h1 {
    font-size: var(--size-xl);
    line-height: 1.2;
  }

  h1:focus {
    outline: none;
  }

  /* Only a keyboard move shows the ring on the title */
  h1:focus-visible {
    outline: 2px solid var(--ink);
    outline-offset: 4px;
  }

  .sub {
    color: var(--muted);
    font-size: var(--size-s);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  @media (max-width: 640px) {
    .actions {
      width: 100%;
    }

    .actions :global(.button) {
      flex: 1 1 auto;
    }
  }
</style>
