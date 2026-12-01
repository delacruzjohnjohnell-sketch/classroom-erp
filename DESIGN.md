# DESIGN.md — Classroom ERP (SAP-style enterprise look)

Adapted from the SAP analysis in [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md/tree/main/design-md/sap):
an enterprise system that keeps almost everything on white and spends its structure on two greys and one blue.
That analysis describes SAP's marketing site; this file applies its palette, restraint and chrome to an application UI.
SAP's proprietary "72" typeface is not bundled, so the font stack falls back to Segoe UI / system sans.

The look covers the whole app: Standard, Manufacturing, AIS, BFAR and BIR share one frame and one token set. Students use it
for long sessions on phones and laptops, and the look is meant to feel like the real ERP they will meet at work.

## Principles
1. **Quiet chrome.** Light-grey page, white cards, navy sidebar. Colour is structure, not decoration.
2. **One blue.** SAP blue = "do this / you are here". Green, amber and red keep their meaning (ok / waiting / wrong) and are never decoration.
3. **Square-ish.** 4px controls, 8px cards and dialogs. Flat, thin borders, very light shadows.
4. **Readable by default.** Body ≥ 14px, tables ≥ 13px, text pairs ≥ 4.5:1, control borders ≥ 3:1, visible focus ring, inputs 16px on phones.
5. **One voice.** One sans-serif; no monospace for headings or table heads.

## Colour tokens (live in `.mfg-light` in `src/app/globals.css`)
| Token | Hex | Use |
|---|---|---|
| `--m-bg` | `#F5F6F7` | page background (SAP "chrome" grey) |
| `--m-panel` | `#FFFFFF` | cards, tables, dialogs (SAP canvas) |
| `--m-line` | `#D9DEE3` | card and table borders |
| `--m-line-soft` | `#EEF1F4` | row dividers, hover fills |
| `--m-ink` | `#223548` | primary text (SAP ink-body) |
| `--m-soft` | `#354A5F` | secondary text (SAP ink-list) |
| `--m-muted` | `#475E75` | captions, table heads (SAP ink-meta) |
| `--m-blue` (accent) | `#0057D2` | primary buttons, links, active nav (SAP primary) |
| `--m-blue-d` | `#0040B0` | accent hover/pressed (SAP primary-deep) |
| `--m-blue-soft` | `rgba(0,87,210,.10)` | accent tints, selected rows |
| `--m-green` | `#107E3E` | success / posted |
| `--m-amber` | `#A35F00` | waiting / needs attention |
| `--m-red` | `#D23B45` | error / reversed / overdue |
| `--m-purple` | `#6B4FD8` | chart series and the AIS edition violet |
| sidebar | `#022879` | navy sidebar (SAP navy); text `#C9D6EE`, muted `#A9BCE0` |
| control border | `#89919A` | inputs and secondary buttons (≥ 3:1 on white) |

(`--m-blue` keeps its old name so no component has to change; it means "the accent".)

## Type
`"72", "Segoe UI", Inter, system sans`. Page title 22–24/700, card title 15/700, body 14/400, table 13, table head 12/600 (sentence case), captions 12.

## Components
- **Card:** white, 1px `--m-line`, radius 8, shadow `0 1px 3px rgba(34,53,72,.06)`.
- **Primary button:** accent fill, white text, radius 4, hover `--m-blue-d`. **Secondary:** white, `#89919A` border. **Tint:** accent-soft fill, accent text.
- **Inputs:** white, 1px `#89919A`, radius 4; focus = accent border + 3px accent glow.
- **Tables:** head on `#F5F6F7`, rows divided by `--m-line-soft`, hover = accent-soft.
- **Banners:** note = `#EBF8FF` (SAP band-blue), warning = `#FFF6E5` with `#F3D18B` border.
- **Dialogs:** radius 8, scrim `rgba(34,53,72,.45)`.
- **Nav (sidebar):** navy; active item = accent fill with white text.

## Motion
Operate-mode motion: feedback and continuity only, transform + opacity, 100–220ms, ease-out `cubic-bezier(.16,1,.3,1)`. Focal moment = the toast arriving after a post or save (240ms drop-and-fade). Dialogs fade their scrim and rise 10px; buttons press to 0.97. No page-load choreography. `prefers-reduced-motion` drops all movement and keeps 120ms fades.

## Responsiveness
Sidebar becomes a drawer below 1024px; tables scroll inside their card below 1024px; touch targets ≥ 36–40px on phones.
