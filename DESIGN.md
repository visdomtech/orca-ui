---
# Generated in the orca-ui repository from src/theme by bun run design:generate. In an app, don't edit this file: the published theme sets the live values.
version: alpha
name: Orca
description: >-
  Design system for the Orca host and every Orca sub-app. Token names match the
  runtime CSS variables: colors.light.brand-soft is --orca-color-brand-soft,
  spacing.card-padding is --orca-card-padding. Values are the built-in default
  theme; the theme the backend publishes can change them at runtime.
colors:
  # Alias for tools that expect a "primary" role; in code use --orca-color-brand.
  primary: "{colors.light.brand}"
  light:
    brand: "#3554E3"
    brand-hover: "#324DCB"
    brand-active: "#2F47B7"
    brand-soft: "#E7EAFC"
    brand-contrast: "#FFFFFF"
    accent: "#8B6AD6"
    accent-soft: "#F1EDFA"
    canvas: "#F6F5F2"
    surface: "#FFFFFF"
    surface-raised: "#FAFAFA"
    text: "#1B1A17"
    text-muted: "#6B675F"
    border: "#E9E6E0"
    border-strong: "#C4C1BC"
    success: "#3E9A6E"
    success-soft: "#E8F3EE"
    success-strong: "#2E6047"
    success-contrast: "#14161A"
    warning: "#E0A93B"
    warning-soft: "#FBF5E7"
    warning-strong: "#87692B"
    warning-contrast: "#14161A"
    danger: "#D65C4F"
    danger-soft: "#FAEBEA"
    danger-strong: "#823E36"
    danger-contrast: "#14161A"
    danger-hover: "#DB7064"
    danger-active: "#DF7F75"
    info: "#3554E3"
    info-soft: "#E7EAFC"
    info-strong: "#293A87"
    info-contrast: "#FFFFFF"
  dark:
    brand: "#8696F2"
    brand-hover: "#96A4F0"
    brand-active: "#A4AEEF"
    brand-soft: "#292A33"
    brand-contrast: "#14161A"
    accent: "#A58BE6"
    accent-soft: "#2C2832"
    canvas: "#141412"
    surface: "#1C1B19"
    surface-raised: "#292725"
    text: "#EDEBE6"
    text-muted: "#A39F96"
    border: "#2E2C28"
    border-strong: "#504E4A"
    success: "#56B98A"
    success-soft: "#232E27"
    success-strong: "#9AD0B3"
    success-contrast: "#14161A"
    warning: "#D9A441"
    warning-soft: "#332B1E"
    warning-strong: "#E2C48B"
    warning-contrast: "#14161A"
    danger: "#E0705F"
    danger-soft: "#342521"
    danger-strong: "#E6A79C"
    danger-contrast: "#14161A"
    danger-hover: "#E28475"
    danger-active: "#E49386"
    info: "#8696F2"
    info-soft: "#292A33"
    info-strong: "#B4BCED"
    info-contrast: "#14161A"
typography:
  kpi-value:
    fontFamily: Figtree
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1
    letterSpacing: -0.02em
    fontFeature: '"tnum"'
  kpi-value-sm:
    fontFamily: Figtree
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1
    letterSpacing: -0.02em
    fontFeature: '"tnum"'
  headline-md:
    fontFamily: Figtree
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.4
  title-md:
    fontFamily: Figtree
    fontSize: 17px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: -0.01em
  title-sm:
    fontFamily: Figtree
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.5
  body-md:
    fontFamily: Figtree
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5715
  body-strong:
    fontFamily: Figtree
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.5715
  label-md:
    fontFamily: Figtree
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.5715
  label-sm:
    fontFamily: Figtree
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.385
  body-sm:
    fontFamily: Figtree
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.667
  label-caps:
    fontFamily: Figtree
    fontSize: 11px
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: 0.08em
  mono-sm:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.667
rounded:
  sm: 4px
  md: 6px
  lg: 10px
  full: 9999px
