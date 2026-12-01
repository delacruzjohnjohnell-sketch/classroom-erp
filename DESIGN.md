# DESIGN.md — Classroom ERP ("Warm & friendly for students")

The look of the whole app: Standard, Manufacturing, AIS, BFAR and BIR share one frame and one token set.
Students are 2nd–3rd year accounting majors working long sessions on phones and laptops, so the interface is
calm, warm and readable first, "ERP console" second.

## Principles
1. **Warm, not sterile.** Cream paper, cocoa sidebar, one teal accent. No pure white page, no pure black text.
2. **One accent.** Teal = "do this / you are here". Green, amber and red keep their meaning (ok / waiting / wrong) and are never used as decoration.
3. **Soft shapes.** 12–14px radii, hairline warm borders, shadows that are tinted brown, never grey-blue.
4. **Readable by default.** Body text ≥ 14px, tables ≥ 13px, every text/background pair ≥ 4.5:1, focus ring always visible, inputs 16px on phones.
5. **One voice.** A single rounded-friendly sans stack; no monospace for headings or table heads.

## Color tokens (live in `.mfg-light` in `src/app/globals.css`)
| Token | Hex | Use |
|---|---|---|
| `--m-bg` | `#FBF7F1` | page background (cream) |
| `--m-panel` | `#FFFFFF` | cards, tables, dialogs |
| `--m-line` | `#EADFD0` | card and table borders |
| `--m-line-soft` | `#F3ECE1` | row dividers, hover fills |
| `--m-ink` | `#2B2118` | primary text (cocoa) |
| `--m-soft` | `#5A4C3F` | secondary text |
| `--m-muted` | `#75685A` | captions, table heads (≈5:1 on cream) |
| `--m-blue` (accent) | `#0E7C86` | primary buttons, links, active nav (≈5:1 with white text) |
| `--m-blue-d` | `#0A6169` | accent hover/pressed |
| `--m-blue-soft` | `rgba(14,124,134,.10)` | accent tints, selected rows |
| `--m-green` | `#14A56B` | success / posted |
| `--m-amber` | `#B86E00` | waiting / needs attention |
| `--m-red` | `#D23B45` | error / reversed / overdue |
| `--m-purple` | `#E58A3A` | second accent (avatar gradient end) |
| sidebar | `#2B2220` | cocoa sidebar; text `#D9CBBE`, muted `#B5A494` |

(`--m-blue` keeps its old name so no component has to change; it now means "the accent".)

## Type
`ui-rounded, "SF Pro Rounded", Nunito, Inter, system-ui, sans-serif`. Page title 22–24/700, card title 15/700, body 14/400,
table 13, table head 12/600 (sentence case), captions 12.

## Components
- **Card:** white, 1px `--m-line`, radius 14, shadow `0 1px 3px rgba(60,40,20,.07)`.
- **Primary button:** accent fill, white text, hover `--m-blue-d`. **Secondary:** white, warm border. **Tint:** accent-soft fill, accent text.
- **Inputs:** white, 1px `#DDD0BE`; focus = accent border + 3px accent glow.
- **Tables:** head on `#FAF5EC`, rows divided by `--m-line-soft`, hover = accent-soft.
- **Banners:** note = `#EAF5F5`, warning = `#FFF6E5` with `#F3D18B` border.
- **Dialogs:** radius 16, brown-tinted scrim `rgba(43,34,24,.45)`.
- **Nav (sidebar):** cocoa; active item = accent fill with white text.

## Motion
Operate-mode motion: feedback and continuity only, transform + opacity, 100–220ms, ease-out `cubic-bezier(.16,1,.3,1)`. Focal moment = the toast arriving after a post or save (240ms drop-and-fade). Dialogs fade their scrim and rise 10px; buttons press to 0.97. No page-load choreography. `prefers-reduced-motion` drops all movement and keeps 120ms fades.

## Responsiveness
Sidebar becomes a drawer below 1024px; tables scroll inside their card below 1024px; touch targets ≥ 36–40px on phones.
