# Tasks: Installer and Auto-Update

## 1. Packaging Foundation

- [x] 1.1 Update `package.json`: add `electron-updater` (dependencies) and `electron-forge-maker-nsis` (devDependencies); remove `@electron-forge/maker-squirrel`; remove the `electron-winstaller` entry from `allowScripts`; add the `repository` field (`danielokkonen/GameTracker`)
- [x] 1.2 Swap the win32 maker in `forge.config.ts` from `MakerSquirrel` to `electron-forge-maker-nsis` with an explicit deterministic `artifactName` and `setupIcon` pointing at `assets/icon.ico`
- [x] 1.3 Risk gate: run a trial CI build of the win32 target and confirm the NSIS maker works under Forge 8; if it fails, apply the documented fallbacks (design decision 1) and record the outcome here

## 2. Packaging Correctness

- [x] 2.1 Generalize the module-whitelist traversal in `forge.config.ts` so it seeds from both `node-llama-cpp` and `electron-updater` (transitive walk unchanged)
- [x] 2.2 Verify a local `npm run package` build: `electron-updater` and its closure are present in the packaged `node_modules`, the llama closure is intact, build-only llama paths (`gitRelease.bundle`, `localBuilds`, etc.) remain excluded, and the app runs from the packaged output

## 3. Update Manifests and CI

- [x] 3.1 Create `scripts/generate-update-manifests.mjs`: emits `latest.yml` / `latest-linux.yml` (version from package.json, asset file name as `url`, base64 sha512, size, releaseDate) for a given platform's built installer
- [x] 3.2 Rework `.github/workflows/release.yml`: explicit per-platform artifact collection (NSIS exe / deb), manifest generation step in each build job, release job attaches both installers and both manifests to the single tag release
- [x] 3.3 Validate the generator against real build artifacts and confirm the emitted manifests match the schema electron-updater expects for its github provider

## 4. Update Backend

- [x] 4.1 Add `src/backend/dtos/update.ts` with `UpdateStateDto` (`status`, `version?`, `progress?`, `error?`, `releaseNotesUrl?`) and the status union (`disabled | idle | checking | available | downloading | ready | installing | error`; the originally added `updated` member was removed by the 2026-12-05 UX revision — see 5.6)
- [x] 4.2 Implement `src/backend/services/update-service.ts`: explicit `NsisUpdater`/`DebUpdater` selection by platform, `setFeedURL` github provider (danielokkonen/GameTracker), `app.isPackaged` guard reporting `disabled`, event-to-state mapping with `update-state` broadcast, automatic check on window ready, `check`/`download`/`install` methods, `errorAt`-stamped error states, and `version`/`releaseNotesUrl` carried through `available`/`downloading`/`ready` so the update dialog stays coherent across progress events (the original last-run-version persistence and `updated` announcement were removed by the 2026-12-05 UX revision — see 5.6)
- [x] 4.3 Add update channels to `src/client/constants/channels.ts` (`update-check`, `update-download`, `update-install`, `update-check-success`, `update-check-error`, `update-release-notes`, `update-state`) and register handlers in `src/main.ts`
- [x] 4.4 Expose the `window.updateService` bridge in `src/preload.ts` and add its types to `src/types/services.d.ts`

## 5. Update UI