spacing:
  space-1: 4px
  space-2: 8px
  space-3: 12px
  space-4: 16px
  control-height: 32px
  control-height-sm: 26px
  control-height-lg: 40px
  row-height: 44px
  card-padding: 20px
  form-gap: 16px
  toolbar-gap: 8px
  container-padding: 24px
  overlay-padding: 20px
  compact:
    space-1: 2px
    space-2: 6px
    space-3: 8px
    space-4: 12px
    control-height: 28px
    control-height-sm: 24px
    control-height-lg: 36px
    row-height: 36px
    card-padding: 14px
    form-gap: 10px
    toolbar-gap: 6px
    container-padding: 16px
    overlay-padding: 14px
  modal-width:
    sm: 400px
    md: 560px
    lg: 760px
    xl: 1024px
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease
  lift:
    duration: 200ms
    delay: 0ms
    timingFunction: ease
  progress:
    duration: 250ms
    delay: 0ms
    timingFunction: ease
components:
  page:
    backgroundColor: "{colors.light.canvas}"
    textColor: "{colors.light.text}"
    typography: "{typography.body-md}"
    padding: "{spacing.container-padding}"
  page-dark:
    backgroundColor: "{colors.dark.canvas}"
    textColor: "{colors.dark.text}"
  subapp-header:
    backgroundColor: "{colors.light.brand}"
    textColor: "{colors.light.brand-contrast}"
    typography: "{typography.title-md}"
  subapp-header-dark:
    backgroundColor: "{colors.dark.brand}"
    textColor: "{colors.dark.brand-contrast}"
  page-title:
    textColor: "{colors.light.text}"
    typography: "{typography.headline-md}"
  card:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.text}"
    rounded: "{rounded.lg}"
    padding: "{spacing.card-padding}"
  card-dark:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.text}"
  card-secondary-text:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.text-muted}"
    typography: "{typography.body-sm}"
  card-secondary-text-dark:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.text-muted}"
  panel-raised:
    backgroundColor: "{colors.light.surface-raised}"
    textColor: "{colors.light.text}"
    rounded: "{rounded.md}"
  panel-raised-dark:
    backgroundColor: "{colors.dark.surface-raised}"
    textColor: "{colors.dark.text}"
  section-label:
    textColor: "{colors.light.text-muted}"
    typography: "{typography.label-caps}"
  kpi-tile:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.text}"
    typography: "{typography.kpi-value}"
    rounded: "{rounded.lg}"
  button-primary:
    backgroundColor: "{colors.light.brand}"
    textColor: "{colors.light.brand-contrast}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    height: "{spacing.control-height}"
  button-primary-hover:
    backgroundColor: "{colors.light.brand-hover}"
    textColor: "{colors.light.brand-contrast}"
  button-primary-active:
    backgroundColor: "{colors.light.brand-active}"
    textColor: "{colors.light.brand-contrast}"
  button-primary-dark:
    backgroundColor: "{colors.dark.brand}"
    textColor: "{colors.dark.brand-contrast}"
  button-primary-dark-hover:
    backgroundColor: "{colors.dark.brand-hover}"
    textColor: "{colors.dark.brand-contrast}"
  button-primary-dark-active:
    backgroundColor: "{colors.dark.brand-active}"
    textColor: "{colors.dark.brand-contrast}"
  button-soft:
    backgroundColor: "{colors.light.brand-soft}"
    textColor: "{colors.light.brand}"
    rounded: "{rounded.md}"
  button-soft-dark:
    backgroundColor: "{colors.dark.brand-soft}"
    textColor: "{colors.dark.brand}"
  button-secondary:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.text}"
    rounded: "{rounded.md}"
  button-danger:
    backgroundColor: "{colors.light.danger}"
    textColor: "{colors.light.danger-contrast}"
    rounded: "{rounded.md}"
  button-danger-hover:
    backgroundColor: "{colors.light.danger-hover}"
    textColor: "{colors.light.danger-contrast}"
  button-danger-active:
    backgroundColor: "{colors.light.danger-active}"
    textColor: "{colors.light.danger-contrast}"
  button-danger-dark:
    backgroundColor: "{colors.dark.danger}"
    textColor: "{colors.dark.danger-contrast}"
  button-danger-dark-hover:
    backgroundColor: "{colors.dark.danger-hover}"
    textColor: "{colors.dark.danger-contrast}"
  button-danger-dark-active:
    backgroundColor: "{colors.dark.danger-active}"
    textColor: "{colors.dark.danger-contrast}"
  button-sm:
    height: "{spacing.control-height-sm}"
    rounded: 5px
  input:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.text}"
    rounded: "{rounded.md}"
    height: "{spacing.control-height}"
  table-header:
    backgroundColor: "{colors.light.canvas}"
    textColor: "{colors.light.text}"
    typography: "{typography.body-strong}"
  table-header-dark:
    backgroundColor: "{colors.dark.canvas}"
    textColor: "{colors.dark.text}"
  table-row:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.text}"
  chip-success:
    backgroundColor: "{colors.light.success-soft}"
    textColor: "{colors.light.success-strong}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.md}"
  chip-success-dark:
    backgroundColor: "{colors.dark.success-soft}"
    textColor: "{colors.dark.success-strong}"
  chip-success-solid:
    backgroundColor: "{colors.light.success}"
    textColor: "{colors.light.success-contrast}"
  chip-success-solid-dark:
    backgroundColor: "{colors.dark.success}"
    textColor: "{colors.dark.success-contrast}"
  chip-warning:
    backgroundColor: "{colors.light.warning-soft}"
    textColor: "{colors.light.warning-strong}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.md}"
  chip-warning-dark:
    backgroundColor: "{colors.dark.warning-soft}"
    textColor: "{colors.dark.warning-strong}"
  chip-warning-solid:
    backgroundColor: "{colors.light.warning}"
    textColor: "{colors.light.warning-contrast}"
  chip-warning-solid-dark:
    backgroundColor: "{colors.dark.warning}"
    textColor: "{colors.dark.warning-contrast}"
  chip-danger:
    backgroundColor: "{colors.light.danger-soft}"
    textColor: "{colors.light.danger-strong}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.md}"
  chip-danger-dark:
    backgroundColor: "{colors.dark.danger-soft}"
    textColor: "{colors.dark.danger-strong}"
  chip-danger-solid:
    backgroundColor: "{colors.light.danger}"
    textColor: "{colors.light.danger-contrast}"
  chip-danger-solid-dark:
    backgroundColor: "{colors.dark.danger}"
    textColor: "{colors.dark.danger-contrast}"
  chip-info:
    backgroundColor: "{colors.light.info-soft}"
    textColor: "{colors.light.info-strong}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.md}"
  chip-info-dark:
    backgroundColor: "{colors.dark.info-soft}"
    textColor: "{colors.dark.info-strong}"
  chip-info-solid:
    backgroundColor: "{colors.light.info}"
    textColor: "{colors.light.info-contrast}"
  chip-info-solid-dark:
    backgroundColor: "{colors.dark.info}"
    textColor: "{colors.dark.info-contrast}"
  chip-accent:
    backgroundColor: "{colors.light.accent-soft}"
    textColor: "{colors.light.text}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.md}"
  chip-accent-dark:
    backgroundColor: "{colors.dark.accent-soft}"
    textColor: "{colors.dark.text}"
  divider:
    backgroundColor: "{colors.light.border}"
    height: 1px
  divider-dark:
    backgroundColor: "{colors.dark.border}"
    height: 1px
  divider-strong:
    backgroundColor: "{colors.light.border-strong}"
    height: 1px
  divider-strong-dark:
    backgroundColor: "{colors.dark.border-strong}"
    height: 1px
  accent-mark:
    backgroundColor: "{colors.light.accent}"
    size: 6px
    rounded: "{rounded.full}"
  accent-mark-dark:
    backgroundColor: "{colors.dark.accent}"
    size: 6px
    rounded: "{rounded.full}"
  modal:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.text}"
    rounded: "{rounded.lg}"
    padding: "{spacing.overlay-padding}"
    width: "{spacing.modal-width.md}"
