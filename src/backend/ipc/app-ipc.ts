import { app, ipcMain, nativeTheme, shell } from "electron";
import { Database } from "../database/database";
import EncryptionService from "../services/encryption-service";
import { registerSenderHandler } from "./ipc-handler";

export const registerAppIpcHandlers = (): void => {
  ipcMain.handle("dark-mode", () => {
    return nativeTheme.shouldUseDarkColors;
  });

  ipcMain.handle("get-app-version", () => {
    return app.getVersion();
  });

  ipcMain.handle("is-encryption-available", () => {
    const encryptionService = new EncryptionService();
    return encryptionService.isEncryptionAvailable;
  });

  registerSenderHandler("open-database-folder", async () => {
    const error = await shell.openPath(Database.getDbFolder());
    if (error) {
      throw new Error(error);
    }
  });
};