import { IpcDependencies } from "../types/ipc";
import { registerAiIpcHandlers } from "./ai-ipc";
import { registerAppIpcHandlers } from "./app-ipc";
import { registerGameIpcHandlers } from "./game-ipc";
import { registerSettingsIpcHandlers } from "./settings-ipc";
import { registerSteamIpcHandlers } from "./steam-ipc";

export const registerIpcHandlers = (deps: IpcDependencies): void => {
  registerAppIpcHandlers();
  registerGameIpcHandlers(deps);
  registerSettingsIpcHandlers(deps);
  registerSteamIpcHandlers(deps);
  registerAiIpcHandlers(deps);
};