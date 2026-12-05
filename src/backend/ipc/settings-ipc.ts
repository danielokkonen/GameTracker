import SettingsDto from "../dtos/settings";
import { IpcDependencies } from "../types/ipc";
import { registerSenderHandler } from "./ipc-handler";

export const registerSettingsIpcHandlers = ({ settingService, applyThemeSource }: IpcDependencies): void => {
  registerSenderHandler("get-settings", () => settingService.get());

  registerSenderHandler("upsert-settings", async (payload: SettingsDto) => {
    await settingService.upsert(payload);
    applyThemeSource(payload.darkMode);
  });

  registerSenderHandler("clear-tokens", async () => {
    await settingService.clearTokens();
  });
};