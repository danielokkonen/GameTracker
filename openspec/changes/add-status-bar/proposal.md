## Why

The app has no window-level chrome: there is nowhere to show facts that belong to the application rather than to the view the user is looking at. The first of those facts is the running version, and an "update available" indication is planned later. Both need one home, so the shell should be built now in a way that lets further indications be added as separate, self-contained pieces.

## What Changes

- Add a persistent status bar pinned to the bottom edge of the window, spanning the full width beneath the navigation sidebar.
- Restructure `BaseLayout` into a column so the bar participates in the layout flow: the sidebar and scrollable content share a row that shrinks to make room for the bar.
- Make the bar modular: it renders independently registered segments in a left and a right region, and each segment owns its own data and renders nothing when it has nothing to say.
- Add the first segment: the application version, read from the main process (`app.getVersion()`).
- Add a one-shot IPC read for the application version, following the existing `invoke`/`handle` convention used for `theme.darkMode`.
- Raise the snackbar so transient messages no longer sit on top of the status bar; the clearance is derived from the same shared height constant as the bar itself.
- No updater or update check is introduced. The update indicator is deferred to its own future change; this change only reserves space for it in the right-hand, application-state region.

## Capabilities

### New Capabilities

- `status-bar`: The globally visible bottom bar — its placement and always-visible presence, the segment model that lets new indications be added without touching the shell, the version segment and where its value comes from, and the clearance required for transient messages.

### Modified Capabilities

None. No existing capability's requirements change; the snackbar clearance is specified as part of `status-bar` because no existing spec covers transient notifications.

## Impact

- **Renderer shell**: `src/client/layouts/BaseLayout.tsx` gains a column wrapper around the existing sidebar/content row; `src/index.css` (`#app`) is left unchanged.
- **New components**: `src/client/components/common/status-bar/` — shell, segment wrapper, and the version segment.
- **New IPC surface**: a channel constant in `src/client/constants/channels.ts`, an `ipcMain.handle` in `src/main.ts`, a bridge in `src/preload.ts`, and its type in `src/types/services.d.ts`.
- **New constant**: status bar height in `src/client/constants/`, consumed by both the bar shell and `src/client/components/common/SnackbarProvider.tsx`.
- **No new dependencies.** No database, migration or DTO persistence changes.
- **Follow-up, out of scope**: the update-available indicator and the update mechanism itself (no updater dependency exists today) will be specified separately.
