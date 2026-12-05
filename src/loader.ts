import { bundledManifest, parseManifest, type LauncherAudience, type LauncherManifest } from './manifest'

/** Where the hosted staff list lives. Override per element with the `src` attribute. */
export const DEFAULT_SERVICES_URL = 'https://launcher.aa.md.chula.ac.th/services.json'

/** Where the hosted student list lives. */
export const DEFAULT_STUDENT_SERVICES_URL = 'https://launcher.aa.md.chula.ac.th/services-student.json'

/** The faculty logo shown as the student menu's badge. Override per element with the `logo` attribute. */
export const DEFAULT_LOGO_URL = 'https://launcher.aa.md.chula.ac.th/mdcu.webp'

/** The hosted list URL for an audience. */
export function defaultServicesUrl(audience: LauncherAudience = 'staff'): string {
  return audience === 'student' ? DEFAULT_STUDENT_SERVICES_URL : DEFAULT_SERVICES_URL
}

export type ManifestSource = 'remote' | 'bundled'

export interface ManifestResult {
  manifest: LauncherManifest
  source: ManifestSource
  /** Why the hosted list was not used (only when `source` is 'bundled' and a fetch was attempted). */
  error?: string
}

export interface LoadOptions {
  /** Give up and use the bundled list after this many milliseconds. Default 5000. */
  timeout?: number
  fetch?: typeof globalThis.fetch
  /** Which list to use: picks the default URL and the bundled fallback. Default 'staff'. */
  audience?: LauncherAudience
}

// One request per URL (and audience, which sets the fallback) per page. Several
// launchers on a page, or SPA navigations that remount the element, share the same promise.
const inflight = new Map<string, Promise<ManifestResult>>()

/**
 * Loads services.json. Freshness is left to the HTTP cache: the request uses
 * the browser's default cache mode, so the server's Cache-Control and ETag
 * decide whether the network is touched at all. Any failure (network, CORS,
 * HTTP status, timeout, bad JSON, invalid shape) resolves to the bundled list;
 * this never rejects. When `src` is omitted, the audience's hosted list is used.
 */
export function loadManifest(src?: string, options: LoadOptions = {}): Promise<ManifestResult> {
  const audience = options.audience ?? 'staff'
  if (src === undefined) src = defaultServicesUrl(audience)
  if (!src) return Promise.resolve({ manifest: bundledManifest(audience), source: 'bundled' })
  const key = `${audience} ${src}`
  let p = inflight.get(key)
  if (!p) {
    p = fetchManifest(src, options, audience)
    inflight.set(key, p)
  }
  return p
}

/** Forgets loaded results, so the next `loadManifest` call fetches again (still through the HTTP cache). */
export function clearManifestCache(): void {
  inflight.clear()
}

async function fetchManifest(src: string, { timeout = 5000, fetch = globalThis.fetch }: LoadOptions, audience: LauncherAudience): Promise<ManifestResult> {
  const fallback = (error: string): ManifestResult => ({ manifest: bundledManifest(audience), source: 'bundled', error })
  if (typeof fetch !== 'function') return fallback('fetch is not available')

  const ctrl = typeof AbortController === 'function' ? new AbortController() : undefined
  const timer = setTimeout(() => ctrl?.abort(), timeout)
  try {
    const res = await fetch(src, {
      mode: 'cors',
      credentials: 'omit',
      cache: 'default',
      headers: { Accept: 'application/json' },
      signal: ctrl?.signal,
    })
    if (!res.ok) return fallback(`HTTP ${res.status}`)
    const manifest = parseManifest(await res.json())
    if (!manifest) return fallback('services.json is invalid or a newer version')
    return { manifest, source: 'remote' }
  } catch (e) {
    if (ctrl?.signal.aborted) return fallback(`timed out after ${timeout} ms`)
    return fallback(e instanceof Error ? e.message : String(e))
  } finally {
    clearTimeout(timer)
  }
}
