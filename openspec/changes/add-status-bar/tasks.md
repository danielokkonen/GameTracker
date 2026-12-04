## 1. Application version IPC

- [x] 1.1 Add the app-version channel constant to `src/client/constants/channels.ts` (kebab-case value, e.g. `APP_VERSION: "get-app-version"`)
- [x] 1.2 Register an `ipcMain.handle` for that channel in `src/main.ts` returning `app.getVersion()`
- [x] 1.3 Expose `appService.getVersion()` in `src/preload.ts` as an `ipcRenderer.invoke` call
- [x] 1.4 Add the `AppService` interface (`getVersion(): Promise<string>`) to `src/types/services.d.ts` and register the bridge on the global window type

## 2. Status bar shell

- [x] 2.1 Export `STATUS_BAR_HEIGHT` (MUI spacing units, starting value `3.5`) from `src/client/constants/`
- [x] 2.2 Create `src/client/components/common/status-bar/StatusBar.tsx`: `Paper` with `borderTop: 1px solid divider`, no elevation, `minHeight: theme.spacing(STATUS_BAR_HEIGHT)`, horizontal padding `theme.spacing(1.5)`, `flexShrink: 0`, and a non-wrapping row layout with a left and a right region
- [x] 2.3 Add segment alignment constants (`left` | `right`) alongside the shell and create `StatusBarItem.tsx` that positions itself in the matching region and renders nothing when it has no content
- [x] 2.4 Create `src/client/components/common/status-bar/AppVersionItem.tsx` reading the version once into local state via `window.appService.getVersion()`, rendering it with `Typography variant="body2"`, and rendering nothing when the read fails

## 3. Shell integration

- [x] 3.1 In `src/client/layouts/BaseLayout.tsx`, wrap `Navigation` and `Container` in a row box (`display: flex`, `flex: 1`, `minHeight: 0`) inside a column box (`flexDirection: column`, `flex: 1`, `minWidth: 0`) so `#app` in `src/index.css` stays untouched
- [x] 3.2 Render `StatusBar` as the last child of the column box, with `AppVersionItem` in the left region and the right region left empty
- [x] 3.3 Give the `Snackbar` in `src/client/components/common/SnackbarProvider.tsx` a bottom clearance derived from `STATUS_BAR_HEIGHT`, keeping its existing bottom-left anchor

## 4. Verification in the running app

- [x] 4.1 Run `npm start` and confirm the bar shows the version from `package.json`, spans the full window width including beneath the sidebar, and stays visible across Home, Games, game details, Steam import and Settings
- [x] 4.2 Confirm the sidebar still behaves: 250px wide, reaching from the top of the window to the top of the bar, with its right divider intact (the Drawer's `position: "inherit"` override still resolving to `static`)
- [x] 4.3 Scroll a long Games list and confirm the content area is shortened rather than covered, with the last row fully visible above the bar and the scrollbar ending at the bar
- [x] 4.4 Trigger a transient message (e.g. delete a game) and confirm it appears fully above the bar without overlap
- [x] 4.5 Resize the window narrow and confirm the bar keeps its single-line height instead of wrapping
- [x] 4.6 Tune `STATUS_BAR_HEIGHT` and the typography against the running app, confirming the transient message position follows the constant
- [x] 4.7 Run `npm run lint` and `npm run tsc`
