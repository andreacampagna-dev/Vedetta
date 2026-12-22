<script lang="ts">
  // The small mark of a level: the same mast as on the horizon, in miniature.
  // Height and color say the level; the word is always written next to it.
  import type { Level } from '../lib/types.ts'

  let { level, pending = false }: { level: Level | 'accepted'; pending?: boolean } = $props()
</script>

<span class="slot" aria-hidden="true"><span class={['mark', level, { pending }]}></span></span>

<style>
  .slot {
    display: inline-flex;
    align-items: flex-end;
    justify-content: center;
    width: 8px;
    height: 18px;
    flex: none;
  }

  .mark {
    width: 5px;
    border-radius: 2px;
    background: var(--c);
  }

  .critico {
    --c: var(--critico);
    height: 18px;
  }
  .alto {
    --c: var(--alto);
    height: 14px;
  }
  .medio {
    --c: var(--medio);
    height: 11px;
  }
  .basso {
    --c: var(--basso);
    height: 8px;
  }
  .ok {
    --c: var(--ok);
    height: 5px;
  }
  .na,
  .accepted,
  .pending {
    height: 8px;
    background: transparent;
    border: 1.5px dashed var(--na);
  }
</style>
