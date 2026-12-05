# Tasks: Installer and Auto-Update

## 1. Packaging Foundation

- [x] 1.1 Update `package.json`: add `electron-updater` (dependencies) and `electron-forge-maker-nsis` (devDependencies); remove `@electron-forge/maker-squirrel`; remove the `electron-winstaller` entry from `allowScripts`; add the `repository` field (`danielokkonen/GameTracker`)
- [x] 1.2 Swap the win32 maker in `forge.config.ts` from `MakerSquirrel` to `electron-forge-maker-nsis` with an explicit deterministic `artifactName` and `setupIcon` pointing at `assets/icon.ico`
- [ ] 1.3 Risk gate: run a trial CI build of the win32 target and confirm the NSIS maker works under Forge 8; if it fails, apply the documented fallbacks (design decision 1) and record the outcome here

## 2. Packaging Correctness

- [x] 2.1 Generalize the module-whitelist traversal in `forge.config.ts` so it seeds from both `node-llama-cpp` and `electron-updater` (transitive walk unchanged)
- [x] 2.2 Verify a local `npm run package` build: `electron-updater` and its closure are present in the packaged `node_modules`, the llama closure is intact, build-only llama paths (`gitRelease.bundle`, `localBuilds`, etc.) remain excluded, and the app runs from the packaged output

## 3. Update Manifests and CI

- [x] 3.1 Create `scripts/generate-update-manifests.mjs`: emits `latest.yml` / `latest-linux.yml` (version from package.json, asset file name as `url`, base64 sha512, size, releaseDate) for a given platform's built installer
- [x] 3.2 Rework `.github/workflows/release.yml`: explicit per-platform artifact collection (NSIS exe / deb), manifest generation step in each build job, release job attaches both installers and both manifests to the single tag release
- [x] 3.3 Validate the generator against real build artifacts and confirm the emitted manifests match the schema electron-updater expects for its github provider

## 4. Update Backend

- [x] 4.1 Add `src/backend/dtos/update.ts` with `UpdateStateDto` (`status`, `version?`, `progress?`, `error?`, `releaseNotesUrl?`) and the status union (`disabled | idle | checking | available | downloading | ready | installing | error | updated`)
- [x] 4.2 Implement `src/backend/services/update-service.ts`: explicit `NsisUpdater`/`DebUpdater` selection by platform, `setFeedURL` github provider (danielokkonen/GameTracker), `app.isPackaged` guard reporting `disabled`, event-to-state mapping with `update-state` broadcast, automatic check on window ready, `check`/`download`/`install` methods, and last-run-version persistence emitting a one-shot `updated` state (with release-notes URL) when the running version is newer than the persisted one
- [x] 4.3 Add update channels to `src/client/constants/channels.ts` (`update-check`, `update-download`, `update-install`, `update-check-success`, `update-check-error`, `update-state`) and register handlers in `src/main.ts`
- [x] 4.4 Expose the `window.updateService` bridge in `src/preload.ts` and add its types to `src/types/services.d.ts`

## 5. Update UI

- [x] 5.1 Create `UpdateStatusItem` in `src/client/components/common/status-bar/`: renders nothing for `disabled`/`idle`/`checking`; shows versioned update-available text (click → download), inline percentage progress, restart-to-update prompt (click → install), installing indicator, a retryable failure state, and the completed-update announcement (version + release-notes trigger); subscribes via `useIpcRendererCallback` on `update-state`
- [x] 5.2 Render `UpdateStatusItem` in the left-hand region of `StatusBar` in `BaseLayout` (before `AppVersionItem`)
- [x] 5.3 Add a non-form "Check for updates" button to `GeneralSettingsPanel`: disabled while a download/install is in progress; reports the outcome via `SnackbarContext` (up to date / update available / failed / unavailable in development builds)
- [x] 5.4 Show update failures in full in `UpdateErrorDialog`, opened once per error occurrence (keyed by `errorAt` on `UpdateStateDto`) with close/retry actions; the segment keeps its inline truncated indicator and retry button
- [x] 5.5 Show release notes in `ReleaseNotesDialog`: one-shot `update-release-notes` invoke → `UpdateService.getReleaseNotes` fetches the GitHub release body (public API, no token, timeout constant); plain-text rendering with preserved whitespace, loading/error states, and a "View on GitHub" escape hatch

## 6. Verification

- [x] 6.1 `npm run lint` and `npm run tsc` pass
- [x] 6.2 Development-mode check from `npm start`: status bar update segment silent, button reports updates unavailable, no update network activity
- [ ] 6.3 Linux end-to-end rehearsal: publish a test tag, install the deb build, publish the next test tag, and verify the full flow (startup check → status bar → download progress → pkexec prompt → relaunch on the new version), including declining the prompt keeps the app running and the completed-update announcement appears after relaunch with a working release-notes dialog
- [ ] 6.4 Windows end-to-end rehearsal: install the NSIS build from a test tag, publish the next test tag, and verify silent per-user update with no admin prompt, relaunch on the new version, and the completed-update announcement with a working release-notes dialog after relaunch