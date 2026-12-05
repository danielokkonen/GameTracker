import { ipcMain } from "electron";
import { IpcDependencies } from "../types/ipc";
import { registerSenderHandler } from "./ipc-handler";

export const registerUpdateIpcHandlers = ({ updateService }: IpcDependencies): void => {
  // One-shot state query for late-mounting consumers (the broadcasts only reach live subscribers).
  ipcMain.handle("update-get-state", () => updateService.getCurrentState());

  // Replies with the resulting state snapshot so the Settings UI can tell "up to date" from other outcomes;
  // download and install progress reach the UI through the `update-state` broadcast instead.
  registerSenderHandler("update-check", () => updateService.check());

  ipcMain.on("update-download", () => {
    void updateService.download();
  });

  ipcMain.on("update-install", () => {
    updateService.install();
  });
};
