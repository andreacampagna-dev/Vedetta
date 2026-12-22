// The state of the window and the check itself: what is downloaded, in
// which order, and how the partial results appear while it runs.

import { errorText, loadBridge } from './bridge.ts'
import { targetKey, targetLabel } from './catalog.ts'
import { fileName, reportCsv } from './export.ts'
import { addDays, longDate, plural, today } from './format.ts'
import { appendHistory, emptyHistory, type History, type HistoryEvent } from './history.ts'
import { affectingCves, assessAll, planCheck, type EolState, type NvdState } from './risk.ts'
import { diffReports, identity, itemLabel, makeEvent, pointOf } from './timeline.ts'
import { isAccepted } from './verdict.ts'
import type {
  Assessment,
  EpssScore,
  Inventory,
  KevCatalog,
  PatchHistory,
  Platform,
  Progress,
  Report,
  Settings,
  Theme,
  UpdatesResult,
  VedettaBridge
} from './types.ts'

export type StepId = 'inventory' | 'updates' | 'patches' | 'kev' | 'nvd' | 'eol' | 'epss'
export type StepState = 'waiting' | 'running' | 'done' | 'failed' | 'skipped'

export interface Step {
  id: StepId
  label: string
  state: StepState
  detail: string
}

const STEP_LABELS: Record<StepId, string> = {
  inventory: 'Programmi installati',
  updates: 'Aggiornamenti con WinGet',
  patches: 'Cronologia di Windows Update',
  kev: 'Catalogo KEV della CISA',
  nvd: "Vulnerabilità dall'NVD",
  eol: 'Date di fine supporto',
  epss: 'Probabilità di attacco (EPSS)'
}

const NVD_STALE_HOURS = 24

export class VedettaApp {
  bridge: VedettaBridge | null = null
  ready = $state(false)
  startError = $state<string | null>(null)
  platform = $state.raw<Platform | null>(null)
  settings = $state.raw<Settings>({ theme: 'system', accepted: [], hasNvdKey: false, canStoreSecrets: false, autoCheck: false })
  report = $state.raw<Report | null>(null)
  history = $state.raw<History>(emptyHistory())
  live = $state.raw<Assessment[]>([])
  phase = $state<'idle' | 'running' | 'done' | 'failed'>('idle')
  failure = $state.raw<{ message: string; details: string | null } | null>(null)
  steps = $state.raw<Step[]>([])
  nvdDone = $state(0)
  nvdTotal = $state(0)
  nvdNow = $state('')
  selectedKey = $state<string | null>(null)
  // A program chosen from the Panoramica: the Programmi section shows it when it opens
  revealKey = $state<string | null>(null)
  upgrading = $state<string | null>(null)
  notice = $state('')
  private noticeTimer: ReturnType<typeof setTimeout> | undefined

  // What the list shows: the live results while checking, otherwise the last report
  get items(): Assessment[] {
    return this.phase === 'running' ? this.live : (this.report?.items ?? [])
  }

  get selected(): Assessment | null {
    return this.items.find(item => item.key === this.selectedKey) ?? null
  }

  reveal(key: string) {
    this.selectedKey = key
    this.revealKey = key
  }

  // What the verdict counts: everything except the risks accepted until a day not yet passed
  get openItems(): Assessment[] {
    const day = today()
    return this.items.filter(item => !isAccepted(item, this.settings.accepted, day))
  }

  get osItem(): Assessment | null {
    return this.items.find(item => item.kind === 'os') ?? null
  }

  async start() {
    try {
      this.bridge = await loadBridge()
      const [platform, settings, report, history] = await Promise.all([
        this.bridge.platform(),
        this.bridge.getSettings(),
        this.bridge.loadReport(),
        // A history that cannot be read must not stop the app
        this.bridge.loadHistory().catch(() => emptyHistory())
      ])
      this.platform = platform
      this.settings = settings
      this.report = report ? { ...report, patches: report.patches ?? null } : null
      this.history = history
      if (report) this.phase = 'done'
      this.bridge.onProgress(progress => this.onProgress(progress))
      this.ready = true
    } catch (error) {
      this.startError = errorText(error).message
      return
    }
    if (this.isStale && this.settings.autoCheck) void this.check()
  }

