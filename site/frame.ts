// A mock host app. The test page loads it in an iframe so the launcher sees a
// real viewport (phone width, fixed positioning) exactly as on a host site.
import '../src/index'
import type { MdcuLauncherElement } from '../src/index'

interface MockSite { name: string; nav: string[]; heading: string; rows: [string, string][] }

const SITES: Record<string, MockSite> = {
  precede: { name: 'Precede', nav: ['Grading Forms', 'COI Declaration'], heading: 'Grading forms',
    rows: [['Clinical skills OSCE, Year 4', 'Due 12 Dec'], ['Small-group discussion, Block 3', '3 of 18 graded'], ['Pediatrics practical exam', 'Submitted']] },
  feedback: { name: 'Exam Feedback', nav: ['Examinations', 'Reflection Forms', 'Peer Assessments'], heading: 'Examinations',
    rows: [['Comprehensive Exam I, 2026', 'Released'], ['Block 3 MCQ: Cardiovascular', 'Released'], ['Formative OSCE, Year 3', 'Pending']] },
  coop: { name: 'Coop', nav: ['Students', 'Remediation', 'Reports'], heading: 'Students',
    rows: [['Year 3 cohort', '312 students'], ['Open remediation cases', '14'], ['Enrollment sync', 'Updated today']] },
  rollcall: { name: 'Rollcall', nav: ['Sessions', 'Students'], heading: "Today's sessions",
    rows: [['Pharmacology lecture, 08:00', '287 of 312 checked in'], ['Anatomy lab, 13:00', 'QR code open'], ['Clinical skills, 15:00', 'Not started']] },
  eiss: { name: 'EISS', nav: ['Dashboard'], heading: 'Standard-setting sessions',
    rows: [['Comprehensive Exam II, Ebel', '7 of 9 raters done'], ['Block 5 MCQ, Angoff', 'Draft'], ['NL1 mock exam, Ebel', 'MPL 62.4%']] },
  ttbl: { name: 'tTBL', nav: ['Sessions', 'Teams'], heading: 'TBL sessions',
    rows: [['Renal block, module 2: t-RAT', 'Live'], ['Cardiovascular block, module 4', 'Scheduled'], ['GI block, module 1', 'Results ready']] },
  kb: { name: 'Knowledge Base', nav: ['Web apps', 'Procedures'], heading: 'Knowledge base',
    rows: [['Declaring a conflict of interest', 'Precede'], ['Setting up an Ebel session', 'EISS'], ['Taking attendance with QR codes', 'Rollcall']] },
  other: { name: 'Unlisted app', nav: ['Home'], heading: 'A site that is not in services.json',
    rows: [['No tile is marked as current', 'Auto-detect finds nothing']] },
}

const LOGO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h10l6 6v10H4z"/><path d="M14 4v6h6"/></svg>'
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

const params = new URLSearchParams(location.search)
const siteId = params.get('site') ?? 'precede'
const theme = params.get('theme') ?? 'auto'
const audience = params.get('audience') ?? 'staff'
const src = params.get('src') // null = the package default URL
const site = SITES[siteId] ?? SITES.other!

document.documentElement.dataset.theme = theme
document.title = `${site.name} (mock)`

const launcher = document.createElement('mdcu-launcher') as MdcuLauncherElement
if (audience === 'staff' || audience === 'student') launcher.setAttribute('audience', audience)
if (siteId !== 'other') launcher.setAttribute('current', siteId)
if (theme !== 'auto') launcher.setAttribute('theme', theme)
if (src !== null) launcher.setAttribute('src', src)
const logo = params.get('logo')
if (logo !== null) launcher.setAttribute('logo', logo)

const app = document.getElementById('app')!
app.innerHTML = `
  <div class="nav">
    <div class="logo">${LOGO}<span>${esc(site.name)}</span></div>
    <div class="links">${site.nav.map(n => `<span>${esc(n)}</span>`).join('')}</div>
    <div class="right"><span class="avatar" aria-hidden="true">ST</span></div>
  </div>
  <div class="body">
    <h2>${esc(site.heading)}</h2>
    ${site.rows.map(r => `<div class="row"><span>${esc(r[0])}</span><span>${esc(r[1])}</span></div>`).join('')}
  </div>`
app.querySelector('.right')!.prepend(launcher)

// Report to the test page; don't actually leave the mock.
const post = (msg: object) => parent !== window && parent.postMessage({ from: 'mdcu-frame', ...msg }, location.origin)

launcher.addEventListener('mdcu-launcher-load', e => {
  const { source, error, manifest } = e.detail
  post({ type: 'load', source, error, count: manifest.services.length })
})
launcher.addEventListener('mdcu-launcher-select', e => {
  const { service } = e.detail
  if (service.id === launcher.currentService?.id) return
  e.preventDefault()
  post({ type: 'select', name: service.name, url: service.url })
})

if (!launcher.audience) post({ type: 'badge' }) // no menu, so no load event either
if (params.get('open') === '1') requestAnimationFrame(() => launcher.show({ focus: false }))
