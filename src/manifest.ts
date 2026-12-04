import bundled from './services.json'

/** The highest `version` of services.json this build understands. Newer files fall back to the bundled list. */
export const MANIFEST_VERSION = 1

export interface LauncherGroup {
  id: string
  label: string
  /** Short text shown on the right of the group label, e.g. "One app, three sites". */
  note?: string
  /** A palette name (indigo, teal, amber, pink, green, slate) or any CSS color. */
  color?: string
}

export interface LauncherService {
  /** Stable id, used by the `current` attribute. */
  id: string
  name: string
  url: string
  description?: string
  /** Built-in icon name; unknown names render a generic icon. */
  icon?: string
  /** A palette name (indigo, teal, amber, pink, green, slate) or any CSS color. */
  color?: string
  /** Id of a group in `groups`; grouped services render together in a labelled box. */
  group?: string
}

export interface LauncherManifest {
  version: number
  title: string
  subtitle?: string
  groups: LauncherGroup[]
  services: LauncherService[]
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() !== '' ? v : undefined)

function httpUrl(v: unknown): string | undefined {
  const s = str(v)
  if (!s) return undefined
  try {
    const u = new URL(s)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : undefined
  } catch {
    return undefined
  }
}

/**
 * Checks a services.json payload. Invalid entries are dropped one by one;
 * returns null when the file as a whole is unusable (wrong shape, newer
 * major version, or no valid services).
 */
export function parseManifest(input: unknown): LauncherManifest | null {
  if (!isObj(input)) return null
  const version = input.version
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1 || version > MANIFEST_VERSION) return null
  if (!Array.isArray(input.services)) return null

  const groups: LauncherGroup[] = []
  if (Array.isArray(input.groups)) {
    for (const g of input.groups) {
      if (!isObj(g)) continue
      const id = str(g.id), label = str(g.label)
      if (!id || !label || groups.some(x => x.id === id)) continue
      groups.push({ id, label, note: str(g.note), color: str(g.color) })
    }
  }

  const services: LauncherService[] = []
  for (const s of input.services) {
    if (!isObj(s)) continue
    const id = str(s.id), name = str(s.name), url = httpUrl(s.url)
    if (!id || !name || !url || services.some(x => x.id === id)) continue
    const group = str(s.group)
    services.push({
      id, name, url,
      description: str(s.description),
      icon: str(s.icon),
      color: str(s.color),
      group: group && groups.some(g => g.id === group) ? group : undefined,
    })
  }
  if (services.length === 0) return null

  return {
    version,
    title: str(input.title) ?? 'MDCU Academic Affairs',
    subtitle: str(input.subtitle),
    groups,
    services,
  }
}

const parsedBundled = parseManifest(bundled)
if (!parsedBundled) throw new Error('mdcu-launcher: bundled services.json is invalid')

/** The list shipped inside the package, used when the hosted services.json cannot be loaded. */
export const BUNDLED_MANIFEST: LauncherManifest = parsedBundled
