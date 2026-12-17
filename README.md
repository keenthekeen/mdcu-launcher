# @keenthekeen/mdcu-launcher

A shared service menu for MDCU Academic Affairs web apps, as a framework-free **Web Component**: `<mdcu-launcher>`.

- **One element for every stack.** It's a standard custom element with Shadow DOM and no dependencies, so it works the same in Precede and Coop (Laravel + Vue/Inertia), Rollcall (Blade), tTBL (Next.js) and EISS (Nuxt). Host CSS can't leak in, and the element's CSS can't leak out.
- **One list per audience, hosted centrally.** Staff and students get separate menus. The element requests `services.json` (staff) or `services-student.json` (students) from the launcher site, so adding or renaming a service doesn't need a release of every app.
- **Browser cache, then a fallback.** The request goes through the normal HTTP cache (nginx sends `Cache-Control` and `ETag`). If it fails for any reason (offline, CORS, 4xx/5xx, timeout, invalid JSON, a newer schema), the element keeps the list bundled into the package, which it shows from the first paint anyway.

It renders option A from the design mockups: a brand badge for the site header, usually next to the user menu. Below 560px the text hides, leaving the mark and chevron. The panel lines up with the badge's right edge and flips above it when there's no room below. The student menu, and the element without an audience, show the faculty logo alone; the staff menu shows the logo in place of the graduation-cap icon, next to the text. If the logo can't load, the text badge with the icon shows instead. With `audience="staff"`, the badge is green and reads "Academic Affairs" (the title without its "MDCU" prefix; screen readers still hear the full title).

The menu only appears when the element has an `audience` (`staff` or `student`). Without one, it shows only the faculty logo, which suits pages where the user's role isn't known yet, such as a sign-in page:

```html
<mdcu-launcher audience="staff"></mdcu-launcher>    <!-- staff menu -->
<mdcu-launcher audience="student"></mdcu-launcher>  <!-- student menu -->
<mdcu-launcher></mdcu-launcher>                     <!-- logo only, no menu -->
```

## Install

```bash
pnpm add @keenthekeen/mdcu-launcher
```

Importing the package registers `<mdcu-launcher>`. During SSR the import does nothing, so it's safe to import from server-rendered code, but the element only renders in the browser.

### Vue 3 / Inertia (Precede, Coop)

```js
// resources/js/app.js
import '@keenthekeen/mdcu-launcher'
```

Tell Vue that the tag is a custom element, in `vite.config.js`:

```js
vue({
  template: { compilerOptions: { isCustomElement: tag => tag === 'mdcu-launcher' } },
}),
```

```vue
<mdcu-launcher audience="staff" current="precede" />
```

### Blade (Rollcall)

```js
// resources/js/app.js (already loaded with @vite)
import '@keenthekeen/mdcu-launcher'
```

```blade
<mdcu-launcher audience="staff" current="rollcall"></mdcu-launcher>
```

Without a bundler, load the hosted build instead:

```html
<script type="module" src="https://launcher.aa.md.chula.ac.th/mdcu-launcher.js"></script>
```

### Next.js / React 19 (tTBL)

React 19 supports custom elements directly. Import the package from a client component:

```tsx
'use client'
import '@keenthekeen/mdcu-launcher'

export function Launcher() {
  return <mdcu-launcher audience="staff" current="ttbl" />
}
```

For TypeScript, declare the tag once, e.g. in `types/mdcu-launcher.d.ts`:

```ts
import type { DetailedHTMLProps, HTMLAttributes } from 'react'

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'mdcu-launcher': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        audience?: 'staff' | 'student'
        current?: string
        src?: string
        align?: 'start' | 'end'
        theme?: 'auto' | 'light' | 'dark'
        target?: string
        logo?: string
      }
    }
  }
}
```

### Nuxt (EISS)

```ts
// app/plugins/mdcu-launcher.client.ts
import '@keenthekeen/mdcu-launcher'
export default defineNuxtPlugin(() => {})
```

```ts
// nuxt.config.ts
vue: { compilerOptions: { isCustomElement: tag => tag === 'mdcu-launcher' } },
```

```vue
<ClientOnly><mdcu-launcher audience="staff" current="eiss" /></ClientOnly>
```

### Content Security Policy

