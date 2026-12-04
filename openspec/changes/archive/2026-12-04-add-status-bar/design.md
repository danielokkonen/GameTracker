## Context

See `proposal.md` — Why, for motivation, and `specs/status-bar/spec.md` for the required behavior. This section records only the current-state facts that constrain the approach.

The shell today is two files deep:

```
src/index.css        html, body, #app { height: 100vh }   #app { display: flex }
src/client/layouts/BaseLayout.tsx
  #app (flex ROW, owned by index.css)
  ├── Navigation    MUI Drawer, variant="permanent", anchor="left", width 250
  │                 sx overrides "& .MuiPaper-root" → position: "inherit"
  └── Container     styled MUI Container, maxWidth="xl", overflowY: "auto"
```

Constraints found while investigating:

- The flex row lives on `#app` in `src/index.css`, which `BaseLayout` does not own. Anything `BaseLayout` renders at its top level joins that **row**, so a bottom bar would become a third column.
- MUI's `Drawer` paper is `position: fixed; top: 0; height: 100%` by default, including for `permanent`. `Navigation.tsx` already overrides it to `position: inherit`, which resolves to `static`, making the paper a normal flex item sized to its row. That override is what keeps the sidebar in flow, and any restructure must preserve it.
- MUI v9's palette sets `background.paper` and `background.default` to the **same** value in both modes (light: white, dark: `#121212`, verified in `node_modules/@mui/material/styles/createPalette.js`). The only separator in the current chrome is the Drawer's `borderRight: 1px solid divider`.
- There is no `AppBar` anywhere in the app. This bar is the first piece of fixed chrome and sets the precedent.
- `SnackbarProvider.tsx` renders `<Snackbar>` with no `anchorOrigin` or `sx`, so it uses MUI's default bottom-left anchor on a `position: fixed; bottom: 0` root — it lands on top of the bar.
- `src/main.ts` creates the `BrowserWindow` at 1400×900 with no `minWidth`.
- Nothing in `src/` currently reads or exposes an application version.

## Goals / Non-Goals

**Goals:**

- A shell that accepts new segments without being edited, and without any segment needing to know about the others.
- Height expressed exactly once, so the tuning pass the user expects is a one-line change that moves the snackbar with it.
- Preserve the existing in-flow sidebar behavior while nesting it one level deeper.

**Non-Goals:**

- No update checking, no updater dependency, no release feed. The left-hand region stays empty.
- No runtime registration API for pushing arbitrary text into the bar. Only compile-time segments.
- No second `ThemeProvider` and no new theme object; the bar reads the theme set once in `BaseLayout`.
- No window `minWidth` change, no responsive segment-priority rules.

## Decisions

### Full-width bar in the layout flow, not a fixed overlay

`BaseLayout` gains a column wrapper; the existing sidebar/content pair becomes an inner row:

```
#app (unchanged, index.css)
└── Box  display:flex · flexDirection:column · flex:1 · minWidth:0
    ├── Box  display:flex · flex:1 · minHeight:0        ← the old #app row
    │   ├── Navigation (Drawer, unchanged)
    │   └── Container  (overflowY:auto, unchanged styles)
    └── StatusBar  flexShrink:0
```

`#app` is already `height: 100vh` with default `align-items: stretch`, so the column box fills without touching `src/index.css`. `minHeight: 0` on the inner row is required — without it the `Container` cannot shrink below its content height and page scrolling breaks. The Drawer's `position: "inherit"` still resolves to `static`, so the paper simply becomes `height: 100%` of the (now shorter) row instead of the viewport.

Rejected alternatives:

