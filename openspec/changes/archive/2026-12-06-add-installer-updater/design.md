# Design: Installer and Auto-Update

## Context

See proposal.md — Why. Current state that shapes the approach:

- Electron Forge v8 + Vite. Windows builds with `MakerSquirrel` (Squirrel.Windows), Linux with `MakerDeb`. CI is tag-triggered (`.github/workflows/release.yml`), builds win32-x64 and linux-x64 on separate runners, and attaches `*Setup.exe` + `.deb` to a GitHub Release.
- `forge.config.ts` runs the packager with `prune: false` and a custom `ignore` whitelist that ships only the node-llama-cpp module closure (traversed transitively from `node-llama-cpp`, minus build-only paths like `llama/gitRelease.bundle` and `llama/localBuilds`). Anything outside that whitelist is **not** packaged — adding a runtime dependency requires seeding the traversal.
- Fuses are enabled (`OnlyLoadAppFromAsar`, `EnableEmbeddedAsarIntegrityValidation`); native llama binaries ship via `asar.unpackDir` and must stay outside the asar.
- No update code exists. IPC follows: kebab-case channels in `src/client/constants/channels.ts` → handlers in `src/main.ts` → bridge in `src/preload.ts` + types in `src/types/services.d.ts` → renderer calls via `useIpcRendererCallback`. Transient messages use `SnackbarContext`.
- The status-bar spec reserved the left-hand region for future self-contained indications; the version segment lives right.

## Goals / Non-Goals

**Goals:**

- Windows installs via NSIS (per-user, silent updatable) replacing Squirrel; Linux stays `.deb`.
- Auto-update from the project's public GitHub Releases using electron-updater, unsigned, checksum-verified.
- Update flow surfaced through a status-bar affordance (right region, immediately left of the version) that opens an update dialog — release notes, download progress, restart action — with a manual check in Settings, a retryable failure dialog, and no post-restart announcement.
- Keep the existing Forge dev workflow (`npm start`) and llama packaging logic untouched.

**Non-Goals:**

- macOS builds/distribution, code signing (any platform), AppImage/rpm/MSIX/Store distribution.
- Update channels (beta/stable), staged rollouts, self-hosted update servers, download cancellation UI.
- Changing the tag-triggered release workflow's trigger or the app's data layout.

## Decisions

### 1. Official `electron-forge-maker-nsis` (electron-userland) replaces MakerSquirrel

Version-locked with electron-builder (currently 26.x), single dependency on the exact-pinned `app-builder-lib`, and it runs electron-builder's NSIS target over Forge's `prepackaged` output — producing installers fully compatible with electron-updater's `NsisUpdater` (silent per-user reinstall, no UAC) while leaving `packagerConfig` (and all llama logic) untouched.

- Alternatives: `@felixrieseberg/electron-forge-maker-nsis` / `@glockx` fork (stale, built for Forge ≤7); migrating packaging to electron-builder (rejected — user stays on Forge; would require porting the llama pruning logic).
- Config: NSIS defaults (one-click, per-user) are kept; an explicit `artifactName` is set so CI artifact collection is deterministic. `setupIcon` maps to the existing `assets/icon.ico`.
- **Risk gate**: Forge 8 compatibility is unverified. The first task runs a trial CI build; fallbacks in order: `@glockx` fork, vendoring the maker source, or invoking the electron-builder CLI over the `out/` prepackaged dir in CI.

### 2. electron-updater with explicit updater classes and a programmatic feed

`UpdateService` (main process) instantiates `NsisUpdater` on win32 and `DebUpdater` on linux explicitly, then `setFeedURL({ provider: 'github', owner: 'danielokkonen', repo: 'GameTracker' })`.

- Why explicit: electron-updater's auto-selection finds deb installs via a `package-type` file in `resources/` that electron-builder writes but Forge's `maker-deb` does not. Choosing the class in code removes that dependency entirely.
- Why programmatic feed: no `app-update.yml` needs to be generated or shipped; the github provider reads public releases anonymously (fine at 60 req/hr for startup+manual checks).
- `autoDownload` stays off: the startup check only informs; downloads begin on user action.
- Alternative considered: generic provider pointed at `releases/latest/download/` — more moving parts, no benefit for a public repo.

### 3. Manifests generated in CI by `scripts/generate-update-manifests.mjs`

Forge makers emit no `latest*.yml`, so a small script writes them from the built artifacts: `version` (from package.json), `files: [{ url, sha512, size }]`, `path`, `sha512`, `releaseDate` — sha512 base64-encoded, `url` exactly the release asset file name. One invocation per platform in the respective CI job; the release job attaches both manifests with both installers to the single GitHub Release.

- Schema matches what electron-updater expects for the github provider (`latest.yml` for Windows, `latest-linux.yml` for Linux).
- Alternative considered: relying on the NSIS maker's updater integration — rejected for symmetry (the deb side needs hand-rolling anyway) and to avoid the maker's generic-provider assumptions conflicting with the programmatic github feed.