  // The last check is more than a day old (or there is none)
  get isStale(): boolean {
    const at = this.report?.checkedAt
    return !at || Date.now() - Date.parse(at) > 24 * 3_600_000
  }

  // Keeps the history, adding at the end; a failed write only loses the novelty
  private async record(events: HistoryEvent[], report: Report | null = null) {
    const point = report ? [pointOf(report, this.settings.accepted, today())] : []
    if (!events.length && !point.length) return
    this.history = appendHistory(this.history, point, events)
    try {
      await this.bridge?.saveHistory($state.snapshot(this.history) as History)
    } catch {
      // Shown anyway for this session
    }
  }

  // After a failed start, back to the results of the previous check
  showLastReport() {
    if (this.report) this.phase = 'done'
  }

  say(text: string) {
    this.notice = text
    clearTimeout(this.noticeTimer)
    this.noticeTimer = setTimeout(() => (this.notice = ''), 8000)
  }

  private onProgress(progress: Progress) {
    if (this.phase !== 'running') return
    const name = targetLabel(progress.target)
    if (progress.kind === 'nvd-page' && progress.pages > 1) this.nvdNow = `${name}, parte ${progress.page} di ${progress.pages}`
    if (progress.kind === 'nvd-wait') this.nvdNow = `${name}: l'NVD chiede di aspettare ${progress.seconds} secondi`
  }

  private setStep(id: StepId, state: StepState, detail = '') {
    this.steps = this.steps.map(step => (step.id === id ? { ...step, state, detail } : step))
  }