- [x] 5.1 Create `UpdateStatusItem` in `src/client/components/common/status-bar/`: renders a single green "Update … available" affordance (click → update dialog) and nothing otherwise; mounts the error dialog (auto-opens once per `errorAt`, force-closes the update dialog) and the update dialog; subscribes via `useIpcRendererCallback` on `update-state` (affordance state set extended by 5.7; dialog ownership and the subscription later moved to `UpdateProvider` — see 5.8)
- [x] 5.2 Render `UpdateStatusItem` in the right-hand region of `StatusBar` in `BaseLayout` (immediately left of `AppVersionItem`)
- [x] 5.3 Add a non-form "Check for updates" button to `GeneralSettingsPanel`: disabled while a download/install is in progress; reports the outcome via `SnackbarContext` (up to date / update available / failed / unavailable in development builds) — the "update available" outcome later changed to opening the update dialog directly; see 5.8
- [x] 5.4 Show update failures in full in `UpdateErrorDialog`, opened once per error occurrence (keyed by `errorAt` on `UpdateStateDto`) with close/retry actions; the segment itself renders no failure content
- [x] 5.5 Show the update flow in `UpdateDialog`: one-shot `update-release-notes` invoke → `UpdateService.getReleaseNotes` fetches the GitHub release body (public API, no token, timeout constant); markdown rendering via `react-markdown` (React elements, no `dangerouslySetInnerHTML`; links open in the system browser through `target="_blank"` + the window-open handler) with a small theme-consistent sx block, loading/error/empty states, and a "View on GitHub" escape hatch; Update/Dismiss actions, instant 0% → live download progress, and a restart affordance once ready
- [x] 5.6 Remove the post-update announcement per the 2026-12-05 UX revision: `announceCompletedUpdate` and the update-record persistence, the `updated` state, `compareVersions`, and `UPDATE_RECORD_FILE_NAME` are gone; the bar keeps only the update affordance and the dialogs
- [x] 5.7 Extend the affordance's persistence per user confirmation (2026-12-05): it stays rendered in `installing` and `error` too — every state where the update has not been applied — and disappears only when no update is pending or after a successful restart; from the `error` state reopening the update dialog shows the failure message with the Update action acting as retry (the error dialog's Retry remains)
- [x] 5.8 Per the 2026-12-06 UX revision: lift the `update-state` subscription and both dialogs out of `UpdateStatusItem`/`GeneralSettingsPanel` into a new `UpdateProvider`/`UpdateContext` (mounted in `BaseLayout` inside the `ThemeProvider` so the dialogs keep the app theme; `UpdateStatusItem` renders only the affordance), move `UpdateDialog`/`UpdateErrorDialog` to `src/client/components/common/update/`, and make a manual check that finds an update open the update dialog directly instead of the snackbar (up-to-date/failed/dev results keep the snackbar); the settings panel reads the state from the shared context instead of its own subscription
- [x] 5.9 Per the 2026-12-06 follow-up: the `checking` transition preserves `version`/`releaseNotesUrl` (a failed re-check no longer silently drops a known update), the bar affordance stays visible during a re-check of a known update instead of hiding until the result lands, and the Settings "Check for updates" button shows a loading indicator with a "Checking…" label while a check is in progress
- [x] 5.10 Per the 2026-12-06 follow-up: prefetch release notes in the background when `update-available` arrives and fetch them (best-effort) before the manual `update-check-success` reply, so the update dialog opens with the notes already cached; the dialog's on-open fetch remains as the fallback for cache misses and prefetch failures
- [x] 5.11 Per third-party review: share a single in-flight release-notes request per version (the cache only dedupes completed fetches), and reply to the manual check with a state snapshot taken before the best-effort notes fetch so a concurrent transition cannot leak into the reply

## 6. Verification

- [x] 6.1 `npm run lint` and `npm run tsc` pass
- [x] 6.2 Development-mode check from `npm start`: status bar update segment silent, button reports updates unavailable, no update network activity
- [x] 6.3 Linux end-to-end rehearsal: publish a test tag, install the deb build, publish the next test tag, and verify the full flow (startup check → status-bar affordance → update dialog with release notes → download progress → pkexec prompt → relaunch on the new version with no announcement and a silent bar), including declining the prompt keeps the app running and a manual check from Settings opening the update dialog directly
- [x] 6.4 Windows end-to-end rehearsal: install the NSIS build from a test tag, publish the next test tag, and verify silent per-user update with no admin prompt, relaunch on the new version (no announcement; bar silent), and the update dialog flow before and after, including a manual check from Settings opening the dialog directly