### 4. Package the updater via the existing whitelist traversal

`electron-updater` goes into `dependencies`; the traversal in `forge.config.ts` (currently `collectLlamaModuleDirs`, seeded from `node-llama-cpp`) is generalized to seed from both roots. The transitive walk already covers dependencies, so electron-updater's closure (builder-util-runtime, agents, etc.) ships automatically. Vite externalizes `dependencies` for the main build, so the module must exist in the package — this decision is what makes that true.

### 5. Update state machine, DTO and IPC shape

- `src/backend/dtos/update.ts`: `UpdateStateDto { status, version?, progress?, error?, errorAt?, releaseNotesUrl? }` with `status: 'disabled' | 'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'installing' | 'error'`. `errorAt` is an ISO timestamp identifying one error occurrence so consumers open the failure dialog once per failure instead of on every rebroadcast. `version` and `releaseNotesUrl` ride along through `available`/`downloading`/`ready` and the `checking` transition (each transition replaces the whole state object) so the update dialog keeps its title, notes fetch, and escape hatch across progress events and the bar affordance keeps its label during a re-check.
- `src/backend/services/update-service.ts`: default-exported class, arrow-function methods (convention). Owns the electron-updater instance, maps its events (`checking-for-update`, `update-available`, `not-available-for-update`, `download-progress`, `update-downloaded`, `error`) to state transitions, and broadcasts every transition on `update-state`. Guarded by `app.isPackaged` — unpackaged runs report `disabled` and never touch the network.
- Channels (follow existing `-success`/`-error` conventions): `update-check`, `update-download`, `update-install` requests; `update-check-success` replies with the resulting state snapshot so the Settings UI can distinguish a manual "up to date" result; `update-release-notes` is a one-shot invoke returning the GitHub release body for a version (see decision 8); `update-state` broadcast drives the status bar. Bridge: `window.updateService` + `src/types/services.d.ts` types.
- Startup: `UpdateService` runs one automatic check when the window is ready (packaged builds only).

### 6. UI wiring

