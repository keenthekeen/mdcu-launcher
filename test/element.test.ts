import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../src/index'
import { clearManifestCache, DEFAULT_LOGO_URL, type MdcuLauncherElement } from '../src/index'
import { BUNDLED_MANIFEST, BUNDLED_STUDENT_MANIFEST } from '../src/manifest'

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
    const el = mount({ audience: 'staff', src: '', current: 'rollcall' })
    const tiles = [...shadow(el).querySelectorAll('.tile')]
    expect(tiles).toHaveLength(BUNDLED_MANIFEST.services.length)
    const current = shadow(el).querySelector('[aria-current="page"]')
    expect(current?.getAttribute('href')).toBe('https://rollcall.aa.md.chula.ac.th/')
    expect(el.currentService?.id).toBe('rollcall')
  })

  it('labels the staff menu', () => {
    const el = mount({ audience: 'staff', src: '' })
    expect(shadow(el).querySelector('.audience-badge')?.textContent).toBe('Staff')
  })

  it('shows the student list for audience="student"', async () => {
    const el = mount({ audience: 'student', current: 'rollcall' })
    expect(el.audience).toBe('student')
    const ids = [...shadow(el).querySelectorAll<HTMLElement>('.tile')].map(t => t.dataset.id)
    expect(ids).toEqual(BUNDLED_STUDENT_MANIFEST.services.map(s => s.id))
    expect(ids).not.toContain('coop')
    expect(shadow(el).querySelector('.audience-badge')?.textContent).toBe('Student')
    expect(shadow(el).querySelector('[aria-current="page"]')?.getAttribute('data-id')).toBe('rollcall')
    await loaded(el)
    expect(fetch).toHaveBeenCalledWith('https://launcher.aa.md.chula.ac.th/services-student.json', expect.anything())
    expect(el.manifest).toBe(BUNDLED_STUDENT_MANIFEST)
  })

  it('shows the faculty logo as the student badge', () => {
    const el = mount({ audience: 'student', src: '' })
    const trigger = shadow(el).querySelector<HTMLButtonElement>('button.trigger')!
    expect(trigger.querySelector('img')?.getAttribute('src')).toBe(DEFAULT_LOGO_URL)
    expect(trigger.querySelector('.badge-full')).toBeNull()
    expect(trigger.getAttribute('aria-label')).toBe(`${BUNDLED_STUDENT_MANIFEST.title} services`)
    trigger.click()
    expect(el.isOpen).toBe(true)
  })

  it('falls back to the text badge when the logo fails, and remembers the failure', () => {
    // Failures are remembered per URL for the page, so this test uses its own URL.
    const logo = 'https://h/fails.png'
    const el = mount({ audience: 'student', src: '', logo })
    shadow(el).querySelector('img')!.dispatchEvent(new Event('error'))
    expect(shadow(el).querySelector('img')).toBeNull()
    expect(shadow(el).querySelector('.trigger .badge-full')?.textContent).toBe(BUNDLED_STUDENT_MANIFEST.title)
    const again = mount({ audience: 'student', src: '', logo })
    expect(shadow(again).querySelector('img')).toBeNull()
    expect(shadow(again).querySelector('.trigger .badge-full')).not.toBeNull()
  })

  it('uses the logo as the text badge\'s mark for the staff menu', () => {
    const el = mount({ audience: 'staff', src: '' })
    const mark = shadow(el).querySelector('.trigger .mark')!
    expect(mark.tagName).toBe('IMG')
    expect(mark.getAttribute('src')).toBe(DEFAULT_LOGO_URL)
    expect(shadow(el).querySelector('.trigger .badge-full')).not.toBeNull()
  })

  it('falls back to the graduation-cap mark when the staff logo fails', () => {
    const logo = 'https://h/staff-fails.png'
    const el = mount({ audience: 'staff', src: '', logo })
    shadow(el).querySelector('.trigger img')!.dispatchEvent(new Event('error'))
    const mark = shadow(el).querySelector('.trigger .mark')!
    expect(mark.tagName).toBe('SPAN')
    expect(mark.querySelector('svg')).not.toBeNull()
    expect(shadow(el).querySelector('.trigger .badge-full')).not.toBeNull()
  })

  it.each([
    ['the staff menu', { audience: 'staff' }],
    ['the student menu', { audience: 'student' }],
  ])('uses the text badge with the icon for %s with an empty logo attribute', (_name, attrs: Record<string, string>) => {
    const el = mount({ src: '', logo: '', ...attrs })
    expect(shadow(el).querySelector('.trigger img')).toBeNull()
    expect(shadow(el).querySelector('.trigger span.mark svg')).not.toBeNull()
    expect(shadow(el).querySelector('.trigger .badge-full')).not.toBeNull()
  })

  it('switches lists when the audience changes', async () => {
    const el = mount({ audience: 'staff', src: '' })
    await loaded(el)
    el.setAttribute('audience', 'student')
    expect(shadow(el).querySelectorAll('.tile')).toHaveLength(BUNDLED_STUDENT_MANIFEST.services.length)
    await loaded(el)
    el.show()
    el.removeAttribute('audience')
    expect(el.isOpen).toBe(false)
    expect(shadow(el).querySelector('.panel')).toBeNull()
    el.setAttribute('audience', 'staff')
    expect(shadow(el).querySelectorAll('.tile')).toHaveLength(BUNDLED_MANIFEST.services.length)
    expect(shadow(el).querySelector('.audience-badge')?.textContent).toBe('Staff')
  })

  it.each([['no'], ['an unknown']])('shows only the badge, with %s audience', async which => {
    const el = mount(which === 'no' ? {} : { audience: 'admin' })
    expect(el.audience).toBeNull()
    const trigger = shadow(el).querySelector('[part="trigger"]')!
    expect(trigger.tagName).toBe('SPAN')
    // Only the logo, which carries the title as its alt text.
    const img = trigger.querySelector('img')!
    expect(img.getAttribute('src')).toBe(DEFAULT_LOGO_URL)
    expect(img.getAttribute('alt')).toBe(BUNDLED_MANIFEST.title)
    expect(trigger.querySelector('.badge-full')).toBeNull()
    expect(trigger.querySelector('.chev')).toBeNull()
    expect(shadow(el).querySelector('.panel')).toBeNull()
    ;(trigger as HTMLElement).click()
    el.show()
    expect(el.isOpen).toBe(false)
    await new Promise(r => setTimeout(r, 0))
    expect(fetch).not.toHaveBeenCalled()
  })

  it('keeps the bundled list when the fetch fails', async () => {
    const el = mount({ audience: 'staff', src: 'https://h/services.json' })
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
    const el = mount({ audience: 'staff', src: 'https://h/services.json', current: 'one' })
    await loaded(el)
    expect(el.source).toBe('remote')
    expect(shadow(el).querySelectorAll('.tile')).toHaveLength(1)
    expect(shadow(el).querySelector('.title')?.firstChild?.textContent).toBe('Hosted')
  })

  it('opens and closes from the trigger and Escape', () => {
    const el = mount({ audience: 'staff', src: '' })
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

  it('renders the staff badge in green without the "MDCU" prefix', () => {
    const el = mount({ audience: 'staff', src: '' })
    const trigger = shadow(el).querySelector('.trigger')!
    expect(trigger.classList.contains('badge')).toBe(true)
    expect(trigger.classList.contains('staff')).toBe(true)
    expect(BUNDLED_MANIFEST.title).toBe('MDCU Academic Affairs')
    expect(trigger.querySelector('.badge-full')?.textContent).toBe('Academic Affairs')
    expect(trigger.querySelector('.badge-short')?.textContent).toBe('Academic Affairs')
    // The accessible name keeps the full title.
    expect(trigger.getAttribute('aria-label')).toBe(`${BUNDLED_MANIFEST.title} services`)
  })

  it('falls back to the full-title text badge without a menu when the logo fails', () => {
    const el = mount({ logo: 'https://h/none-fails.png' })
    shadow(el).querySelector('.trigger img')!.dispatchEvent(new Event('error'))
    const trigger = shadow(el).querySelector('.trigger')!
    expect(trigger.tagName).toBe('SPAN')
    expect(trigger.classList.contains('staff')).toBe(false)
    expect(trigger.querySelector('span.mark svg')).not.toBeNull()
    expect(trigger.querySelector('.badge-full')?.textContent).toBe(BUNDLED_MANIFEST.title)
  })

  it('updates the current site without losing panel behaviour', () => {
    const el = mount({ audience: 'staff', src: '', current: 'coop' })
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
    const el = mount({ audience: 'staff', src: '' })
    el.addEventListener('mdcu-launcher-select', e => e.preventDefault())
    el.show()
    const tile = shadow(el).querySelector<HTMLAnchorElement>('.tile')!
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true })
    tile.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
    expect(el.isOpen).toBe(false)
  })
})