  async check() {
    const bridge = this.bridge
    if (!bridge || this.phase === 'running' || this.upgrading) return
    this.phase = 'running'
    this.failure = null
    this.live = []
    this.nvdDone = 0
    this.nvdTotal = 0
    this.nvdNow = ''
    this.steps = (Object.keys(STEP_LABELS) as StepId[]).map(id => ({ id, label: STEP_LABELS[id], state: 'waiting', detail: '' }))
    const day = today()
    const problems: string[] = []

    this.setStep('inventory', 'running')
    let inventory: Inventory
    try {
      inventory = await bridge.inventory()
    } catch (error) {
      this.setStep('inventory', 'failed')
      this.failure = errorText(error)
      this.phase = 'failed'
      return
    }
    const count = inventory.programs.length
    this.setStep('inventory', 'done', `${count} ${plural(count, 'programma', 'programmi')}`)

    const plan = planCheck(inventory.programs, inventory.os)
    const nvd = new Map<string, NvdState>(plan.targets.map(target => [targetKey(target), 'pending']))
    const eol = new Map<string, EolState>(plan.eolProducts.map(product => [product, 'pending']))
    let updates: UpdatesResult | null = null
    let kev: KevCatalog | null = null
    let epss: Map<string, EpssScore> | null = null

    const recompute = () => {
      this.live = assessAll({ programs: inventory.programs, os: inventory.os, updates, kev, nvd, epss, eol, today: day })
    }
    recompute()

    // WinGet, KEV and end of support run alongside the NVD downloads
    this.setStep('updates', 'running')
    const updatesTask = bridge
      .updates()
      .then(result => {
        updates = result
        if (result.status === 'ok') {
          const available = result.packages.filter(pkg => pkg.isUpdateAvailable).length
          this.setStep('updates', 'done', `${available} ${plural(available, 'disponibile', 'disponibili')}`)
        } else {
          this.setStep('updates', 'failed', result.status === 'module-missing' ? 'modulo non installato' : 'WinGet non ha risposto')
          problems.push(
            result.status === 'module-missing'
              ? 'Il modulo WinGet per PowerShell non è installato, quindi non vedi gli aggiornamenti disponibili. Puoi installarlo dalle impostazioni.'
              : 'WinGet non ha risposto, quindi non vedi gli aggiornamenti disponibili.'
          )
        }
      })
      .catch(error => {
        updates = { status: 'winget-error', message: errorText(error).message }
        this.setStep('updates', 'failed', 'WinGet non ha risposto')
        problems.push('WinGet non ha risposto, quindi non vedi gli aggiornamenti disponibili.')
      })
      .finally(recompute)

    // The Windows Update history, for the Windows section; it does not change the levels
    let patches: PatchHistory | null = null
    this.setStep('patches', 'running')
    const patchesTask = bridge
      .patches()
      .then(history => {
        patches = history
        const shown = history.entries.length
        this.setStep('patches', 'done', history.source === 'hotfix' ? `${shown} da Get-HotFix` : `${shown} ${plural(shown, 'voce', 'voci')}`)
      })
      .catch(() => {
        this.setStep('patches', 'failed', 'Windows Update non ha risposto')
        problems.push('La cronologia di Windows Update non è arrivata: la sezione Windows mostra solo build e vulnerabilità.')
      })

    this.setStep('kev', 'running')
    const kevTask = bridge
      .kev()
      .then(catalog => {
        kev = catalog
        this.setStep('kev', 'done', `versione ${catalog.catalogVersion}`)
      })
      .catch(() => {
        this.setStep('kev', 'failed', 'non scaricato')
        problems.push('Il catalogo KEV non è arrivato: le vulnerabilità già sfruttate sono riconosciute solo dai dati NVD.')
      })
      .finally(recompute)

    this.setStep('eol', plan.eolProducts.length ? 'running' : 'skipped')
    const eolFailed: string[] = []
    const eolTask = Promise.all(
      plan.eolProducts.map(product =>
        bridge
          .eol(product)
          .then(result => void eol.set(product, result))
          .catch(() => {
            eol.set(product, 'error')
            eolFailed.push(product)
          })
          .finally(recompute)
      )
    ).then(() => {
      if (plan.eolProducts.length === 0) return
      if (eolFailed.length) {
        this.setStep('eol', 'failed', `mancano ${eolFailed.join(', ')}`)
        problems.push(`Le date di fine supporto non sono arrivate per: ${eolFailed.join(', ')}.`)
      } else {
        this.setStep('eol', 'done', `${plan.eolProducts.length} ${plural(plan.eolProducts.length, 'prodotto', 'prodotti')}`)
      }
    })

    // NVD: one product at a time, the Electron side spaces the requests
    this.nvdTotal = plan.targets.length
    this.setStep('nvd', plan.targets.length ? 'running' : 'skipped')
    let failed = 0
    let stale = 0
    for (const target of plan.targets) {
      this.nvdNow = targetLabel(targetKey(target))
      try {
        const result = await bridge.nvd(target)
        nvd.set(targetKey(target), result)
        if (Date.now() - Date.parse(result.syncedAt) > NVD_STALE_HOURS * 3_600_000) stale++
      } catch {
        nvd.set(targetKey(target), 'error')
        failed++
      }
      this.nvdDone++
      recompute()
    }
    this.nvdNow = ''
    if (plan.targets.length) {
      this.setStep('nvd', failed === plan.targets.length ? 'failed' : 'done', `${plan.targets.length - failed} di ${plan.targets.length} prodotti`)
    }
    if (failed) problems.push(`Per ${failed} ${plural(failed, 'prodotto', 'prodotti')} i dati dell'NVD non sono arrivati: riprova più tardi.`)
    if (stale && this.platform?.runtime === 'electron') {
      problems.push(`Per ${stale} ${plural(stale, 'prodotto', 'prodotti')} uso i dati NVD dell'ultimo download riuscito.`)
    }

    await Promise.all([updatesTask, patchesTask, kevTask, eolTask])

    // EPSS only for the CVEs that affect this PC
    const ids = affectingCves(this.live)
    let epssDate: string | null = null
    if (ids.length) {
      this.setStep('epss', 'running')
      try {
        const scores = await bridge.epss(ids)
        epss = new Map(scores.map(score => [score.cve, score]))
        epssDate = scores[0]?.date ?? null
        this.setStep('epss', 'done', epssDate ? `dati del ${epssDate.split('-').toReversed().join('/')}` : '')
      } catch (error) {
        this.setStep('epss', 'failed', 'non scaricato')
        problems.push(errorText(error).message.startsWith('Nella prova') ? errorText(error).message : 'Le probabilità EPSS non sono arrivate: i livelli si basano su KEV, CVSS e fine supporto.')
      }
    } else {
      epss = new Map()
      this.setStep('epss', 'skipped', 'nessuna CVE da valutare')
    }
    recompute()

    const report: Report = {
      schema: 1,
      checkedAt: new Date().toISOString(),
      mode: this.platform?.mode ?? 'demo',
      runtime: this.platform?.runtime ?? 'browser',
      items: this.live,
      wingetStatus: (updates as UpdatesResult | null)?.status ?? 'not-run',
      kev: kev ? { catalogVersion: (kev as KevCatalog).catalogVersion, dateReleased: (kev as KevCatalog).dateReleased } : null,
      epssDate,
      problems,
      patches
    }
    // Compared with the check before; without it, a history that already has
    // points (a deleted report) gets no made-up "first check"
    const previous = this.report
    const events = previous || this.history.points.length === 0 ? diffReports(previous, report) : []
    this.report = report
    this.phase = 'done'
    if (this.selectedKey && !report.items.some(item => item.key === this.selectedKey)) this.selectedKey = null
    await this.record(events, report)
    try {
      await bridge.saveReport(report)
    } catch {
      // The report stays on screen; it is only not kept for the next start
    }
  }

