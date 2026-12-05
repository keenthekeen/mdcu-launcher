/*
 * Public theming hooks (set them on the element or any ancestor):
 *   --mdcu-launcher-brand    brand color for the mark and the current-site dot
 *   --mdcu-launcher-font     font family (default: inherit from the page)
 *   --mdcu-launcher-z-index  stacking order of the panel when the Popover API is unavailable
 *   --mdcu-launcher-logo-size  size of the student menu's logo badge (default 36px)
 */
const LIGHT = `
  --_surface: #ffffff; --_fg: #1b1e28; --_muted: #5d6475; --_line: #dfe2ea;
  --_brand: var(--mdcu-launcher-brand, #c4287a); --_focus: #4f46e5;
  --_shadow: 0 18px 40px -12px rgba(20, 24, 40, .28), 0 2px 6px rgba(20, 24, 40, .08);
  --_indigo: #4f46e5; --_teal: #0e8a7e; --_amber: #c27c0e; --_pink: #c4287a; --_green: #2f8a3e; --_slate: #5d6475;
  color-scheme: light;`

const DARK = `
  --_surface: #1b1e27; --_fg: #e8eaf0; --_muted: #9aa1b2; --_line: #2d313d;
  --_brand: var(--mdcu-launcher-brand, #f06aae); --_focus: #8b8cf6;
  --_shadow: 0 18px 40px -12px rgba(0, 0, 0, .7), 0 2px 6px rgba(0, 0, 0, .4);
  --_indigo: #8b8cf6; --_teal: #3cc2b2; --_amber: #e0a540; --_pink: #f06aae; --_green: #5fc46f; --_slate: #a3aabb;
  color-scheme: dark;`

export const STYLES: string = `
:host { ${LIGHT} display: inline-block; vertical-align: middle; font-family: var(--mdcu-launcher-font, inherit); }
@media (prefers-color-scheme: dark) { :host(:not([theme="light"])) { ${DARK} } }
:host([theme="dark"]) { ${DARK} }
:host([hidden]) { display: none; }

*, *::before, *::after { box-sizing: border-box; }
button, a { font: inherit; color: inherit; }
:focus-visible { outline: 2px solid var(--_focus); outline-offset: 2px; }
[hidden] { display: none !important; }

.mark { width: 22px; height: 22px; border-radius: 50%; background: var(--_brand); color: #fff; display: grid; place-items: center; flex: none; }
.mark svg { width: 12px; height: 12px; }
.mark-logo { display: block; background: none; object-fit: contain; }

/* ---------- trigger: brand badge; the text hides on phones ---------- */
.trigger { cursor: pointer; margin: 0; }
.badge {
  --_badge: var(--_brand);
  display: inline-flex; align-items: center; gap: 8px; white-space: nowrap;
  border: 1px solid color-mix(in srgb, var(--_badge) 35%, var(--_line));
  background: color-mix(in srgb, var(--_badge) 7%, var(--_surface)); color: var(--_fg);
  border-radius: 999px; padding: 5px 10px 5px 6px; font-weight: 500; font-size: 13px; line-height: 1.4;
}
/* The staff menu's badge is green. */
.badge.staff { --_badge: var(--_green); }
.badge .mark:not(.mark-logo) { background: var(--_badge); }
.badge.static { cursor: default; }
.badge:not(.static):hover, .badge[aria-expanded="true"] { background: color-mix(in srgb, var(--_badge) 14%, var(--_surface)); }
.chev { width: 14px; height: 14px; color: var(--_muted); transition: transform .15s; }
.badge[aria-expanded="true"] .chev { transform: rotate(180deg); }
.badge .badge-short { display: none; }
@media (min-width: 561px) and (max-width: 900px) {
  .badge .badge-full { display: none; }
  .badge .badge-short { display: inline; }
}
@media (max-width: 560px) { .badge .badge-text { display: none; } }

/* ---------- trigger: faculty logo (student menu) ---------- */
.logo { display: inline-grid; place-items: center; padding: 0; border: 0; border-radius: 50%; background: none; line-height: 0; }
.logo img {
  display: block; width: var(--mdcu-launcher-logo-size, 36px); height: var(--mdcu-launcher-logo-size, 36px);
  object-fit: contain; transition: transform .15s;
}
.logo.static { cursor: default; }
.logo:not(.static):hover img, .logo[aria-expanded="true"] img { transform: scale(1.06); }

/* ---------- panel ---------- */
.panel {
  position: fixed; inset: auto; margin: 0; z-index: var(--mdcu-launcher-z-index, 2147483000);
  width: 340px; max-width: calc(100vw - 16px); overflow: auto; overscroll-behavior: contain;
  background: var(--_surface); color: var(--_fg); border: 1px solid var(--_line); border-radius: 16px; box-shadow: var(--_shadow);
  padding: 14px; display: grid; gap: 12px; font-size: 14px; line-height: 1.5; text-align: left;
  animation: mdcu-pop .14s ease-out;
}
.panel:popover-open { display: grid; }
.panel[hidden] { display: none !important; }
@keyframes mdcu-pop { from { opacity: 0; transform: scale(.96); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .panel { animation: none; } .chev, .logo img { transition: none; } }

.head { display: flex; gap: 10px; align-items: center; padding: 2px 4px 10px; border-bottom: 1px solid var(--_line); }
.head .mark { width: 34px; height: 34px; }
.head .mark svg { width: 18px; height: 18px; }
.audience-badge {
  display: inline-block; vertical-align: 1px; margin-left: 6px; padding: 0 6px; border-radius: 999px;
  font-size: 10px; font-weight: 600; line-height: 16px; letter-spacing: .04em; text-transform: uppercase;
  color: var(--_brand); background: color-mix(in srgb, var(--_brand) 12%, transparent);
}
.title { font-weight: 600; font-size: 15px; line-height: 1.2; }
.subtitle { color: var(--_muted); font-size: 12px; }

.grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
.tile {
  position: relative; display: grid; justify-items: center; align-content: start; gap: 6px; text-align: center; text-decoration: none;
  padding: 12px 4px 10px; border-radius: 12px; color: var(--_fg);
  font-size: 12.5px; font-weight: 500; line-height: 1.25; overflow-wrap: anywhere;
}
.tile:hover, .tile:focus-visible { background: color-mix(in srgb, var(--_fg) 6%, transparent); }
.ico { width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; color: var(--tc); background: color-mix(in srgb, var(--tc) 15%, transparent); }
.ico svg { width: 22px; height: 22px; }
.tile[aria-current="page"]::after {
  content: ""; position: absolute; top: 9px; right: calc(50% - 30px); width: 9px; height: 9px; border-radius: 50%;
  background: var(--_brand); border: 2px solid var(--_surface);
}
.group {
  display: grid; gap: 2px; padding: 7px 0 2px; border-radius: 14px;
  background: color-mix(in srgb, var(--gc) 6%, transparent);
  border: 1px solid color-mix(in srgb, var(--gc) 22%, var(--_line));
}
.group-label { display: flex; justify-content: space-between; gap: 8px; padding: 0 10px; font-size: 11px; }
.group-label b { color: var(--gc); text-transform: uppercase; letter-spacing: .07em; font-weight: 600; }
.group-label span { color: var(--_muted); }
.group .tile[aria-current="page"]::after { border-color: color-mix(in srgb, var(--gc) 6%, var(--_surface)); }
.desc { min-height: 2.6em; padding: 10px 4px 0; border-top: 1px solid var(--_line); color: var(--_muted); font-size: 12px; }
.desc b { color: var(--_fg); font-weight: 500; }
`
