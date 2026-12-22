<script lang="ts">
  // A native <dialog> opened as modal: focus stays inside and Escape closes it.
  import type { Snippet } from 'svelte'

  let {
    open,
    title,
    onclose,
    children,
    footer,
    wide = false,
    closeLabel = 'Chiudi'
  }: {
    open: boolean
    title: string
    onclose: () => void
    children: Snippet
    footer?: Snippet
    wide?: boolean
    closeLabel?: string
  } = $props()

  const id = $props.id()
  let dialog: HTMLDialogElement

  $effect(() => {
    if (open && !dialog.open) dialog.showModal()
    else if (!open && dialog.open) dialog.close()
  })
</script>

<dialog bind:this={dialog} class={{ wide }} aria-labelledby="{id}-title" onclose={onclose}>
  <div class="head">
    <h2 id="{id}-title">{title}</h2>
    <button type="button" class="button quiet" onclick={onclose}>{closeLabel}</button>
  </div>
  <div class="body">
    {@render children()}
  </div>
  {#if footer}
    <div class="foot">
      {@render footer()}
    </div>
  {/if}
</dialog>

<style>
  dialog.wide {
    width: min(760px, calc(100vw - 32px));
  }

  dialog[open] {
    display: flex;
    flex-direction: column;
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 16px 20px 12px;
    border-bottom: 1px solid var(--line);
  }

  h2 {
    font-size: var(--size-xl);
    line-height: 1.25;
  }

  .body {
    display: grid;
    gap: 16px;
    padding: 20px;
    overflow-y: auto;
  }

  .foot {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 12px;
    padding: 12px 20px 16px;
    border-top: 1px solid var(--line);
  }

  @media (max-width: 520px) {
    .foot :global(.button) {
      flex: 1 1 100%;
    }
  }
</style>