  // One WinGet update; recheck: false when several run in a row
  private async runUpgrade(item: Assessment): Promise<{ ok: boolean; reboot: boolean; message: string }> {
    const id = item.update?.wingetId
    const label = itemLabel(item)
    if (!this.bridge || !id) return { ok: false, reboot: false, message: `${label} non si può aggiornare con WinGet.` }
    this.upgrading = item.key
    let outcome: { ok: boolean; reboot: boolean; message: string }
    try {
      const result = await this.bridge.upgrade(id)
      outcome = result.ok
        ? { ok: true, reboot: result.rebootRequired, message: `${label} è aggiornato.` }
        : { ok: false, reboot: false, message: `WinGet non è riuscito ad aggiornare ${label}. ${result.message ?? ''}`.trim() }
    } catch (error) {
      outcome = { ok: false, reboot: false, message: `Aggiornamento di ${label} non riuscito: ${errorText(error).message}` }
    }
    const to = item.update?.version ? ` alla versione ${item.update.version}` : ''
    const text = outcome.ok ? `${label} aggiornato con WinGet${to}.` : `WinGet non è riuscito ad aggiornare ${label}${to}.`
    await this.record([makeEvent(new Date().toISOString(), 'winget', identity(item), label, text, null, outcome.ok)])
    return outcome
  }

  async upgrade(item: Assessment) {
    if (!this.bridge || !item.update?.wingetId || this.upgrading || this.phase === 'running') return
    const label = itemLabel(item)
    this.say(`Aggiornamento di ${label} in corso.`)
    const outcome = await this.runUpgrade(item)
    this.upgrading = null
    if (!outcome.ok) {
      this.say(outcome.message)
      return
    }
    const same = identity(item)
    await this.check()
    const updated = this.items.find(other => identity(other) === same)
    if (updated) this.selectedKey = updated.key
    this.say(outcome.reboot ? `${label} è aggiornato. Riavvia il PC per completare.` : `${label} è aggiornato.`)
  }

  // "Aggiorna tutti": one after the other, then a single new check
  batch = $state.raw<{ done: number; total: number; current: string; failed: string[] } | null>(null)

