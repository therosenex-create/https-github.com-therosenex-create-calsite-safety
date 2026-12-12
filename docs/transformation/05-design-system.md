# 05 — Design system

The current UI is Tailwind 3.4 with a small set of classes in `src/app/globals.css` and tokens in `tailwind.config.ts`. There is no component library. Keep that. Do not add MUI, Chakra, or a second CSS system. The Phase 2 visual change is new tokens and a few components on the same classes.

Contrast below was computed in this pass (WCAG relative luminance). AA for normal text is 4.5:1. AA for large text and for UI boundaries is 3:1. Ratios are rounded to two decimals.

## Color

Current tokens already include deep navy `#0B1F3A`. The page background is sand `#F3F0E8`, not neutral gray. The accent labeled amber is `#8A5A00`, a brown-gold, not safety orange. There is no steel blue.

| Pair | Ratio | AA normal text |
| --- | --- | --- |
| `#0B1F3A` on `#FFFFFF` | 16.52 | pass |
| `#FFFFFF` on `#0B1F3A` | 16.52 | pass |
| `#FFFFFF` on navy-800 `#16345C` | 12.50 | pass |
| `#142033` ink on `#FFFFFF` | 16.35 | pass |
| `#142033` on sand `#F3F0E8` | 14.36 | pass |
| `#5C6B7A` muted on white | 5.47 | pass |
| `#5C6B7A` on sand | 4.80 | pass |
| `#FFFFFF` on amber `#8A5A00` | 5.93 | pass |
| `#8A5A00` on `#F8F1DE` | 5.26 | pass |
| `#0F6E56` pine on `#E7F5EF` | 5.53 | pass |

Proposed tokens. Navy stays. Sand becomes a neutral gray app background. Serif display type stays off the signed-in app and can return on the Phase 8 marketing site.

| Token | Hex | Use | Contrast |
| --- | --- | --- | --- |
| `navy` | `#0B1F3A` | Header, primary button, headings | 16.52 on white |
| `navy-800` | `#16345C` | Header hover, banner strip | 12.50 white on it |
| `steel` | `#3E5C78` | Secondary text, links on white, chart strokes | 6.98 on white |
| `steel-line` | `#8AA0B5` | Borders and dividers only. Not body text | below 4.5 on white, so it is not a text color |
| `paper` | `#FFFFFF` | Cards | — |
| `canvas` | `#F4F6F8` | App background | ink `#142033` on it is 15.10 |
| `ink` | `#142033` | Body | 16.35 on white |
| `muted` | `#5E6A75` | Hints | 5.53 on white |
| `orange` | `#C2410C` | One accent: overdue, imminent, primary alert. Not large fills | 5.18 on white, and white on it is 5.18 |
| `orange-deep` | `#9A3412` | Orange text when the background is tinted | 7.31 on white |
| `pine` | `#0F6E56` | Success, on-time | keep, 5.53 on the mint chip |
| `line` | `#D5DDE6` | Card border | decorative |

Do not use a brighter orange such as `#F97316` for text or for white button labels. It will miss 4.5:1.

Status chips: on-time uses pine on mint. Due and imminent use `orange-deep` on a pale orange tint (`#FEF3EC`), which needs a check when the chip is built. If the tint fails 4.5:1, use `orange-deep` on white.

## Type

Keep the system stack already in Tailwind: `Avenir Next`, `Segoe UI`, `Helvetica Neue`, sans-serif. Drop `font-serif` from app headings in Phase 2. Marketing can keep the serif later.

| Step | Size / line | Use |
| --- | --- | --- |
| display | 30px / 36px, semibold | Page title |
| title | 20px / 28px, semibold | Section |
| body | 16px / 24px | Forms and mobile body. Inputs are already 16px, which avoids iOS zoom |
| small | 14px / 20px | Table cells, secondary |
| meta | 12px / 16px | Labels over KPIs. Not for the only copy on a control |

Weight: 400 body, 600 labels and buttons. No light weights on muted gray.

## Spacing, radius, elevation

Spacing scale: 4, 8, 12, 16, 24, 32, 48. Cards keep 16px padding. Page gutter stays 16px, already aligned with the safe-area padding in `globals.css`.

Radius: controls 6px (current `rounded-md`). Cards 12px (current `rounded-xl`). Chips 999px.

Elevation: one shadow, the current `shadow-card` (`0 1px 2px rgba(11,31,58,.06), 0 8px 24px rgba(11,31,58,.04)`). Header is flat navy. Do not add a second shadow style.

Hit target: 44px minimum, already `min-h-11` on buttons and inputs.

## Components

Build these as small React components next to `src/components/`, styled with the current `@layer components` pattern. Do not introduce Radix or shadcn in Phase 2. The native `<dialog>` modal in `globals.css` is enough. Revisit a headless menu only if the role-based nav needs a real combobox.

| Component | Based on | Behavior |
| --- | --- | --- |
| App shell | `src/components/shell.tsx` | Left or top nav from the role matrix in `04-roles-permissions.md`. Contractor, agency, and field each get their own list. Field list is bottom-tab on narrow screens: Today, Tailgate, Inspect, Incident, Sync. Keep the skip link and the disclaimer strip |
| Data table | new, stacked cards under 640px | Sortable columns, empty row, row link. No horizontal scroll as the only mobile layout |
| Status badge | `StatusPill` | Tones: ok, due, neutral, plus closed. Text meets 4.5:1 |
| KPI card | the dashboard `<Link className="card">` blocks | One number, one label, one href. No score |
| Empty state | the current "none" line | Title, one sentence, one action |
| Forms | `TextField`, `SelectField`, `ActionForm` | Keep server actions and Zod. Show field errors from `AppError.field` |
| Mobile field layout | `kiosk-frame.tsx` plus safe-area classes | Single column, 16px inputs, sticky primary button, EN/ES on the screen not only in the header |

## What to keep

- Navy header, white cards, 44px controls, skip link, focus outline `#0B1F3A`.
- Disclaimer banner: "Guidance in this app is not legal advice and is not a determination by Cal/OSHA, CSLB, DIR, or any other agency." It is on the shell (`shell.tsx`) and on guidance pages.
- EN/ES toggle.
- Print stylesheet that hides nav.
- Status pill, form fields, modal dialog, signature pad.

## What to replace

- Sand background `#F3F0E8` on the signed-in app, with `canvas` `#F4F6F8`.
- Serif page titles inside `/app`.
- Amber `#8A5A00` as the alert color, with the orange tokens above. Amber can remain until the chip is restyled. It already passes contrast, so this is identity, not a fix for illegible text.
- The contractor "more" list, with the role nav. Do not restyle the legacy bid screens.
- Ad-hoc KPI markup on the dashboard, with the KPI card, once the queue content is agreed.

Public marketing pages stay as they are until Phase 8. Do not restyle `/` in the Phase 2 PR.
