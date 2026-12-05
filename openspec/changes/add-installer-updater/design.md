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
- Update state surfaced in the status bar (right region, immediately left of the version) with a manual check in Settings, including a completed-update announcement whose release notes open in a dialog after restart.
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

- `src/backend/dtos/update.ts`: `UpdateStateDto { status, version?, progress?, error?, errorAt?, releaseNotesUrl? }` with `status: 'disabled' | 'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'installing' | 'error' | 'updated'`. `errorAt` is an ISO timestamp identifying one error occurrence so consumers open the failure dialog once per failure instead of on every rebroadcast.
- `src/backend/services/update-service.ts`: default-exported class, arrow-function methods (convention). Owns the electron-updater instance, maps its events (`checking-for-update`, `update-available`, `not-available-for-update`, `download-progress`, `update-downloaded`, `error`) to state transitions, and broadcasts every transition on `update-state`. Guarded by `app.isPackaged` — unpackaged runs report `disabled` and never touch the network.
- Channels (follow existing `-success`/`-error` conventions): `update-check`, `update-download`, `update-install` requests; `update-check-success` replies with the resulting state snapshot so the Settings UI can distinguish a manual "up to date" result; `update-release-notes` is a one-shot invoke returning the GitHub release body for a version (see decision 8); `update-state` broadcast drives the status bar. Bridge: `window.updateService` + `src/types/services.d.ts` types.
- Startup: `UpdateService` runs one automatic check when the window is ready (packaged builds only).

### 6. UI wiring

- `UpdateStatusItem` (new, right region, immediately left of the version and styled with the theme's success color when an update is available) rendered in `BaseLayout` before `AppVersionItem`; subscribes via `useIpcRendererCallback` on `update-state`; renders nothing for `disabled`/`idle`/`checking`. Click behavior by state: `available` → download, `ready` → install, `error` → retry (re-download) with the failure's message shown inline (whitespace collapsed, truncated with a tooltip for the full text), `updated` → the completed-update announcement of decision 8 (a release-notes trigger, no click action otherwise). A failure also opens a dialog showing the full error message — opened once per error occurrence (keyed by `errorAt`), offering close or retry. Progress renders as inline percentage text — no inline `LinearProgress`, keeping the bar's fixed single-line height per the status-bar spec.
- `GeneralSettingsPanel`: a plain (non-form) "Check for updates" button below the Appearance section, disabled while a download/install is in progress; outcome reported via `SnackbarContext` (up to date / update available / failed / unavailable in dev). It is an action, not a settings value — untouched by Formik/yup.

### 7. CI rework

- Windows job: maker swap; artifact collection targets the NSIS output dir explicitly (avoid sweeping the packaged `game-tracker.exe`); manifest step produces `latest.yml`.
- Linux job: unchanged maker; manifest step produces `latest-linux.yml`.
- Release job: attach `*Setup*.exe`, `latest.yml`, `*.deb`, `latest-linux.yml` to the tag's release (softprops action, `permissions: contents: write` if not already effective).
- `package.json`: add `repository` (`danielokkonen/GameTracker`) — app-builder-lib reads package metadata for installer naming/publisher; remove `electron-winstaller` from `allowScripts` and drop `@electron-forge/maker-squirrel` from devDependencies.

### 8. Completed-update announcement via persisted last-run version

`UpdateService` persists the running version in a small JSON record in userData on every packaged startup. On a later startup, if the running version is newer than the persisted one, it emits a one-shot `updated` state carrying the version and a `releaseNotesUrl`, then persists the new version. The announcement is sticky for the session (no transition back to `idle`) and has no dismiss affordance — it simply does not reappear after the next restart.

- Why version-growth detection instead of marking when an update is staged: staging markers must track cancel/retry paths (Linux pkexec decline, failed installs) and differ per platform; comparing the running version against the last one is uniform, needs no cleanup logic, and also covers manual upgrades to a newer build — which announcing is harmless (arguably useful) for.
- Release-notes URL: `https://github.com/danielokkonen/GameTracker/releases/tag/<version>` — tags in this repo carry **no `v` prefix** (verified: `0.2.1` … `0.3.2`), so the bare version is the tag. The URL is built in the service (owner/repo already live there), keeping the renderer free of feed knowledge, and serves as the dialog's "View on GitHub" escape hatch (opening it needs no new IPC: `main.ts` already routes `https://` window-open requests to `shell.openExternal` via `setWindowOpenHandler`).
- Release-notes content: electron-updater's `UpdateInfo`/manifest carries no notes, so the announcement's trigger opens a dialog that fetches the published release body on demand — a one-shot `update-release-notes` invoke handled by `UpdateService.getReleaseNotes`, which calls the public GitHub API (`api.github.com/repos/<owner>/<repo>/releases/tags/<version>`, no token, 10 s timeout). The body renders as plain text with preserved whitespace; the repo has no markdown renderer dependency and adding one for a single dialog was not justified. Fetch failures show the error inside the dialog; the GitHub link stays available either way as the fallback.
- Storage choice: a JSON file in userData rather than the settings table — the record is not a user-facing setting, and it avoids a `MIGRATION_VERSION` bump.
- Development builds never announce (the `app.isPackaged` guard already disables the service; the record is never written or read).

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