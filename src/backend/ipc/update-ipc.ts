import { ipcMain } from "electron";
import { IpcDependencies } from "../types/ipc";
import { registerSenderHandler } from "./ipc-handler";
import type { ReleaseNotesResultDto } from "../dtos/update";

export const registerUpdateIpcHandlers = ({ updateService }: IpcDependencies): void => {
  // One-shot state query for late-mounting consumers (the broadcasts only reach live subscribers).
  ipcMain.handle("update-get-state", () => updateService.getCurrentState());

  ipcMain.handle("update-release-notes", async (_event, version: string): Promise<ReleaseNotesResultDto> => {
    try {
      return { notes: await updateService.getReleaseNotes(version) };
    } catch (error: any) {
      return { error: error?.message ?? "Failed to load the release notes" };
    }
  });

  registerSenderHandler("update-check", () => updateService.check());

  ipcMain.on("update-download", () => {
    void updateService.download();
  });

  ipcMain.on("update-install", () => {
    updateService.install();
  });
};
