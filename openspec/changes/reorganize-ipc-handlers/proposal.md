# Proposal: Reorganize IPC Handlers

## Why

`src/main.ts` has grown to ~330 lines, with roughly 230 lines of IPC registration
boilerplate (`ipcMain.on` → `await service.x()` → `event.reply("<channel>-success")`)
mixed in with window creation, app lifecycle, and startup concerns. Per AGENTS.md, new
IPC methods are added regularly, so the crowding will keep growing. Splitting handlers
into per-feature modules and factoring out the reply boilerplate makes both adding a new
IPC method and reviewing existing ones straightforward.

## What Changes

- Extract all `ipcMain` registrations from `src/main.ts` into a new `src/backend/ipc/`
  folder, one file per feature area: `app-ipc.ts`, `game-ipc.ts` (includes the single
  IGDB handler), `settings-ipc.ts`, `steam-ipc.ts`, `ai-ipc.ts`, plus an `index.ts`
  exposing a single `registerIpcHandlers(...)` entry point.
- Add a small registration helper that encapsulates the repeated pattern: invoke a
  service method, reply on `<channel>-success`, catch errors and reply on
  `<channel>-error` with `{ error: message }`, and guard against replying to a destroyed
  sender (replacing the current ad-hoc `replyToSender` and per-handler try/catch blocks).
- `src/main.ts` keeps: Squirrel startup handling, userData path pinning, theme/window
  creation, app lifecycle events, and service instantiation — then calls
  `registerIpcHandlers(...)` once.
- No changes to IPC channel names, request/response payloads, `src/preload.ts`, or any
  renderer code. Pure refactor; observable behavior is identical.

## Capabilities

### New Capabilities

None — this is a pure structural refactor with no behavior change.

### Modified Capabilities

None.

This change sets `skip_specs: true` in `.openspec.yaml` because no spec-level behavior
changes; specs describe behavior, and no behavior is altered.

## Impact

- **Code**: `src/main.ts` shrinks to lifecycle/startup/window code plus one registration
  call; seven new files under `src/backend/ipc/` (plus `src/backend/types/ipc.ts`).
- **Unaffected**: `src/preload.ts`, `src/client/**`, IPC channel constants, DTOs,
  services. No database, migration, or packaging changes.
- **Verification**: `npm run lint`, `npm run tsc`, and a manual smoke test in the running
  app (games list, settings upsert/theme switch, Steam import, AI model flow) since no
  test framework exists.