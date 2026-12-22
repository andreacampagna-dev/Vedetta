<script lang="ts">
  // Windows at a glance: its level, its support, the last security update
  // and the updates that did not install
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { dayText, LEVEL_WORD, longDate, plural } from '../lib/format.ts'
  import { summarizePatches } from '../lib/patches.ts'
  import { sectionHref } from '../lib/router.svelte.ts'
  import LevelMark from './LevelMark.svelte'

  let { app }: { app: VedettaApp } = $props()

  const os = $derived(app.osItem)
  const patches = $derived(app.report?.patches ?? null)
  const summary = $derived(patches ? summarizePatches(patches) : null)
  const build = $derived(os?.comparedVersion?.split('.').slice(2).join('.') ?? null)
</script>

<section class="card" aria-labelledby="windows-card-title">
  <h2 id="windows-card-title">Windows</h2>
  {#if os}
    <p class="state">
      <LevelMark level={os.level} />
      <strong>{LEVEL_WORD[os.level]}</strong>
      <span class="muted">{os.name}{build ? `, build ${build}` : ''}</span>
    </p>
    <p class="small">{os.reason}</p>
    <dl>
      {#if os.eol}
        <div>
          <dt>Supporto</dt>
          <dd>
            {#if os.eol.isEol}finito{os.eol.eolFrom ? ` il ${longDate(os.eol.eolFrom)}` : ''}{:else}fino al {longDate(os.eol.eolFrom)}{/if}
          </dd>
        </div>
      {/if}
      <div>
        <dt>Ultimo aggiornamento di sicurezza</dt>
        <dd>
          {#if !summary}
            non letto in questo controllo
          {:else if summary.lastSecurity}
            {dayText(summary.lastSecurity.date)}{summary.lastSecurity.kb ? `, ${summary.lastSecurity.kb}` : ''}
          {:else}
            nessuno nella cronologia
          {/if}
        </dd>
      </div>
    </dl>
    {#if summary?.failing.length}
      <p class="warn small">
        {summary.failing.length === 1 ? 'Un aggiornamento non si è installato' : `${summary.failing.length} aggiornamenti non si sono installati`}:
        {summary.failing.map(f => `${f.kb ?? f.title} (${f.attempts} ${plural(f.attempts, 'tentativo', 'tentativi')})`).join(', ')}.
      </p>
    {/if}
  {:else}
    <p class="muted">Windows non è nel risultato di questo controllo.</p>
  {/if}
  <p><a class="tap" href={sectionHref('windows')}>Cronologia degli aggiornamenti e vulnerabilità</a></p>
</section>

<style>
  h2 {
    font-size: var(--size-l);
  }

  .state {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
  }

  .small {
    font-size: var(--size-s);
  }

  dl {
    display: grid;
    gap: 6px;
    margin: 0;
  }

  dl div {
    display: grid;
  }

  dt {
    color: var(--muted);
    font-size: var(--size-s);
  }

  dd {
    margin: 0;
  }

  .warn {
    padding: 8px 12px;
    border-radius: var(--radius-control);
    background: var(--warn-bg);
  }
</style>
