import { serviceIcon, UI_ICONS } from './icons'
import { DEFAULT_SERVICES_URL, loadManifest, type ManifestResult, type ManifestSource } from './loader'
import { BUNDLED_MANIFEST, type LauncherManifest, type LauncherService } from './manifest'
import { STYLES } from './styles'

export interface LauncherToggleDetail { open: boolean }
export interface LauncherSelectDetail { service: LauncherService }

const PALETTE = new Set(['indigo', 'teal', 'amber', 'pink', 'green', 'slate'])
const NARROW = 560
const EDGE = 8
const GAP = 8

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

function cssColor(c: string | undefined, fallback: string): string {
  if (c && PALETTE.has(c)) return `var(--_${c})`
  if (c && /^[#a-zA-Z0-9(),.%\s-]+$/.test(c) && (typeof CSS === 'undefined' || CSS.supports('color', c))) return c
  return `var(--_${fallback})`
}

/** Abbreviated badge text for medium screens, e.g. "MDCU Academic Affairs" -> "MDCU Acad". */
function shortTitle(title: string): string {
  const [first = title, second] = title.split(/\s+/)
  return second ? `${first} ${second.slice(0, 4)}` : first
}

function hostOf(url: string): string {
  try { return new URL(url).host } catch { return url }
}

// Lets the module be imported during SSR (Next.js, Nuxt): the class only
// extends the real HTMLElement in a browser, and is never defined on the server.
const Base = (typeof HTMLElement === 'undefined' ? class {} : HTMLElement) as typeof HTMLElement

/**
 * `<mdcu-launcher>`: a menu of MDCU Academic Affairs services, opened from a brand badge.
 *
 * Attributes:
 * - `current`  id of the service this page belongs to; auto-detected from the hostname when omitted
 * - `src`      URL of services.json; an empty value skips the request and uses the bundled list
 * - `align`    end (default) | start: which edge of the badge the panel lines up with
 * - `theme`    auto (default) | light | dark
 * - `target`   link target for services; defaults to _blank (new tab)
 *
 * Events: `mdcu-launcher-load`, `mdcu-launcher-toggle`, and the cancelable `mdcu-launcher-select`.
 */
export class MdcuLauncherElement extends Base {
  static readonly observedAttributes = ['current', 'src', 'align', 'theme', 'target']

  #root: ShadowRoot
  #manifest: LauncherManifest = BUNDLED_MANIFEST
  #source: ManifestSource = 'bundled'
  #loadError: string | undefined
  #loadToken = 0
  #open = false
  #trigger!: HTMLButtonElement
  #panel!: HTMLElement
  #rendered = false

  constructor() {
    super()
    this.#root = this.attachShadow({ mode: 'open' })
  }

  // ---------- public API ----------

  /** The list in use: the hosted one once loaded, otherwise the bundled one. */
  get manifest(): LauncherManifest { return this.#manifest }
  /** Where `manifest` came from. */
  get source(): ManifestSource { return this.#source }
  /** Why the hosted list was not used, if a fetch failed. */
  get loadError(): string | undefined { return this.#loadError }
  get isOpen(): boolean { return this.#open }

  /** The service for the current page, from `current` or the page hostname. */
  get currentService(): LauncherService | undefined {
    const services = this.#manifest.services
    const id = this.getAttribute('current')
    if (id) return services.find(s => s.id === id)
    const here = typeof location === 'undefined' ? '' : location.host
    return here ? services.find(s => hostOf(s.url) === here) : undefined
  }

  /** Opens the panel. Pass `{ focus: false }` to leave focus where it is. */
  show(options: { focus?: boolean } = {}): void { this.#setOpen(true, options.focus ?? true) }
  /** Closes the panel. Pass `{ focus: false }` to skip returning focus to the trigger. */
  hide(options: { focus?: boolean } = {}): void { this.#setOpen(false, options.focus ?? true) }
  toggle(): void { this.#setOpen(!this.#open) }

  // ---------- lifecycle ----------

  connectedCallback(): void {
    if (!this.#rendered) this.#render()
    this.#load()
  }

  disconnectedCallback(): void {
    this.#setOpen(false, false)
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (!this.#rendered || oldValue === newValue) return
    if (name === 'src') { this.#load(); return }
    if (name === 'theme') return // pure CSS
    // current, target and align only affect the panel
    this.#renderPanel()
    if (this.#open) this.#position()
  }

  // ---------- data ----------

  #load(): void {
    const src = this.hasAttribute('src') ? this.getAttribute('src')! : DEFAULT_SERVICES_URL
    const token = ++this.#loadToken
    loadManifest(src).then(result => {
      if (token !== this.#loadToken) return
      this.#apply(result)
    })
  }

  #apply(result: ManifestResult): void {
    this.#source = result.source
    this.#loadError = result.error
    if (result.manifest !== this.#manifest) {
      this.#manifest = result.manifest
      const focusedIndex = this.#tiles().indexOf(this.#root.activeElement as HTMLAnchorElement)
      this.#renderTrigger()
      this.#renderPanel()
      if (this.#open) {
        this.#position()
        if (focusedIndex >= 0) (this.#tiles()[focusedIndex] ?? this.#tiles()[0])?.focus()
      }
    }
    this.dispatchEvent(new CustomEvent<ManifestResult>('mdcu-launcher-load', { detail: result }))
  }

  // ---------- rendering ----------

  #render(): void {
    this.#root.innerHTML = `<style>${STYLES}</style><button class="trigger" type="button" part="trigger" aria-haspopup="dialog" aria-expanded="false" aria-controls="panel"></button><div class="panel" id="panel" part="panel" role="dialog" hidden></div>`
    this.#trigger = this.#root.querySelector('.trigger')!
    this.#panel = this.#root.querySelector('.panel')!
    if ('popover' in this.#panel) this.#panel.popover = 'manual'
    this.#renderTrigger()
    this.#renderPanel()
    this.#bind()
    this.#rendered = true
  }

  #renderTrigger(): void {
    const t = this.#trigger
    const title = this.#manifest.title
    const label = `${title} services`
    t.className = 'trigger badge'
    t.setAttribute('aria-label', label)
    t.innerHTML = `<span class="mark">${UI_ICONS.cap}</span><span class="badge-text"><span class="badge-full">${esc(title)}</span><span class="badge-short">${esc(shortTitle(title))}</span></span>${UI_ICONS.chev}`
  }

  #renderPanel(): void {
    const m = this.#manifest
    const current = this.currentService
    const target = this.getAttribute('target') ?? '_blank'
    const targetAttr = target ? ` target="${esc(target)}"${target === '_blank' ? ' rel="noopener"' : ''}` : ''

    const tile = (s: LauncherService) => `
      <a class="tile" part="tile" href="${esc(s.url)}" data-id="${esc(s.id)}" style="--tc:${esc(cssColor(s.color, 'indigo'))}"
        ${s.id === current?.id ? 'aria-current="page"' : targetAttr} aria-describedby="desc">
        <span class="ico">${serviceIcon(s.icon)}</span><span>${esc(s.name)}</span>
      </a>`

    const blocks = m.groups
      .map(g => {
        const members = m.services.filter(s => s.group === g.id)
        if (members.length === 0) return ''
        const aria = g.note ? `${g.label}: ${g.note}` : g.label
        return `
          <div class="group" role="group" aria-label="${esc(aria)}" style="--gc:${esc(cssColor(g.color, 'indigo'))}">
            <div class="group-label"><b>${esc(g.label)}</b>${g.note ? `<span>${esc(g.note)}</span>` : ''}</div>
            <div class="grid">${members.map(tile).join('')}</div>
          </div>`
      })
      .join('')
    const ungrouped = m.services.filter(s => !s.group)
    const others = ungrouped.length
      ? `<div class="grid" role="group" aria-label="${blocks ? 'Other services' : 'Services'}">${ungrouped.map(tile).join('')}</div>`
      : ''

    this.#panel.setAttribute('aria-label', `${m.title} services`)
    this.#panel.innerHTML = `
      <div class="head">
        <span class="mark">${UI_ICONS.cap}</span>
        <div><div class="title">${esc(m.title)}<span class="staff-badge">Staff</span></div>${m.subtitle ? `<div class="subtitle" lang="th">${esc(m.subtitle)}</div>` : ''}</div>
      </div>
      ${blocks}${others}
      <div class="desc" id="desc" aria-live="polite"></div>`
    this.#describe(current)
  }

  #describe(s: LauncherService | undefined): void {
    const desc = this.#root.getElementById('desc')
    if (!desc) return
    if (!s) { desc.textContent = 'Choose a service to open it.'; return }
    const group = s.group ? this.#manifest.groups.find(g => g.id === s.group) : undefined
    const name = group ? `${group.label} · ${s.name}` : s.name
    desc.innerHTML = `<b>${esc(name)}</b>${s.description ? `<br>${esc(s.description)}` : ''}`
  }

  #tiles(): HTMLAnchorElement[] {
    return [...this.#panel.querySelectorAll<HTMLAnchorElement>('.tile')]
  }

  #serviceFor(el: Element | null): LauncherService | undefined {
    const tile = el?.closest<HTMLElement>('.tile')
    return tile ? this.#manifest.services.find(s => s.id === tile.dataset.id) : undefined
  }

  // ---------- open / close ----------

  #setOpen(open: boolean, moveFocus = true): void {
    if (open === this.#open || !this.#rendered) return
    this.#open = open
    this.#trigger.setAttribute('aria-expanded', String(open))
    const panel = this.#panel
    if (open) {
      panel.hidden = false
      if (panel.popover && !panel.matches(':popover-open')) panel.showPopover()
      this.#position()
      this.#describe(this.currentService)
      if (moveFocus) {
        const tiles = this.#tiles()
        ;(tiles.find(t => t.getAttribute('aria-current') === 'page') ?? tiles[0])?.focus()
      }
      document.addEventListener('pointerdown', this.#onOutside, true)
      window.addEventListener('resize', this.#onViewport)
      window.addEventListener('scroll', this.#onViewport, { capture: true, passive: true })
    } else {
      if (panel.popover && panel.matches(':popover-open')) panel.hidePopover()
      panel.hidden = true
      document.removeEventListener('pointerdown', this.#onOutside, true)
      window.removeEventListener('resize', this.#onViewport)
      window.removeEventListener('scroll', this.#onViewport, { capture: true })
      if (moveFocus) this.#trigger.focus()
    }
    this.dispatchEvent(new CustomEvent<LauncherToggleDetail>('mdcu-launcher-toggle', { detail: { open } }))
  }

  /** Places the panel against the trigger in viewport coordinates and keeps it on screen. */
  #position(): void {
    const panel = this.#panel
    const r = this.#trigger.getBoundingClientRect()
    const vw = document.documentElement.clientWidth || window.innerWidth
    const vh = window.innerHeight
    const narrow = vw < NARROW
    const width = narrow ? vw - 2 * EDGE : Math.min(340, vw - 2 * EDGE)
    const alignEnd = this.getAttribute('align') !== 'start'
    let left = narrow ? EDGE : alignEnd ? r.right - width : r.left
    left = Math.max(EDGE, Math.min(left, vw - width - EDGE))

    const below = vh - r.bottom - GAP - EDGE
    const above = r.top - GAP - EDGE
    panel.style.maxHeight = ''
    const wanted = panel.scrollHeight
    const up = wanted > below && above > below

    Object.assign(panel.style, {
      width: `${width}px`,
      left: `${left}px`,
      right: 'auto',
      top: up ? 'auto' : `${r.bottom + GAP}px`,
      bottom: up ? `${vh - r.top + GAP}px` : 'auto',
      maxHeight: `${Math.max(160, up ? above : below)}px`,
      transformOrigin: `${up ? 'bottom' : 'top'} ${alignEnd && !narrow ? 'right' : 'left'}`,
    })
  }

  // ---------- events ----------

  #onOutside = (e: PointerEvent) => {
    if (!e.composedPath().includes(this)) this.#setOpen(false, false)
  }

  #onViewport = () => {
    if (this.#open) this.#position()
  }

  #bind(): void {
    const root = this.#root

    root.addEventListener('click', e => {
      const target = e.target as Element
      if (target.closest('.trigger')) { this.toggle(); return }
      const service = this.#serviceFor(target)
      if (!service) return
      const select = new CustomEvent<LauncherSelectDetail>('mdcu-launcher-select', { detail: { service }, cancelable: true })
      const isCurrent = service.id === this.currentService?.id
      // The current site's tile just closes the menu, as you are already there.
      if (!this.dispatchEvent(select) || isCurrent) {
        e.preventDefault()
        this.#setOpen(false)
      }
    })

    const describeFrom = (e: Event) => {
      const s = this.#serviceFor(e.target as Element)
      if (s) this.#describe(s)
    }
    root.addEventListener('pointerover', describeFrom)
    root.addEventListener('focusin', describeFrom)

    // Tabbing out of the panel closes it without stealing focus back.
    this.#panel.addEventListener('focusout', e => {
      const next = (e as FocusEvent).relatedTarget as Node | null
      if (next && !root.contains(next)) this.#setOpen(false, false)
    })

    root.addEventListener('keydown', e => {
      const ev = e as KeyboardEvent
      if (!this.#open) return
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); this.#setOpen(false); return }
      const tiles = this.#tiles()
      const cur = tiles.indexOf(root.activeElement as HTMLAnchorElement)
      if (cur < 0) return
      let next: HTMLAnchorElement | undefined
      if (ev.key === 'Home') next = tiles[0]
      else if (ev.key === 'End') next = tiles[tiles.length - 1]
      else if (ev.key === 'ArrowRight') next = tiles[Math.min(cur + 1, tiles.length - 1)]
      else if (ev.key === 'ArrowLeft') next = tiles[Math.max(cur - 1, 0)]
      else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') next = nearestVertical(tiles, cur, ev.key === 'ArrowDown')
      else return
      ev.preventDefault()
      next?.focus()
    })
  }
}

/** Finds the closest tile in the next row up or down, so arrows work across groups of any size. */
function nearestVertical<T extends HTMLElement>(tiles: T[], index: number, down: boolean): T | undefined {
  const from = tiles[index]!.getBoundingClientRect()
  const cx = from.left + from.width / 2
  let best: T | undefined
  let bestScore = Infinity
  for (const t of tiles) {
    const r = t.getBoundingClientRect()
    const dy = down ? r.top - from.bottom : from.top - r.bottom
    if (dy < -1) continue
    const score = dy * 1000 + Math.abs(r.left + r.width / 2 - cx)
    if (t !== tiles[index] && score < bestScore) { bestScore = score; best = t }
  }
  return best
}

/** Registers the element. Safe to call more than once, and a no-op outside the browser. */
export function defineMdcuLauncher(tag = 'mdcu-launcher'): void {
  if (typeof customElements === 'undefined' || customElements.get(tag)) return
  customElements.define(tag, tag === 'mdcu-launcher' ? MdcuLauncherElement : class extends MdcuLauncherElement {})
}
