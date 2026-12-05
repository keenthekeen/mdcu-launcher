import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearManifestCache, loadManifest } from '../src/loader'
import { BUNDLED_MANIFEST, BUNDLED_STUDENT_MANIFEST, parseManifest } from '../src/manifest'
import bundled from '../src/services.json'
import bundledStudent from '../src/services-student.json'

const remote = {
  version: 1,
  title: 'Remote title',
  groups: [],
  services: [{ id: 'x', name: 'X', url: 'https://x.example' }],
}

const json = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))

afterEach(() => clearManifestCache())

describe('parseManifest', () => {
  it('accepts the bundled services.json', () => {
    expect(parseManifest(bundled)).toEqual(BUNDLED_MANIFEST)
    expect(BUNDLED_MANIFEST.services.length).toBeGreaterThan(0)
    expect(BUNDLED_MANIFEST.badge).toBe('Staff')
  })

  it('accepts the bundled services-student.json', () => {
    expect(parseManifest(bundledStudent)).toEqual(BUNDLED_STUDENT_MANIFEST)
    expect(BUNDLED_STUDENT_MANIFEST.services.length).toBeGreaterThan(0)
    expect(BUNDLED_STUDENT_MANIFEST.badge).toBe('Student')
  })

  it('drops invalid entries but keeps valid ones', () => {
    const m = parseManifest({
      version: 1,
      groups: [{ id: 'g', label: 'G' }, { id: 'g', label: 'dupe' }, { label: 'no id' }],
      services: [
        { id: 'a', name: 'A', url: 'https://a.example', group: 'g' },
        { id: 'b', name: 'B', url: 'javascript:alert(1)' },
        { id: 'a', name: 'dupe', url: 'https://dupe.example' },
        { id: 'c', name: 'C', url: 'https://c.example', group: 'missing' },
        'junk',
      ],
    })
    expect(m?.groups.map(g => g.id)).toEqual(['g'])
    expect(m?.services.map(s => s.id)).toEqual(['a', 'c'])
    expect(m?.services[1]?.group).toBeUndefined()
  })

  it('rejects unusable files', () => {
    expect(parseManifest(null)).toBeNull()
    expect(parseManifest({ version: 1, services: [] })).toBeNull()
    expect(parseManifest({ version: 2, services: remote.services })).toBeNull()
    expect(parseManifest({ services: remote.services })).toBeNull()
  })
})

describe('loadManifest', () => {
  it('uses the hosted list and leaves caching to the browser', async () => {
    const fetch = json(remote)
    const r = await loadManifest('https://h/services.json', { fetch })
    expect(r.source).toBe('remote')
    expect(r.manifest.title).toBe('Remote title')
    expect(fetch).toHaveBeenCalledWith('https://h/services.json', expect.objectContaining({ cache: 'default', credentials: 'omit' }))
  })

  it('requests each URL once per page', async () => {
    const fetch = json(remote)
    await Promise.all([loadManifest('https://h/s.json', { fetch }), loadManifest('https://h/s.json', { fetch })])
    await loadManifest('https://h/s.json', { fetch })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['an HTTP error', json({}, 404), 'HTTP 404'],
    ['an invalid file', json({ version: 1, services: [] }), 'invalid'],
    ['a network error', vi.fn(async () => { throw new TypeError('Failed to fetch') }), 'Failed to fetch'],
    ['bad JSON', vi.fn(async () => new Response('<html>', { status: 200 })), ''],
  ])('falls back to the bundled list on %s', async (_name, fetch, message) => {
    const r = await loadManifest('https://h/services.json', { fetch: fetch as typeof globalThis.fetch })
    expect(r.source).toBe('bundled')
    expect(r.manifest).toBe(BUNDLED_MANIFEST)
    expect(r.error).toContain(message)
  })

  it('falls back when the request times out', async () => {
    const fetch = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
    }))
    const r = await loadManifest('https://slow/services.json', { fetch: fetch as typeof globalThis.fetch, timeout: 20 })
    expect(r.source).toBe('bundled')
    expect(r.error).toMatch(/timed out/)
  })

  it('uses the student list and fallback for the student audience', async () => {
    const fetch = json({}, 500)
    const r = await loadManifest(undefined, { fetch, audience: 'student' })
    expect(fetch).toHaveBeenCalledWith('https://launcher.aa.md.chula.ac.th/services-student.json', expect.anything())
    expect(r.manifest).toBe(BUNDLED_STUDENT_MANIFEST)
  })

  it('keeps a separate result per audience for the same URL', async () => {
    const fetch = json({}, 500)
    const staff = await loadManifest('https://h/s.json', { fetch })
    const student = await loadManifest('https://h/s.json', { fetch, audience: 'student' })
    expect(staff.manifest).toBe(BUNDLED_MANIFEST)
    expect(student.manifest).toBe(BUNDLED_STUDENT_MANIFEST)
  })

  it('makes no request for an empty src', async () => {
    const fetch = json(remote)
    const r = await loadManifest('', { fetch })
    expect(r).toEqual({ manifest: BUNDLED_MANIFEST, source: 'bundled' })
    expect(fetch).not.toHaveBeenCalled()
  })
})