- `UpdateProvider` (new; mounted in `BaseLayout` inside the `ThemeProvider`, wrapping the routed content and the status bar so the dialogs inherit the app theme) owns the `update-state` subscription (`useIpcRendererCallback`), both dialogs and their open/close logic, exposing `{ state, openUpdateDialog }` through `UpdateContext` so every entry point opens the same dialog. `UpdateDialog` and `UpdateErrorDialog` live under `src/client/components/common/update/`. The `error` state additionally opens `UpdateErrorDialog` — once per error occurrence (keyed by `errorAt`), showing the full message with close or retry — and closes the update dialog so the two never stack; after the error dialog is closed the bar affordance remains as the persistent handle, and reopening the update dialog from the error state shows the failure message with the Update action acting as retry.
- `UpdateStatusItem` (new, right region, immediately left of the version) rendered in `BaseLayout` before `AppVersionItem`; it consumes the shared context and its only bar content is a single green "Update … available" affordance (the theme's success color) shown in every state where an update is still pending — `available`, `downloading`, `ready`, `installing`, `error`, or `checking` while a version is already known — so the dialog can always be reopened and a manual re-check does not make the affordance flicker; it renders nothing only when no update is pending (a check in progress with no update known / idle / disabled) or after a successful update (the restart resets the state). Clicking it opens `UpdateDialog` via `openUpdateDialog` (release notes + Update/Dismiss; see decision 8). No inline progress text, no `LinearProgress` in the bar: the bar's fixed single-line height per the status-bar spec is preserved in every state.
- `GeneralSettingsPanel`: a plain (non-form) "Check for updates" button below the Appearance section, disabled while a download/install is in progress and showing a loading indicator with a "Checking…" label while a check is in progress; it reads the state from `UpdateContext` instead of holding its own subscription. Per the 2026-12-06 UX revision, a check that finds an update opens the update dialog through `openUpdateDialog` instead of a snackbar — the dialog is the feedback (the snackbar landed in the opposite corner from the bar affordance); up-to-date, failed and unavailable-in-dev outcomes are still reported via `SnackbarContext`. It is an action, not a settings value — untouched by Formik/yup.

### 7. CI rework

- Windows job: maker swap; artifact collection targets the NSIS output dir explicitly (avoid sweeping the packaged `game-tracker.exe`); manifest step produces `latest.yml`.
- Linux job: unchanged maker; manifest step produces `latest-linux.yml`.
- Release job: attach `*Setup*.exe`, `latest.yml`, `*.deb`, `latest-linux.yml` to the tag's release (softprops action, `permissions: contents: write` if not already effective).
- `package.json`: add `repository` (`danielokkonen/GameTracker`) — app-builder-lib reads package metadata for installer naming/publisher; remove `electron-winstaller` from `allowScripts` and drop `@electron-forge/maker-squirrel` from devDependencies.

### 8. Update dialog; post-update announcement removed

The 2026-12-05 UX revision removed the completed-update announcement entirely — no last-run-version record, no `updated` state, no post-restart indication; after an update the app simply returns to its normal state. The announcement's release-notes fetch infrastructure was repurposed, and the update dialog is now the whole user-facing flow:

- **Opening / dismissing:** the bar's "Update … available" affordance opens `UpdateDialog` in every state where the update is still pending (`available`, `downloading`, `ready`, `installing`, `error`); a manual check in Settings that finds an update opens the same dialog directly (2026-12-06 revision — no "update available" snackbar). Dismiss closes the dialog; an in-progress download continues in the background and the affordance stays in the bar so the dialog can be reopened with the current progress — the reason the affordance also renders during `downloading` is that dismissing mid-download would otherwise leave no way back to the restart action. From the `error` state the dialog shows the failure message and its Update action retries the download (the same instant-0% display as a fresh start); the error dialog's Retry remains available too.
- **Release notes:** prefetched in the background when `update-available` arrives and — for a manual check — fetched before the `update-check-success` reply is sent, so the dialog opens with them already cached; the on-open fetch remains as the fallback for cache misses and prefetch failures. Both paths go through `UpdateService.getReleaseNotes`, which calls the public GitHub API (`api.github.com/repos/<owner>/<repo>/releases/tags/<version>`, no token, 10 s timeout) via the one-shot `update-release-notes` invoke when triggered from the dialog — electron-updater's `UpdateInfo`/manifest carries no notes. Concurrent callers for the same version share a single in-flight request, and the manual check replies with a state snapshot taken before the best-effort notes fetch, so a later transition (e.g. a download started meanwhile) cannot leak into the reply. The body renders as markdown through `react-markdown` (React 19-compatible; renders to React elements, so no `dangerouslySetInnerHTML` and no sanitization layer needed), styled with a small theme-consistent sx block; it is renderer-only, bundled by Vite into the renderer output, so the main-process module whitelist and externals are unaffected. Links in the body render as `target="_blank"` anchors so the existing `setWindowOpenHandler` → `shell.openExternal` path opens them in the system browser (same-base navigations are blocked by the `will-navigate` guard, so `_blank` is required). Fetch failures show the error inside the dialog. Successful bodies are cached per version in an in-memory Map (no persistence; cleared with the process) so reopening the dialog never re-hits the rate-limited API — failed fetches are never cached, so a retry after a rate-limit reset reaches the network again. Status mapping: 404 → "No release found for version X"; 403/429 → a friendly rate-limit message ("GitHub is rate-limiting requests from your network — please try again…", mentioning a wait time when the response carries a `Retry-After` header); every other failure shares the generic "GitHub API request failed with status N" copy (5xx is rare and the escape hatch below covers it). The "View on GitHub" escape hatch uses the release-tag URL built in the service (`UPDATE_RELEASE_TAG_URL`; tags carry **no `v` prefix** — verified `0.2.1` … `0.3.2`) and needs no new IPC.
- **Update / progress / restart:** the Update action calls `download()` and flips the dialog's primary action straight to a disabled loading button showing 0% — before the first progress event arrives — after which the state's `downloading` percentage takes over. When the state becomes `ready` the action turns into "Restart to update" (`install()` unchanged underneath). On failure the update dialog closes and the error dialog takes over; its retry re-downloads.

## Risks / Trade-offs

- [NSIS maker unproven on Forge 8] → trial CI build is the first task; documented fallbacks (decision 1).
- [Manifest schema drift between our generator and electron-updater's expectations] → pinned script tested in the end-to-end update rehearsal (below); schema is stable across electron-updater 6.x.
- [First auto-update only observable with two consecutive releases] → rehearsal: install a packaged build from a test tag, publish the next test tag, verify the full flow on Windows and Linux before the real release.
- [DebUpdater requires a pkexec prompt at install] → inherent to deb distribution; accepted (one prompt, only at install time; decline keeps the app running).
- [Unsigned builds trip SmartScreen on first run] → accepted per scope; updater unaffected (no `publisherName` verification). SignPath Foundation remains a later option.
- [electron-updater adds dependencies to the package] → whitelist seeding (decision 4); size increase is modest relative to Electron itself.
- [GitHub API rate limits] → public feed, anonymous, startup+manual cadence; no token needed.

## Migration Plan

Ship as an ordinary release. Users on existing manual installs have no updater and must install the first NSIS/deb release by hand; every release after that updates automatically. The change is config- and code-level only — reverting the commits restores the previous release pipeline. The dev database and user data are untouched (updates replace app files only; SQLite and llama models live in userData).

## Open Questions

- Check cadence beyond startup+manual (e.g. a daily periodic check) — deferrable; does not affect specs or task breakdown.