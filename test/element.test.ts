import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../src/index'
import { clearManifestCache, type MdcuLauncherElement } from '../src/index'
import { BUNDLED_MANIFEST } from '../src/manifest'

function mount(attrs: Record<string, string>): MdcuLauncherElement {
  const el = document.createElement('mdcu-launcher')
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  document.body.append(el)
  return el
}

const loaded = (el: MdcuLauncherElement) =>
  new Promise<CustomEvent>(resolve => el.addEventListener('mdcu-launcher-load', e => resolve(e), { once: true }))

const shadow = (el: MdcuLauncherElement) => el.shadowRoot!

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })))
})
afterEach(() => {
  document.body.innerHTML = ''
  clearManifestCache()
  vi.unstubAllGlobals()
})

describe('<mdcu-launcher>', () => {
  it('is registered', () => {
    expect(customElements.get('mdcu-launcher')).toBeDefined()
  })

  it('renders the bundled list straight away and marks the current site', () => {
    const el = mount({ src: '', current: 'rollcall' })
    const tiles = [...shadow(el).querySelectorAll('.tile')]
    expect(tiles).toHaveLength(BUNDLED_MANIFEST.services.length)
    const current = shadow(el).querySelector('[aria-current="page"]')
    expect(current?.getAttribute('href')).toBe('https://rollcall.aa.md.chula.ac.th/')
    expect(el.currentService?.id).toBe('rollcall')
  })

  it('keeps the bundled list when the fetch fails', async () => {
    const el = mount({ src: 'https://h/services.json' })
    const e = await loaded(el)
    expect(e.detail.source).toBe('bundled')
    expect(el.source).toBe('bundled')
    expect(el.loadError).toBe('HTTP 503')
    expect(shadow(el).querySelectorAll('.tile')).toHaveLength(BUNDLED_MANIFEST.services.length)
  })

  it('switches to the hosted list once loaded', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({
      version: 1, title: 'Hosted', services: [{ id: 'one', name: 'One', url: 'https://one.example' }],
    })))
    const el = mount({ src: 'https://h/services.json', current: 'one' })
    await loaded(el)
    expect(el.source).toBe('remote')
    expect(shadow(el).querySelectorAll('.tile')).toHaveLength(1)
    expect(shadow(el).querySelector('.title')?.firstChild?.textContent).toBe('Hosted')
  })

  it('opens and closes from the trigger and Escape', () => {
    const el = mount({ src: '' })
    const trigger = shadow(el).querySelector<HTMLButtonElement>('.trigger')!
    const panel = shadow(el).querySelector<HTMLElement>('.panel')!
    expect(panel.hidden).toBe(true)
    trigger.click()
    expect(el.isOpen).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(panel.hidden).toBe(false)
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }))
    expect(el.isOpen).toBe(false)
    expect(panel.hidden).toBe(true)
  })

  it('renders the brand badge with the manifest title', () => {
    const el = mount({ src: '' })
    const trigger = shadow(el).querySelector('.trigger')!
    expect(trigger.classList.contains('badge')).toBe(true)
    expect(trigger.querySelector('.badge-full')?.textContent).toBe(BUNDLED_MANIFEST.title)
    expect(trigger.getAttribute('aria-label')).toBe(`${BUNDLED_MANIFEST.title} services`)
  })

  it('updates the current site without losing panel behaviour', () => {
    const el = mount({ src: '', current: 'coop' })
    el.setAttribute('current', 'eiss')
    expect(shadow(el).querySelector('[aria-current="page"]')?.getAttribute('data-id')).toBe('eiss')
    el.show()
    const outside = document.createElement('button')
    document.body.append(outside)
    const tile = shadow(el).querySelector<HTMLElement>('.tile')!
    tile.dispatchEvent(new FocusEvent('focusout', { bubbles: true, composed: true, relatedTarget: outside }))
    expect(el.isOpen).toBe(false)
  })

  it('lets the host cancel navigation', () => {
    const el = mount({ src: '' })
    el.addEventListener('mdcu-launcher-select', e => e.preventDefault())
    el.show()
    const tile = shadow(el).querySelector<HTMLAnchorElement>('.tile')!
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true })
    tile.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
    expect(el.isOpen).toBe(false)
  })
})
