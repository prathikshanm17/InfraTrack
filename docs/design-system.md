# InfraTrack Design System — Civic Utility

InfraTrack is a municipal operations console crossed with a modern issue tracker. It prioritizes clarity, high information density, calm contrast, and accessible workflows over decorative UI.

---

## 1. Color Tokens (`/styles/tokens.css`)

| Token | Light Hex | Role |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F7F6F2` | Primary page canvas (warm off-white) |
| `--bg-surface` | `#FFFFFF` | Cards, tables, detail panes, popovers |
| `--bg-subtle` | `#EFECE4` | Table headers, secondary buttons, hover states |
| `--ink-primary` | `#1B1F24` | Primary body & heading text |
| `--ink-secondary` | `#4B535E` | Labels, metadata, table subtext |
| `--ink-muted` | `#68707A` | Captions, timestamps, empty hints |
| `--border-hairline` | `#E3E0D8` | 1px structural borders (replaces heavy shadows) |
| `--brand-teal` | `#0F5C5C` | Primary actions, active nav indicator, links |
| `--alert-orange` | `#D9480F` | Critical alerts, SLA breaches, destructive actions |

### Status & Priority Colors
All status and priority badges use muted background tints paired with high-contrast text and a 1px border. **Status is always communicated with text + color (and optional icon), never color alone.**

---

## 2. Typography

- **UI Font:** `Public Sans` (`--font-sans`), default body `14px` (`text-sm`), line-height `20px`.
- **Mono Font:** `IBM Plex Mono` (`--font-mono`) for complaint IDs (`INF-2026-0142`), asset codes, and `lat, lng` coordinates.
- **Scale:**
  - `12px` (`text-xs`): table headers, timestamps, badges, helper captions
  - `14px` (`text-sm`): default body, table cells, form inputs, nav items
  - `16px` (`text-base`): section headings, card titles
  - `20px` (`text-xl`): sub-page headers, stat values
  - `28px` (`text-[28px] leading-8`): primary page titles & KPI hero numbers

---

## 3. Spacing, Radius & Elevation

- **Spacing Grid:** 4px base (`4, 8, 12, 16, 24, 32px`).
- **Border Radius:** `6px` max (`--radius: 0.375rem`).
- **Borders & Shadows:** Use `1px solid hsl(var(--border))` for separation. Use `--shadow-popover` only on floating popovers, dialogs, and dropdowns.
- **Motion:** Functional only (`150ms–200ms` color/opacity transitions, skeleton loaders, action toasts).

---

## 4. Shared Components

- **Layout:** `AppShell`, `SideNav`, `PageHeader`
- **Data Display:** `DataTable` (sort, search filter, pagination, density toggle, row actions), `StatCard` (number, label, trend; no icon circles), `StatusTimeline`, `PhotoGallery` (with keyboard-accessible lightbox), `IssueMap` (Leaflet + OpenStreetMap clustering)
- **Indicators:** `StatusBadge`, `PriorityBadge`, `SlaIndicator`, `EmptyState`
- **Inputs & Overlays:** `ImageUploader` (max 4 photos, 5 MB, images only), `MapPicker` (Leaflet pin picker), `ConfirmDialog`, `NotificationPopover`

---

## 5. Do / Don't

- **Do** use tables for lists, split panes for complaint triage, and plain, specific Bengaluru copy.
- **Do** include loading, empty (with clear next action), error, and success states on every list and form.
- **Don't** use purple, gradients, glassmorphism, neon accents, glowing shadows, or emojis in the UI.
- **Don't** put Lucide icons inside circular colored badges on stat cards; use a single consistent stroke width (`1.75`).