---

# Orca design system

This file describes how every Orca screen should look: the host app, every
sub-app, and the "Create a new app" starter template. Read it before any UI
change.

Two rules come before everything else:

1. **Code reads the theme from CSS variables, never from this file.** Write
   `var(--orca-color-brand, #3554E3)`, not `#3554E3`. The backend publishes the
   theme and can change any colour, font, radius or density without an app
   release. The values here are the built-in default and the fallback after the
   comma.
2. **Build screens from `@doublefin/orca-ui` components.** They read the theme
   and follow dark mode and density, apart from the gaps listed under
   [Components](#components); use them anyway. Hand-written chrome is the
   exception.

The token block above lists the built-in default values. In an app, the theme
an admin publishes sets the live colours, fonts, radius and density: read them
through the `--orca-*` variables and don't edit this file. (In the orca-ui
repository the block is generated from `src/theme` by `bun run design:generate`.)

The full runtime contract (the published theme document, the bootstrap, color
mode, troubleshooting) is in `@docs/guide/orca-theme.md` (in an installed app:
`node_modules/@doublefin/orca-ui/docs/guide/orca-theme.md`).

## Overview

Orca is a workforce platform for HR teams and executives. Its screens are
data-dense admin tools: tables of people, forms, approvals, dashboards. The
look is **calm, warm and precise**: a warm off-white canvas, white surfaces
separated by hairline borders, one strong brand blue, and colour used to mean
something (status) rather than to decorate.