  async upgradeAll(items: Assessment[]) {
    const list = items.filter(item => item.update?.wingetId)
    if (!this.bridge || !list.length || this.upgrading || this.batch || this.phase === 'running') return
    this.batch = { done: 0, total: list.length, current: itemLabel(list[0]), failed: [] }
    let reboot = false
    const failed: string[] = []
    for (const [index, item] of list.entries()) {
      this.batch = { done: index, total: list.length, current: itemLabel(item), failed }
      const outcome = await this.runUpgrade(item)
      if (!outcome.ok) failed.push(itemLabel(item))
      reboot ||= outcome.reboot
    }
    this.upgrading = null
    this.batch = { done: list.length, total: list.length, current: '', failed }
    await this.check()
    this.batch = null
    const done = list.length - failed.length
    const summary = failed.length
      ? `${done} di ${list.length} aggiornati. Non riusciti: ${failed.join(', ')}.`
      : `${list.length} ${plural(list.length, 'programma aggiornato', 'programmi aggiornati')}.`
    this.say(reboot ? `${summary} Riavvia il PC per completare.` : summary)
  }

  private async saveAccepted(accepted: Settings['accepted']) {
    if (!this.bridge) return
    const day = today()
    this.settings = await this.bridge.setSettings({ accepted: $state.snapshot(accepted).filter(risk => risk.until >= day) })
  }

  async accept(item: Assessment, days: number, note: string) {
    const risk = {
      key: item.key,
      name: item.name,
      version: item.version,
      until: addDays(today(), days),
      note: note.trim().slice(0, 300),
      at: new Date().toISOString()
    }
    await this.saveAccepted([...this.settings.accepted.filter(other => other.key !== item.key), risk])
    const label = itemLabel(item)
    this.say(`Rischio accettato per ${label} fino al giorno scelto.`)
    const why = risk.note ? ` Nota: ${risk.note}` : ''
    await this.record([makeEvent(risk.at, 'accettato', identity(item), label, `Rischio accettato per ${label} fino al ${longDate(risk.until)}.${why}`, item.level)])
  }

  async revoke(key: string) {
    const risk = this.settings.accepted.find(other => other.key === key)
    await this.saveAccepted(this.settings.accepted.filter(other => other.key !== key))
    if (!risk) return
    const item = this.items.find(other => other.key === key)
    const label = item ? itemLabel(item) : risk.name
    this.say(`${label} torna nel verdetto.`)
    await this.record([makeEvent(new Date().toISOString(), 'revocato', item ? identity(item) : risk.key, label, `${label} torna nel verdetto: il rischio non è più accettato.`, item?.level ?? null)])
  }

  // ---- Saving the results ----

  async exportCsv() {
    if (!this.bridge || !this.report) return
    const day = today()
    try {
      const result = await this.bridge.saveCsv(fileName('programmi', day, 'csv'), reportCsv(this.report, this.settings.accepted, day))
      if (result.saved) this.say(result.path ? `Elenco salvato in ${result.path}` : "Il file dell'elenco è stato scaricato.")
    } catch (error) {
      this.say(`Non sono riuscito a salvare l'elenco: ${errorText(error).message}`)
    }
  }

  // The page has a print layout (PrintReport): Electron turns it into a PDF,
  // the browser opens its print window, where "Salva come PDF" is a printer
  async exportPdf() {
    if (!this.bridge || !this.report) return
    try {
      const result = await this.bridge.savePdf(fileName('rapporto', today(), 'pdf'))
      if (result.saved) this.say(`Rapporto salvato in ${result.path}`)
      else if (this.platform?.runtime === 'browser') this.say('Per un PDF scegli «Salva come PDF» nella finestra di stampa.')
    } catch (error) {
      this.say(`Non sono riuscito a salvare il rapporto: ${errorText(error).message}`)
    }
  }

  async setAutoCheck(on: boolean) {
    if (!this.bridge) return
    this.settings = await this.bridge.setSettings({ autoCheck: on })
  }

  async setTheme(theme: Theme) {
    if (!this.bridge) return
    this.settings = await this.bridge.setSettings({ theme })
  }

  async setNvdKey(key: string | null) {
    if (!this.bridge) return
    this.settings = await this.bridge.setNvdKey(key)
  }

  async open(url: string) {
    const opened = await this.bridge?.openExternal(url)
    if (opened) return
    this.say(
      url.startsWith('ms-settings:') && this.platform?.runtime === 'browser'
        ? 'Nella prova nel browser Windows Update non si apre: sul PC vero si apre la pagina delle Impostazioni.'
        : 'Questo collegamento non si può aprire da qui.'
    )
  }
}