- **`position: fixed` overlay bar** (MUI's "bottom app bar" pattern). No wrapper needed, but two problems specific to this app: the `Container`'s own scrollbar runs to the viewport bottom and gets painted over by the bar, which matters because `src/index.css` custom-styled that scrollbar; and the scroll container must reserve bottom padding equal to the bar height, duplicating the height in a second place — the exact coupling the shared constant exists to prevent.
- **Bar inside the content column only** (sidebar keeps running to the window bottom). One wrapper instead of two, but it loses the full-width left/right split — the version sits in the right-hand region, and the region beneath the sidebar stays free for window-level facts — and version plus a future update indicator are window-level facts, not per-view ones.

### Build the shell from MUI primitives; MUI has no status bar

Verified against the installed packages: `@mui/material` v9 exposes no footer/status-bar component (`TableFooter` is the only "footer"), and `@mui/lab` exports only pickers, `LoadingButton`, `Tab*`, `Masonry`, `Timeline`, `TreeView` and `useAutocomplete`. So the shell is a custom component composed of `Paper` + `Typography`, the `Paper` itself being the non-wrapping, vertically centered flex row.

Surface treatment: `Paper` with `borderTop: 1px solid divider`, **no elevation and no distinct fill**. In v9 `paper` and `default` are the same color, so a shadow or fill would invent contrast the rest of the app does not have; a hairline mirrors the Drawer's `borderRight`.

Rejected alternatives: `Toolbar` (56px, 48px dense — far past "tiny"); `BottomNavigation` (tappable nav `Action`s with a value state, wrong semantics); `Snackbar`/`Toast` (transient, and already used for a different purpose).

### Segments: static composition with an align prop, not a registry

```
src/client/components/common/status-bar/
  StatusBar.tsx       Paper shell as non-wrapping centered flex row · left and right regions
  StatusBarItem.tsx   align: "left" | "right" · renders null when it has no content
  AppVersionItem.tsx  owns its own read, renders null on failure
```

Each segment owns its data and returns `null` when it has nothing to say, which is the property that makes a future update indicator a drop-in file with no shell change. The bar itself is always rendered at a fixed height, so it never collapses — the invariant the snackbar clearance depends on.

Rejected alternative: a `StatusBarContext` with `register`/`unregister` so any feature can push text in. Worth revisiting only when a genuinely transient line is wanted — the AI model download already streams an `ai-model-download-progress` channel that would fit — and it is machinery no current segment needs.

### Version comes from the main process via `invoke`/`handle`

A one-shot `ipcMain.handle` returning `app.getVersion()`, exposed as an `appService.getVersion(): Promise<string>` bridge. The one-shot `invoke`/`handle` shape is already used by `electronApi.theme.darkMode`, so it fits the conventions without a `-success` channel pair. Following the new-IPC-method checklist: channel constant in `src/client/constants/channels.ts`, handler in `src/main.ts`, bridge in `src/preload.ts`, type in `src/types/services.d.ts`.

The return value is a bare `string`, so no DTO is added — DTOs in this codebase back form or DB entities. The value is fetched once by `AppVersionItem` into local state; no provider or context, since it never changes for the life of the window.

Rejected alternative: Vite `define: { __APP_VERSION__: pkg.version }`. No IPC plumbing, but a second source of truth that a packaged build could drift from — the spec requires the shown version to be the one the running app reports.

### Height defined once, in client constants

`STATUS_BAR_HEIGHT = 3.5` (MUI spacing units) exported from `src/client/constants/`, consumed by the shell (`minHeight: theme.spacing(STATUS_BAR_HEIGHT)`, `paddingX: theme.spacing(1.5)`) and by `SnackbarProvider` (`sx={{ marginBottom: theme.spacing(STATUS_BAR_HEIGHT) }}`, which lifts the bottom-fixed Snackbar root). The existing bottom-left anchor is kept.

`minHeight`, not `height`, so a taller future segment grows instead of clipping. `CssBaseline` already applies `box-sizing: border-box` globally, so the top border sits inside the height and needs no compensation.

Starting size is `spacing(3.5)` (≈28px) with `Typography variant="body2"` — `caption` (12px) makes a version string read as an afterthought. Both are explicitly a first pass, to be adjusted against the running app; the constant and the single `variant` prop are the only places that change.

## Risks / Trade-offs

- The Drawer's `position: "inherit"` override behaving differently one level deeper than it does today → verified in the running app (`npm start`) that the sidebar reaches the top of the bar and keeps its 250px width and right divider.
- Forgetting `minHeight: 0` on the inner row, silently turning page scrolling into window scrolling → checked by scrolling a long Games list and confirming the last row clears the bar.
- Fixed single-line height plus no window `minWidth`: enough segments will eventually overflow horizontally. Mitigated by `Stack noWrap` so overflow is horizontal rather than a height change that breaks the snackbar clearance. Choosing which segment to drop, or setting a window `minWidth`, is deferred until a second segment exists.
- The snackbar clearance is a constant, not a measurement, so it is only correct while the bar keeps a fixed height. The always-rendered-at-fixed-height invariant is recorded in the spec to make that dependency explicit rather than incidental.
- `invoke` rejecting during startup would blank the version → `AppVersionItem` renders nothing, and the bar stays up. Acceptable: a missing version label must not take the shell with it.
- The bar costs roughly 28px of content height permanently, on every screen. Accepted; the spec forbids collapsing it, because a disappearing bar would move the snackbar.

## Migration Plan

Additive and reversible: new components, one new IPC read, one constant, and a wrapper change confined to `BaseLayout`. No database, migration or persisted-shape changes, so reverting is a plain code revert with no data cleanup.

## Open Questions

- Final height and typography for the bar, to be settled by looking at the running app. Only `STATUS_BAR_HEIGHT` and one `variant` prop move; no spec or task changes.
- Whether the update indicator, when specified, is a plain line or a clickable affordance. Decided in its own change.
