<script lang="ts">
  // The sections, as plain links. Next to each one what it holds right now:
  // the verdict, how many programs need work, the level of Windows.
  import type { VedettaApp } from '../lib/app.svelte.ts'
  import { LEVEL_WORD } from '../lib/format.ts'
  import { sectionHref, SECTION_TITLE, type Router, type Section } from '../lib/router.svelte.ts'
  import { isProblem } from '../lib/timeline.ts'
  import { verdict } from '../lib/verdict.ts'
  import LevelMark from './LevelMark.svelte'

  let { app, router, onpick = () => {} }: { app: VedettaApp; router: Router; onpick?: () => void } = $props()

  const done = $derived(app.phase === 'done' && app.items.length > 0)
  const overall = $derived(done ? verdict(app.openItems).level : null)
  const toFix = $derived(app.openItems.filter(item => item.kind === 'program' && isProblem(item.level)).length)
  const windows = $derived(done ? app.osItem : null)

  const MAIN: Section[] = ['panoramica', 'programmi', 'windows', 'storico']
  const OTHER: Section[] = ['impostazioni', 'guida']
</script>

<nav aria-label="Sezioni">
  <ul>
    {#each MAIN as section (section)}
      <li>
        <a href={sectionHref(section)} aria-current={router.section === section ? 'page' : undefined} onclick={onpick}>
          <span class="label">{SECTION_TITLE[section]}</span>
          {#if section === 'panoramica' && overall}
            <span class="extra"><LevelMark level={overall} /><span class="visually-hidden">, verdetto {LEVEL_WORD[overall].toLowerCase()}</span></span>
          {:else if section === 'programmi' && done && toFix > 0}
            <span class="extra count">{toFix}<span class="visually-hidden"> da sistemare</span></span>
          {:else if section === 'windows' && windows}
            <span class="extra"><LevelMark level={windows.level} /><span class="visually-hidden">, {LEVEL_WORD[windows.level].toLowerCase()}</span></span>
          {/if}
        </a>
      </li>
    {/each}
  </ul>
  <ul class="other">
    {#each OTHER as section (section)}
      <li>
        <a href={sectionHref(section)} aria-current={router.section === section ? 'page' : undefined} onclick={onpick}>
          <span class="label">{SECTION_TITLE[section]}</span>
        </a>
      </li>
    {/each}
  </ul>
</nav>

<style>
  nav {
    display: grid;
    gap: 16px;
  }

  ul {
    display: grid;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .other {
    padding-top: 16px;
    border-top: 1px solid var(--line);
  }

  a {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 40px;
    padding: 8px 12px;
    border-radius: var(--radius-control);
    color: var(--ink);
    font-weight: 650;
    text-decoration: none;
  }

  a:hover {
    background: var(--bg);
  }

  /* The current section is filled; hovering only washes the others */
  a[aria-current='page'] {
    background: var(--brand-soft);
  }

  .extra {
    display: inline-flex;
    align-items: center;
    color: var(--muted);
    font-weight: 400;
  }

  .count {
    min-width: 24px;
    justify-content: center;
    padding: 0 6px;
    border-radius: var(--radius-tag);
    background: var(--bg);
    color: var(--ink);
    font-size: var(--size-s);
    font-variant-numeric: tabular-nums;
  }

  @media (pointer: coarse) {
    a {
      min-height: 44px;
    }
  }
</style>
