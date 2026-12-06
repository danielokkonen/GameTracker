# Proposal: Installer and Auto-Update

## Why

Users must currently check for new versions manually and re-download installers from GitHub Releases. The Windows installer format (Squirrel.Windows) cannot integrate with the standard Electron update stack, and no update mechanism exists at all. Proper installers plus auto-update turn every release into something users actually receive, with the update surfaced in the status bar and a manual check available in Settings.

## What Changes

- Replace `MakerSquirrel` with the official electron-userland `electron-forge-maker-nsis` (NSIS installer) for Windows; Linux stays on `.deb`. macOS and code signing are out of scope.
- Add `electron-updater` as a runtime dependency, fed by the project's public GitHub Releases. Builds stay unsigned; downloaded updates are verified against the release manifest checksum instead of a signature.
- New `UpdateService` in the main process plus the full IPC chain. Packaged builds check for updates on startup; downloads begin only on user action.
- New status-bar segment (right-hand region, beside the version) showing a single update-available affordance while an update flow is active; activating it opens an update dialog with the version's GitHub release notes, download progress and a restart action, alongside a retryable failure dialog. No post-restart announcement.
- "Check for updates" button in the General settings tab: when an update is found it opens the update dialog directly; up-to-date, failed and development-build results are reported via the existing snackbar mechanism.
- CI generates `latest.yml` (Windows) and `latest-linux.yml` (Linux) update manifests and attaches them with the installers to the single GitHub Release per tag.
- Extend the packager's module whitelist so `electron-updater`'s dependency closure ships inside the app (the current whitelist only ships the node-llama-cpp closure).
- Remove `@electron-forge/maker-squirrel` and the `electron-winstaller` allowScripts entry.

## Capabilities

### New Capabilities

- `app-updater`: how the app discovers, downloads, verifies and applies updates, drives the update flow through a dialog, what state it reports to the UI, and how it behaves in development builds.
- `release-distribution`: the installers and update-manifest artifacts published with each release, per supported platform.

### Modified Capabilities

- `status-bar`: adds an update-status segment to the left-hand region; revises the scenario that pinned that region to "holding no update indication".
- `settings-view`: adds a manual "Check for updates" action to the General tab.

## Impact

- **Build config**: `forge.config.ts` (maker swap, module-whitelist seeding), `package.json` (dependencies, `repository` field, allowScripts).
- **CI**: `.github/workflows/release.yml` (artifact collection, manifest generation, release assets); new manifest-generation script under `scripts/`.
- **Backend**: new `src/backend/services/update-service.ts` and `src/backend/dtos/update.ts`; handlers in `src/main.ts`.
- **Renderer**: `src/preload.ts` + `src/types/services.d.ts` (bridge), `src/client/constants/channels.ts`, status-bar components in `BaseLayout`, `GeneralSettingsPanel`.
- **Dependencies**: `+ electron-updater`, `+ electron-forge-maker-nsis`; `− @electron-forge/maker-squirrel`, `− electron-winstaller` (allowScripts).
- **Risk**: NSIS maker under Forge 8 is unverified — first CI run is the trial; fallback options recorded in design.