Sites with a CSP (EISS uses `nuxt-security`) must allow the request: add the launcher origin to `connect-src`, e.g. `https://launcher.aa.md.chula.ac.th`. If it's blocked, the element just uses the bundled list. Add it to `img-src` too for the faculty logo; without it, the badge shows the graduation-cap icon instead. If you load `mdcu-launcher.js` from the launcher site, add the origin to `script-src` too.

## Attributes

| Attribute | Default | |
|---|---|---|
| `audience` | none | Which menu to show: `staff` (`services.json`) or `student` (`services-student.json`). Set it from the signed-in user's role. **Without it (or with any other value), only the faculty logo shows: no menu, no request.** Changing it at runtime switches the menu. |
| `current` | auto | Id of the service this page belongs to (`precede`, `feedback`, `coop`, `rollcall`, `eiss`, `ttbl`, `kb`). If omitted, the element matches `location.host` against service URLs. |
| `src` | `https://launcher.aa.md.chula.ac.th/services.json`, or `services-student.json` for students | Where to fetch the list. An empty value (`src=""`) makes no request and uses the bundled list. |
| `align` | `end` | Which edge of the badge the panel lines up with: `end` (right) or `start` (left). |
| `theme` | `auto` | `auto` follows `prefers-color-scheme`; `light` or `dark` forces one, e.g. to follow a site's own theme toggle. |
| `target` | `_blank` | Link target for services. Defaults to a new tab; use `_self` to open in the same tab. |
| `logo` | `https://launcher.aa.md.chula.ac.th/mdcu.webp` | The faculty logo. The student menu and the element without an audience show it alone, in place of the text badge; the staff menu shows it in place of the graduation-cap icon. If it fails to load, the text badge with the icon shows instead (and the element doesn't retry that URL on the page). An empty value (`logo=""`) always uses the text badge with the icon. |

## Styling

The element uses the page's font. You can change these from host CSS:

```css
mdcu-launcher {
  --mdcu-launcher-brand: #c4287a;        /* mark and current-site dot */
  --mdcu-launcher-font: inherit;
  --mdcu-launcher-z-index: 2147483000;   /* only used where the Popover API is unavailable */
  --mdcu-launcher-logo-size: 36px;       /* the student menu's logo badge */
}
mdcu-launcher::part(trigger) { /* the badge */ }
mdcu-launcher::part(panel)   { /* the menu */ }
mdcu-launcher::part(tile)    { /* each service */ }
```

The panel opens in the browser's top layer (the Popover API), so header `overflow: hidden` and `z-index` stacking don't clip it.

## JavaScript API

```ts
const el = document.querySelector('mdcu-launcher')!
el.show()                  // focuses the current service; el.show({ focus: false }) leaves focus alone
el.hide(); el.toggle()
el.isOpen                  // boolean
el.manifest                // the list in use
el.source                  // 'remote' | 'bundled'
el.loadError               // why the hosted list wasn't used, if a fetch failed
el.currentService
el.audience                // 'staff' | 'student' | null (logo only, no menu)

el.addEventListener('mdcu-launcher-load', e => e.detail)    // { manifest, source, error? }
el.addEventListener('mdcu-launcher-toggle', e => e.detail)  // { open }
el.addEventListener('mdcu-launcher-select', e => {          // cancelable, e.g. for SPA routing
  e.preventDefault()
  router.visit(e.detail.service.url)
})
```

There are also helpers for building other UIs from the same data: `loadManifest(src?, { timeout, fetch, audience })` (never rejects), `parseManifest(json)`, `BUNDLED_MANIFEST`, `BUNDLED_STUDENT_MANIFEST`, `bundledManifest(audience)`, `defaultServicesUrl(audience)`, `SERVICE_ICONS` and `defineMdcuLauncher(tag?)`.

## services.json

There are two lists with the same format:

| File | Audience | Published at |
|---|---|---|
| [`src/services.json`](src/services.json) | Staff (default) | `/services.json` |
| [`src/services-student.json`](src/services-student.json) | Students (`audience="student"`) | `/services-student.json` |

Each file is the only copy of its list. Both are bundled into the package as fallbacks. A service that both audiences use should keep the same `id` in both files, so one `current` value works for either menu.

```jsonc
{
  "version": 1,                       // schema version; files newer than the package understands are ignored
  "title": "MDCU Academic Affairs",
  "subtitle": "ฝ่ายวิชาการ …",
  "badge": "Staff",                   // optional label next to the title, e.g. "Staff" or "Student"
  "groups": [{ "id": "precede", "label": "Precede", "color": "amber" }],
  "services": [{
    "id": "precede",                  // used by the `current` attribute
    "group": "precede",               // optional
    "name": "Assessment",
    "url": "https://precede.aa.md.chula.ac.th",
    "description": "…",
    "icon": "clipboard",              // clipboard, chart, check, scale, bell, users, qr, team, book, calendar, globe, video, receipt, app
    "color": "indigo"                 // indigo, teal, amber, pink, green, slate, or any CSS color
  }]
}
```

Invalid entries are dropped one at a time. If no valid service is left, the element uses the bundled list. A new icon needs a package release; until then, older versions show a generic icon for it.

**To change a list:** edit `src/services.json` or `src/services-student.json` and deploy the site. Every app picks up the change within about an hour (`max-age=3600`). Release a new package version now and then so the bundled fallback stays close to the hosted list.

## Development

```bash
pnpm install
pnpm dev          # test page (development only) at http://localhost:5173 (mock host app, every site, fallback cases)
pnpm test         # vitest + jsdom
pnpm typecheck
pnpm build        # build:lib (dist/, the npm package) then build:site (dist-site/, the static site)
pnpm preview      # serve dist-site/ (static files only, no test page)
```

The test page is for local development and is not part of the production build or Docker image. It loads a mock host app in an iframe, so phone width and fixed positioning behave as on a real site. It can switch between sites, themes and data sources ("Broken URL" checks the fallback), and it prints the embed snippet for the current settings.

## Deploy the launcher site (Portainer + Traefik)

The Docker image builds everything and serves `dist-site/` with [Chainguard's nginx image](https://images.chainguard.dev/directory/image/nginx/overview) (`cgr.dev/chainguard/nginx`, configured by [nginx.conf](nginx.conf)). That image runs as a non-root user and listens on **port 8080**. It has no shell, so it has no Docker `HEALTHCHECK`.

| Path | Headers |
|---|---|
| `/services.json`, `/services-student.json` | CORS (allowlist), `Cache-Control: public, max-age=3600, stale-while-revalidate=86400, stale-if-error=604800`, ETag |
| `/mdcu.webp` | CORS (allowlist), `Cross-Origin-Resource-Policy: cross-origin`, 1 day cache |
| `/mdcu-launcher.js` | CORS (allowlist), 1 hour cache |

CORS is limited to these origins (each `*` is one subdomain level, so `https://*.md.chula.ac.th` doesn't cover `precede.aa.md.chula.ac.th`, which has its own entry):

- `https://*.aa.md.chula.ac.th`, `https://*.md.chula.ac.th`
- `https://docchula.com`, `https://*.docchula.com`, `https://*.flick.docchula.com`
- `http://*.localhost:8000`, `http://*.local:8000`, `http://*.localhost:5173`, `http://localhost:4200`

An allowed origin gets its own origin back in `Access-Control-Allow-Origin` (with `Vary: Origin`). Any other origin gets no CORS header: the browser blocks `services.json` there, so the element uses its bundled list, and `mdcu-launcher.js` won't load as a module script. To add an origin, edit the `map` in [nginx.conf](nginx.conf) and `CORS_ORIGINS` in [vite.config.ts](vite.config.ts) (the dev server applies the same list, and Vite's own CORS also lets any localhost origin in there).

```bash
DOMAIN=launcher.aa.md.chula.ac.th docker compose up -d --build
```

The compose file expects the external `web` network and the `addSecurityHeaders@file` middleware, as in the other apps. If that middleware sends `X-Frame-Options: DENY` or `frame-ancestors 'none'`, `services.json` is unaffected.

If the site is deployed somewhere other than `launcher.aa.md.chula.ac.th`, change `DEFAULT_SERVICES_URL`, `DEFAULT_STUDENT_SERVICES_URL` and `DEFAULT_LOGO_URL` in [src/loader.ts](src/loader.ts), or set `src` and `logo` on each element.

## Publish to npm

Same flow as `@keenthekeen/exam-import`: bump `version`, push a matching `v*` tag, and [publish.yml](.github/workflows/publish.yml) publishes with npm trusted publishing. `prepublishOnly` runs typecheck, tests and the library build.
