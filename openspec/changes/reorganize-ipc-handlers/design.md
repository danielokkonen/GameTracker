# Design: Reorganize IPC Handlers

## Context

See proposal.md — Why. All IPC registration currently lives inline in `src/main.ts`
(~230 of ~330 lines). Services (`GameService`, `IgdbService`, `SettingsService`,
`SteamService`, `AiService`) are instantiated in `main.ts` and closed over by handlers.
The renderer communicates exclusively through `src/preload.ts` bridges and listens on the
channel names defined in `src/client/constants/channels.ts`.

## Goals / Non-Goals

**Goals:**
- One registration function (`registerIpcHandlers`) that `main.ts` calls once.
- Per-feature files under `src/backend/ipc/` with a shared helper that absorbs the
  reply/try-catch boilerplate, so adding an IPC method is a one-line registration plus
  a service call.
- Byte-identical IPC contract: same channels, same payloads, same timing.

**Non-Goals:**
- No changes to `preload.ts`, renderer code, or `src/client/constants/channels.ts`.
- No shared channel-constants module for main/preload (crossing the client/backend
  boundary is a separate refactor).
- No migration of the three `ipcMain.handle` invoke channels to the event pattern.

## Decisions

### 1. File layout — one file per feature, single entry point

```
src/backend/ipc/
  index.ts        // registerIpcHandlers(deps): calls each register* function
  ipc-handler.ts  // registration helper + exported replyToSender
  app-ipc.ts      // dark-mode, get-app-version, is-encryption-available, open-database-folder
  game-ipc.ts     // game CRUD, dashboard, adddetails-game, import-games, igdb-get-game
  settings-ipc.ts // get-settings, upsert-settings, clear-tokens
  steam-ipc.ts    // get-steam-games, import-steam-games
  ai-ipc.ts       // all ten ai-* handlers
```

`igdb-get-game` is a single handler sharing `GameService` with game IPC, so it folds into
`game-ipc.ts` rather than earning its own file.

Alternative considered: one `ipc-handlers.ts` with sections. Rejected — the file would
still be ~300 lines, defeating the purpose.

### 2. Dependency injection via an explicit bundle

Service construction stays in `main.ts` (they are needed there for `createWindow`'s theme
read anyway). `main.ts` passes one bundle into `registerIpcHandlers`:

```ts
interface IpcDependencies {
  gameService: GameService;
  igdbService: IgdbService;
  settingService: SettingsService;
  steamService: SteamService;
  aiService: AiService;
  applyThemeSource: (darkMode?: boolean | null) => void;
}
```

The interface lives in `src/backend/types/ipc.ts` because multiple modules use it
(AGENTS.md: cross-module types go in `src/backend/types/`). `applyThemeSource` is
injected because `upsert-settings` must re-apply the OS theme after a settings write —
moving it into a service would broaden the refactor beyond IPC.

Alternative considered: each `register*` function constructs its own services. Rejected —
duplicates instances already used by window creation and hides dependencies.

### 3. Registration helper in `ipc-handler.ts`

The dominant pattern is: `ipcMain.on(channel, async (event, ...args) => { try { reply(event,
"<channel>-success", await service.method(...args)) } catch (e) { reply(event,
"<channel>-error", { error: e.message }) } })` — plus the existing destroyed-sender guard.
The helper wraps exactly that:

```ts
const registerSenderHandler = <TPayload>(
  channel: string,
  run: (event: Electron.IpcMainEvent, ...args: any[]) => Promise<TPayload> | TPayload
): void
```

It derives `<channel>-success` / `<channel>-error` from the base channel, guards
`event.sender.isDestroyed()`, and normalizes thrown values to `{ error: message }`.
`replyToSender` stays exported for handlers that don't fit the pattern.

**Deviation to note:** a few handlers currently have no `-error` reply (e.g. `list-games`,
`get-settings`, `ai-insight-dismiss`) and their renderer never subscribes to one; today a
service rejection there becomes an unhandled rejection in the main process. Under the
helper they will reply to a `<channel>-error` channel nobody listens to. Renderer-observable
behavior is unchanged; the main process no longer leaks unhandled rejections. This is
accepted as a strict improvement, not a contract change (no new channel needs to be
added to `channels.ts`).

Alternative considered: opt-out flag on the helper for handlers without error channels.
Rejected — two registration paths for cosmetic purity.

### 4. Handlers that keep hand-written bodies

Three handlers do not fit the helper and keep explicit `ipcMain.on` bodies using the
exported `replyToSender`, moved as-is into their feature file:

- `ai-model-download`: emits a progress channel from a callback and maps
  `DownloadCancelledError` to a dedicated `-cancelled` reply.
- `import-games`: dialog-driven promise chain whose cancelled-dialog `throw` currently
  produces an unhandled rejection; moved as-is, outside the helper, preserving behavior.
- `import-steam-games`: aggregate `{ imported, skipped, errors }` result with per-item
  error collection, not a single error message.

The three `ipcMain.handle` invoke handlers (`dark-mode`, `get-app-version`,
`is-encryption-available`) move verbatim into `app-ipc.ts` without the helper — they use
the invoke protocol, not the reply pattern.

### 5. No other cleanup

Channel string literals, the `require("electron").dialog` import quirk, and the
`any`-typed catch parameters are left as they are. Renames and lint-cleanups would inflate
the diff of a mechanical refactor; they can ride along with future feature work.

## Risks / Trade-offs

- [A channel is missed or its payload subtly changed during extraction] → The task list
  includes an explicit channel-by-channel checklist derived from `main.ts`, and
  verification requires launching the app and exercising each feature area.
- [Handler behavior drifts via the helper (e.g. error shape differs from `{ error }`)] →
  Helper normalizes to exactly `{ error: message }`, matching every existing `-error`
  reply; Steam import's aggregate payload stays hand-written.
- [Bundle interface churns as features are added] → Acceptable; adding a field to
  `IpcDependencies` is cheaper than the current scattered `ipcMain.on` calls.
- [`settingService` used by both `main.ts` (window theme) and IPC] → Single instance
  constructed in `main.ts` and injected; no duplicate construction.