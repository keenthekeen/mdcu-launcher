import { defineMdcuLauncher, type LauncherSelectDetail, type LauncherToggleDetail, type MdcuLauncherElement } from './element'
import type { ManifestResult } from './loader'

export { MdcuLauncherElement, defineMdcuLauncher } from './element'
export type { LauncherToggleDetail, LauncherSelectDetail } from './element'
export { loadManifest, clearManifestCache, defaultServicesUrl, DEFAULT_SERVICES_URL, DEFAULT_STUDENT_SERVICES_URL, DEFAULT_LOGO_URL } from './loader'
export type { ManifestResult, ManifestSource, LoadOptions } from './loader'
export { parseManifest, bundledManifest, BUNDLED_MANIFEST, BUNDLED_STUDENT_MANIFEST, MANIFEST_VERSION } from './manifest'
export type { LauncherManifest, LauncherService, LauncherGroup, LauncherAudience } from './manifest'
export { SERVICE_ICONS } from './icons'

// Importing the package registers <mdcu-launcher> (browser only; a no-op during SSR).
defineMdcuLauncher()

declare global {
  interface HTMLElementTagNameMap {
    'mdcu-launcher': MdcuLauncherElement
  }
  interface HTMLElementEventMap {
    'mdcu-launcher-load': CustomEvent<ManifestResult>
    'mdcu-launcher-toggle': CustomEvent<LauncherToggleDetail>
    'mdcu-launcher-select': CustomEvent<LauncherSelectDetail>
  }
}
