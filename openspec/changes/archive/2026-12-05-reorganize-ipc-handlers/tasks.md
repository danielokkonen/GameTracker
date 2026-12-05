# Tasks: Reorganize IPC Handlers

## 1. Foundation

- [x] 1.1 Create `src/backend/types/ipc.ts` with the `IpcDependencies` interface (five services + `applyThemeSource`)
- [x] 1.2 Create `src/backend/ipc/ipc-handler.ts` with the `registerSenderHandler` helper (derives `-success`/`-error` channels, `{ error: message }` normalization, destroyed-sender guard) and the exported `replyToSender`

## 2. Feature Modules

- [x] 2.1 Create `src/backend/ipc/app-ipc.ts`: move the three `ipcMain.handle` invoke handlers (`dark-mode`, `get-app-version`, `is-encryption-available`) and `open-database-folder`
- [x] 2.2 Create `src/backend/ipc/game-ipc.ts`: move `list-games`, `get-game`, `create-game`, `update-game`, `delete-game`, `delete-all-games`, `dashboard`, `adddetails-game`, `import-games` (hand-written, outside the helper), and `igdb-get-game`
- [x] 2.3 Create `src/backend/ipc/settings-ipc.ts`: move `get-settings`, `upsert-settings` (calls injected `applyThemeSource`), `clear-tokens`
- [x] 2.4 Create `src/backend/ipc/steam-ipc.ts`: move `get-steam-games` and `import-steam-games` (hand-written aggregate result, outside the helper)
- [x] 2.5 Create `src/backend/ipc/ai-ipc.ts`: move all ten `ai-*` handlers; keep `ai-model-download` hand-written (progress channel + `DownloadCancelledError` → `-cancelled`), `ai-model-download-cancel` and `ai-insight-dismiss` as plain registrations
- [x] 2.6 Create `src/backend/ipc/index.ts` exposing `registerIpcHandlers(deps)` that calls each feature module's registration function

## 3. Rewire main.ts

- [x] 3.1 Remove all `ipcMain` registrations and the local `replyToSender` from `src/main.ts`; construct services as today, then call `registerIpcHandlers(...)` once after service creation
- [x] 3.2 Verify every channel from the original `main.ts` still has exactly one registration: diff `grep -o 'ipcMain\.\(on\|handle\)("[^"]*"' src/main.ts` against the same grep across `src/backend/ipc/` — 29 handlers expected (3 `handle` + 26 `on`; helper-registered channels appear as `registerSenderHandler("...")`)

## 4. Verification

- [x] 4.1 Run `npm run lint` and `npm run tsc` — both must pass
- [x] 4.2 Launch the app (`npm start`) and smoke-test: games list/CRUD, dashboard, CSV import, settings save with theme switch, clear tokens, open database folder, Steam import, AI status/insight/model download-cancel-reveal