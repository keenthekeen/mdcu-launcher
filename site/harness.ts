import { defaultServicesUrl } from '../src/loader'
import { toAudience } from '../src/manifest'

const HOSTS: Record<string, string> = {
  precede: 'precede.aa.md.chula.ac.th/grading-forms',
  feedback: 'examfeedback.md.chula.ac.th/exam-reports',
  coop: 'coop.aa.md.chula.ac.th/students',
  rollcall: 'rollcall.aa.md.chula.ac.th/sessions',
  eiss: 'eiss.aa.md.chula.ac.th/dashboard',
  ttbl: 'ttbl.aa.md.chula.ac.th/sessions',
  kb: 'kb.aa.md.chula.ac.th',
  other: 'some-other-app.md.chula.ac.th',
}

const LIST_FILES = { staff: 'services.json', student: 'services-student.json' }
const listFile = () => LIST_FILES[toAudience(state.audience) ?? 'staff']

function source(key: string): string | null | undefined {
  if (key === 'hosted') return new URL(listFile(), location.href).href
  if (key === 'production') return null // attribute omitted: the package default
  if (key === 'broken') return new URL('does-not-exist.json', location.href).href
  if (key === 'bundled') return ''
  return undefined
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const frame = $<HTMLIFrameElement>('frame')
const status = $('status')

const state = { site: 'precede', audience: 'staff', src: 'hosted', theme: 'auto', phone: false }

function readHash() {
  const p = new URLSearchParams(location.hash.slice(1))
  for (const k of ['site', 'audience', 'src', 'theme'] as const) {
    const v = p.get(k)
    if (v) state[k] = v
  }
  state.phone = p.get('phone') === '1'
}

function writeHash() {
  const p = new URLSearchParams({ site: state.site, audience: state.audience, src: state.src, theme: state.theme })
  if (state.phone) p.set('phone', '1')
  history.replaceState(null, '', `#${p}`)
}

function snippet(): string {
  const attrs: string[] = []
  if (toAudience(state.audience)) attrs.push(`audience="${state.audience}"`)
  if (state.site !== 'other') attrs.push(`current="${state.site}"`)
  const src = source(state.src)
  if (src === '') attrs.push('src=""')
  else if (state.src === 'broken') attrs.push(`src="${src}"`)
  if (state.theme !== 'auto') attrs.push(`theme="${state.theme}"`)
  const script = new URL('mdcu-launcher.js', location.href).href
  return `// In your app's entry (Vite, Next.js client component, Nuxt client plugin):
import '@keenthekeen/mdcu-launcher'

<!-- or, without a bundler -->
<script type="module" src="${script}"></script>

<!-- in the header -->
<mdcu-launcher${attrs.map(a => ' ' + a).join('')}></mdcu-launcher>`
}

function loadFrame(open = true) {
  const p = new URLSearchParams({ site: state.site, audience: state.audience, theme: state.theme })
  const src = source(state.src)
  if (src !== null && src !== undefined) p.set('src', src)
  // The student badge's logo: this site's copy, a missing file with "Broken URL" (shows the
  // text fallback), or the package default with "Production URL".
  if (state.src !== 'production') p.set('logo', new URL(state.src === 'broken' ? 'does-not-exist.webp' : 'mdcu.webp', location.href).href)
  if (open) p.set('open', '1')
  status.textContent = 'Loading…'
  status.dataset.kind = ''
  frame.src = `frame.html?${p}`
}

function render(reloadFrame = true) {
  $<HTMLSelectElement>('site').value = state.site
  $<HTMLSelectElement>('audience').value = state.audience
  $<HTMLSelectElement>('src').value = state.src
  $<HTMLSelectElement>('theme').value = state.theme
  $<HTMLInputElement>('phone').checked = state.phone
  $('window').classList.toggle('phone', state.phone)
  $('url').textContent = HOSTS[state.site]!
  $('snippet').textContent = snippet()
  writeHash()
  if (reloadFrame) loadFrame()
}

let toastTimer: number | undefined
window.addEventListener('message', e => {
  if (e.origin !== location.origin || e.data?.from !== 'mdcu-frame') return
  const d = e.data
  if (d.type === 'badge') {
    status.dataset.kind = ''
    status.textContent = 'No audience: only the badge shows. There is no menu and no request.'
  } else if (d.type === 'load') {
    const file = listFile()
    const where = state.src === 'production' ? defaultServicesUrl(toAudience(state.audience) ?? 'staff') : state.src === 'hosted' ? `the hosted ${file}` : ''
    if (d.source === 'remote') {
      status.dataset.kind = 'ok'
      status.textContent = `Loaded ${d.count} services from ${where}.`
    } else {
      status.dataset.kind = d.error ? 'warn' : ''
      status.textContent = d.error
        ? `Could not load ${file} (${d.error}). Using the bundled list of ${d.count} services.`
        : `No request made. Using the bundled list of ${d.count} services.`
    }
  } else if (d.type === 'select') {
    const prev = status.textContent
    const kind = status.dataset.kind ?? ''
    status.dataset.kind = 'info'
    status.textContent = `Would open ${d.name}: ${d.url}`
    clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => { status.textContent = prev; status.dataset.kind = kind }, 2600)
  }
})

$<HTMLSelectElement>('site').addEventListener('change', e => { state.site = (e.target as HTMLSelectElement).value; render() })
$<HTMLSelectElement>('audience').addEventListener('change', e => { state.audience = (e.target as HTMLSelectElement).value; render() })
$<HTMLSelectElement>('src').addEventListener('change', e => { state.src = (e.target as HTMLSelectElement).value; render() })
$<HTMLSelectElement>('theme').addEventListener('change', e => { state.theme = (e.target as HTMLSelectElement).value; render() })
$<HTMLInputElement>('phone').addEventListener('change', e => { state.phone = (e.target as HTMLInputElement).checked; render(false) })
$('reload').addEventListener('click', () => frame.contentWindow?.location.reload())
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(snippet())
    $('copy').textContent = 'Copied'
  } catch {
    $('copy').textContent = 'Copy failed'
  }
  setTimeout(() => { $('copy').textContent = 'Copy' }, 1500)
})

window.addEventListener('hashchange', () => { readHash(); render() })
readHash()
render()