Every sub-app must look like part of the same product as the host. A user
moving from Performance Management to Org Chart Planning should notice the
content change, not the styling.

## Colors

Token names match the runtime variables: `colors.light.brand-soft` here is
`--orca-color-brand-soft` in CSS. The `light` and `dark` groups hold the same
roles; the host picks the mode (`data-orca-color-mode` on `<html>`), so a
component never chooses a palette itself.

- **Brand (`brand`, #3554E3):** the one strong colour (`primary` in the tokens
  is an alias of it for design tools). Primary buttons, links,
  the selected tab, the sub-app header band. One primary action per view.
- **Focus ring (`--orca-color-focus-ring`):** brand at 32% opacity, for focus
  outlines. It is an rgba value, so it is not in the token list; read the
  variable rather than using solid `brand`.
- **Brand states:** `brand-hover` and `brand-active` for hovered and pressed
  solid brand fills. They move away from `brand-contrast`, so the label stays
  readable in every state. `brand-soft` is for selected rows, soft buttons and
  highlights; `brand-contrast` for text and icons on a solid brand fill,
  including antd's ticks, radio dots, selected days and checked switches.
- **Accent (`accent`, #8B6AD6):** a secondary highlight for AI and
  "new" moments, used sparingly. `accent-soft` is its tint.
- **Canvas (`canvas`, #F6F5F2):** the warm page background behind cards.
- **Surface (`surface`, #FFFFFF):** cards, tables, inputs, modals, drawers.
  `surface-raised` is a slightly darker surface for hovered rows and inset
  panels you draw yourself. Table headers sit on `canvas`.
- **Text (`text`, #1B1A17):** headings and body text. `text-muted` (#6B675F)
  for secondary text, captions, metadata and column labels.
- **Border (`border`, #E9E6E0):** hairline borders and dividers.
  `border-strong` for input borders on hover and stronger separators.
- **Status tones:** `success`, `warning`, `danger` and `info`, each with:
  - the base colour, for dots, icons and solid fills;
  - `-soft`, a pale tint background;
  - `-strong`, the readable text colour on that tint;
  - `-contrast`, the text colour on a solid fill. It is calculated for
    contrast, so it is dark (#14161A) on most solid tones. Never assume white.

  `danger` also has `danger-hover` and `danger-active`, the hovered and
  pressed fills of a solid danger button. Like the brand states, they move
  away from the label.

Status colours carry meaning: success means done or healthy, warning means
needs attention soon, danger means failed, overdue or destructive, info means
neutral information. Don't use them for decoration or to tell categories
apart.

**Data colours** (chart series, heatmap buckets, department colours) are not
chrome. For status-like series, read the palette for the theme in force while
rendering:

```tsx
const { theme, mode } = useOrcaTheme();
const tones = tonePalette(theme, mode); // tones.success.dot
```

Don't use `activeTonePalette()` for this: after a theme or color-mode change it
returns the previous colours until something else re-renders. Never compute
tone colours at module scope or in a `useMemo` that leaves out `theme` and
`mode`. `useOrcaTheme` throws outside a theme root, so wrap component tests and
stories in `OrcaStandaloneRoot`. Categorical series may use explicit colours
chosen for the chart.

## Typography

One family, **Figtree**, with **JetBrains Mono** for IDs, codes and raw values.
Read them from `--orca-font-family` and `--orca-font-mono`; the base size is
`--orca-font-size` (14px). The full stack is
`"Figtree", system-ui, -apple-system, "Segoe UI", sans-serif`.

- **headline-md (20px, 600):** the page title (`PageHeader`). One per page.
- **title-md (17px, 600):** the app name in the sub-app header band.
- **title-sm (16px, 600):** card and section titles.
- **body-md (14px, 400):** default text, table cells, form values.
- **body-strong (14px, 600):** table headers, empty-state titles, emphasis.
- **label-md (14px, 500):** button labels and tab labels.
- **label-sm (13px, 500):** chips and header metadata.
- **body-sm (12px, 400):** help text and captions.
- **label-caps (11px, 600, uppercase, 0.08em tracking):** form section labels,
  in `text-muted`. `KpiTile` draws its label the same way at weight 650, with
  0.04em tracking in the small size.
- **kpi-value (28px, 700, tabular numbers):** the big number in a KPI tile;
  **kpi-value-sm** (18px, 600) for compact tiles.

Use tabular numbers (`font-variant-numeric: tabular-nums`) wherever numbers
line up in columns or change in place. Use at most three sizes and two weights
in one card.

## Layout

Every sub-app screen has the same frame:

1. **`SubAppHeader`** from orca-ui at the top: the brand band with the app name,
   the signed-in user, admin "Preview as" and the app's tabs. Never build your
   own header.
2. **Content area** on `canvas`, padded by `--orca-container-padding` (24px).
3. **`PageHeader`** for the page title, `subtitle` and the page's primary
   actions on the right.
4. **Cards, tables and forms** stacked with `--orca-form-gap` (16px) between
   them.

Spacing follows the theme's **density**. The values above are `comfortable`
(the default); the `compact` group is what the same variables hold when the
published theme is compact. Always use the variables
(`--orca-space-1` … `--orca-space-4`, `--orca-card-padding`,
`--orca-form-gap`, `--orca-toolbar-gap`, `--orca-control-height`,
`--orca-row-height`), so a density change reaches your screen. `DataTable` is
the exception for now: its rows follow its own `density` prop, not the
published density.

Structural sizes (sidebar widths, grid columns, breakpoints, viewport units) are
layout, not density: keep them in CSS. Use `TwoPane`, `LeftRailWorkspace`,
`DetailLayout` and `DashboardShell` for multi-panel screens instead of
building grids by hand. On narrow screens, tables scroll horizontally rather
than squashing their columns.

## Elevation & Depth

Orca is **flat**. Hierarchy comes from the canvas/surface step and hairline
`border` lines, not from shadows.

- Cards and tables: `surface` on `canvas`, 1px `border`, no shadow or the
  barely-there antd default.
- Hover on interactive cards (such as KPI tiles): a `brand` border, a 1px lift
  and a faint shadow, using the `lift` motion.
- Overlays only (modals, drawers, popovers, menus): `--orca-shadow-overlay`.
- No glass, blur, gradients or glow on sub-app screens. The one gradient is the
  `SubAppHeader` band, which orca-ui draws. `GlassCard`, `AmbientBackground` and
  `GradientText` exist for marketing-style surfaces, not for admin pages.

## Shapes

Corners are softly rounded and follow the theme's `radiusPx` (6px by default):

- `--orca-radius` (6px, `rounded.md`): buttons, inputs, selects, chips.
- `--orca-radius-lg` (10px, `rounded.lg`): cards, modals, drawers, banners.
- `--orca-radius-sm` (4px, `rounded.sm`): small inner elements (badges inside
  tabs, checkbox boxes).
- `rounded.full`: avatars, status dots and count badges only.

Don't mix sharp and rounded corners on one screen, and never hard-code a radius
that the theme already supplies.

## Motion & Micro-interaction

Motion is quick and quiet. It confirms a change; it never decorates.

- **state-change (150ms):** colour and border changes on hover, focus and
  selection.
- **lift (200ms):** hover lift on interactive cards.
- **progress (250ms):** progress and meter bars filling.
- Modals, drawers, dropdowns and messages use antd's own motion; don't add
  more.

Nothing loops except loading skeletons and spinners. Animate `transform`,
`opacity`, `color` and `border-color`, not layout properties; the one exception
is a progress or meter bar's `width`. Respect `prefers-reduced-motion`.

## Voice & Content Strategy

The readers are HR people and managers, not engineers.

- **Tone:** plain, calm and specific. No exclamation marks, no jargon, no
  internal terms (object codes, scopes, attribute names) on screen.
- **Capitalization:** sentence case everywhere: titles, tabs, buttons, column
  headers, menu items.
- **Buttons:** a verb naming the result ("Save changes", "Add employee",
  "Send for approval"), never "OK" or "Submit". Destructive actions name what
  is lost ("Delete plan").
- **Empty states:** say what belongs here and offer the action that adds it
  (`EmptyState` with a primary button).
- **Errors:** say what failed and what to do next, next to the thing that
  failed. Don't show raw server messages or stack traces.
- **Loading:** show skeletons shaped like the content (`TableSkeleton`,
  `DetailSkeleton`, `Skeleton`), never a lone spinner in the middle of a
  page.
- **Numbers and dates:** format with the user's locale (`Intl`); right-align
  numbers in tables; use the same date format on every screen of an app.

## Components

All of these come from `@doublefin/orca-ui`, except the two that ship on a
subpath and say so. The live catalog with every variant is the orca-ui showcase
at https://docs.doublefin.com/showcase/.

- **Frame:** `SubAppHeader` (header band and tabs), `PageHeader` (title and
  actions), `Card`, `Tabs` (tabs inside a page), `TwoPane`,
  `LeftRailWorkspace`, `DetailLayout`, `DashboardShell`.
- **Actions:** `Button` with `variant` `primary` (one per view), `soft`,
  `secondary`, `ghost`, `danger` or `link`, and `size` `sm`, `md` or `lg`
  (small buttons use 12px text, weight 500); `Menu` and `MeatballMenu` for row
  actions; `SegmentedControl` for switching views.
- **Data:** `DataTable` for lists of records (sorting, filtering, column
  editing), with `ExportMenu` from `@doublefin/orca-ui/export-menu` for export;
  `AdminTable` for simple admin lists; `KpiTile` and `KpiRow` for headline
  numbers; `TrendChart`, `Sparkline`, `Heatmap`, `DistributionBar`, `MeterBar`,
  `ProgressBar`, `Timeline`; `OrgChart` from `@doublefin/orca-ui/org-chart`.
- **Status:** `Chip` (`tone` success, warning, danger, info, accent or
  neutral; `variant` tint, dot or solid) and `StatusPill` for record states;
  `Banner` and `CollapsibleBanner` for page-level messages.
- **Forms:** `FormSection`, `Field`, `TextInput`, `TextArea`, `Select`,
  `NumberInput`, `Toggle`, `DateRangePicker`, `MonthYearPicker`,
  `PeoplePicker`, `FilterBar`, `Wizard`.
- **Overlays:** `Modal` (`size` sm 400px, md 560px, lg 760px, xl 1024px),
  `Drawer` for side-panel forms and record details, `Tooltip`.
- **People and access:** `Avatar`, `UserChip`, `EmployeeDrawer`,
  `UsersAccess` (the app's "Users & Access" tab).
- **States:** `EmptyState`, `Skeleton`, `TableSkeleton`, `DetailSkeleton`.

The component tokens above (`button-primary`, `chip-warning`, `card`, …)
describe what these components render by default; `panel-raised` is for a
hovered row or inset panel you draw yourself. Use them when you must style
something orca-ui does not cover, so it still matches.

**Known gaps.** Some components don't follow the theme yet, in either color
mode:

- `Chip`, `Banner`, `ExportMenu`, `UsersAccess` and `OrgChart` use fixed
  light-only colours. `StatusPill`, `FilterBar` and `CommentThread` render
  `Chip`, so they inherit this.
- `EmptyState`, `PageHeader`, `FormSection`, `DetailRow`, `Menu`, `Toggle`,
  `PeoplePicker`, `Tabs`, `Card`, `TwoPane` and `UserChip` hard-code black-alpha
  text or borders, which are faint or unreadable in dark mode. `UserChip`'s
  avatar is also antd blue rather than `brand`.
- `TrendChart`, `Sparkline`, `MeterBar`, `DistributionBar`, `CohortCurve` and
  `NotificationsTray` keep the previous tone colours after a theme or
  color-mode change until something else re-renders them.
- antd controls use the theme's `brand`, but in dark mode antd's dark
  algorithm still darkens its status colours (`Alert`, `Tag`, `Badge`, and
  `info`, which is the brand blue by default). Outlined, text and link danger
  buttons colour their text with antd's own danger shades, which are under AA
  at rest and on hover in light mode, and when pressed in dark mode.
- orca-ui's stylesheet sets the solid button fills, the checked `Switch` and
  `CheckableTag` labels, the dark `Menu`'s selected item and the primary
  `Tour`'s buttons by antd's default `ant` class prefix. An app that
  sets `ConfigProvider`'s `prefixCls` keeps antd's own colours there.

Use them anyway and don't override their colours in your app: the fix belongs
in orca-ui, and the tokens are the target.

**Mounting the theme:**

- The host mounts `OrcaThemeProvider` once. It owns the only antd
  `ConfigProvider`.
- A sub-app's `OrcaApp` (the federated entry) mounts **no** theme provider and
  **no** `ConfigProvider`; it inherits both from the host.
- A sub-app's standalone `main.tsx` wraps the app in `OrcaStandaloneRoot` for
  local development. Only `main.tsx` does: inside `OrcaApp` it would overwrite
  the host's published theme, and its cached copy, with the built-in default.

## Do's and Don'ts

- Do use an orca-ui component when one exists; check the showcase first.
- Do read every colour, font, radius and spacing value from `var(--orca-…)`
  with the default from this file as the fallback:
  `var(--orca-color-surface, #FFFFFF)`. The one exception is orca-ui's own
  stylesheet for antd, where `brand-hover` and `brand-active` fall back to
  antd's `var(--ant-color-primary-hover)` and `var(--ant-color-primary-active)`,
  which follow the color mode.
- Do keep one primary button per view; other actions are `secondary`, `soft`
  or `ghost`.
- Do pair status tints with their `-strong` text, and solid status fills with
  their `-contrast` text.
- Do check every new screen in dark mode and in compact density.
- Do keep text contrast at WCAG AA (4.5:1) or better; `text-muted` is the
  lightest text allowed on `surface`.
- Don't write hex, `rgb()` or named colours in components, and don't use
  Tailwind palette classes (`bg-indigo-600`, `text-slate-800`). In Tailwind v4,
  map theme colours to the variables in `@theme`, for example
  `--color-app-surface: var(--orca-color-surface, #FFFFFF)`.
- Don't import `LIGHT_TONES`, `DARK_TONES`, `LIGHT_SURFACE`, `DARK_SURFACE`,
  `CHIP_PALETTE`, `FONT_STACK`, `MONO_FONT_STACK`, `orcaAntdLightTheme` or
  `orcaAntdDarkTheme` in new code; they are frozen built-in values that ignore
  the published theme.
- Don't mount `ConfigProvider`, `OrcaThemeProvider` or `OrcaStandaloneRoot`, or
  set antd `cssVar`, inside a sub-app's `OrcaApp`.
- Don't build your own header, table, modal or status pill when orca-ui has
  one, and don't copy orca-ui components into an app.
- Don't add MUI: the host and the sub-apps are built on orca-ui and antd.
  Don't add glass, gradients or ambient backgrounds to admin screens either.
- Don't use colour as the only signal: pair status colour with a label or icon.
