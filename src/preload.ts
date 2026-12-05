// See the Electron documentation for details on how to use preload scripts:
// https://www.electronjs.org/docs/latest/tutorial/process-model#preload-scripts

import GameDto from "./backend/dtos/game";
import SettingsDto from "./backend/dtos/settings";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronApi", {
  ipcRenderer: {
    on: (
      channel: string,
      listener: (event: Electron.IpcRendererEvent, ...args: any[]) => void
    ) => ipcRenderer.on(channel, listener),
    off: (
      channel: string,
      listener: (event: Electron.IpcRendererEvent, ...args: any[]) => void
    ) => ipcRenderer.off(channel, listener),
    removeAllListeners: (channel: string) =>
      ipcRenderer.removeAllListeners(channel),
  },
  theme: {
    darkMode: () => ipcRenderer.invoke('dark-mode'),
  },
  encryption: {
    isAvailable: () => ipcRenderer.invoke('is-encryption-available'),
  }
});

contextBridge.exposeInMainWorld("appService", {
  getVersion: () => ipcRenderer.invoke("get-app-version"),
});

contextBridge.exposeInMainWorld("gameService", {
  list: () => ipcRenderer.send("list-games"),
  get: (id: number) => ipcRenderer.send("get-game", id),
  create: (entity: GameDto) => ipcRenderer.send("create-game", entity),
  update: (entity: GameDto) => ipcRenderer.send("update-game", entity),
  delete: (id: number) => ipcRenderer.send("delete-game", id),
  deleteAll: () => ipcRenderer.send("delete-all-games"),
  dashboard: () => ipcRenderer.send("dashboard"),
  import: (path: string) => ipcRenderer.send("import-games", path),
  addGameDetails: (id: number) => ipcRenderer.send("adddetails-game", id),
  getSteamGames: () => ipcRenderer.send("get-steam-games"),
  importSteamGames: (games: GameDto[]) => ipcRenderer.send("import-steam-games", games),
});

contextBridge.exposeInMainWorld("igdbService", {
  getGameDetails: (title: string) => ipcRenderer.send("igdb-get-game", title),
});

contextBridge.exposeInMainWorld("settingsService", {
  get: () => ipcRenderer.send("get-settings"),
  upsert: (entity: SettingsDto) => ipcRenderer.send("upsert-settings", entity),
  clearTokens: () => ipcRenderer.send("clear-tokens"),
  openDatabaseFolder: () => ipcRenderer.send("open-database-folder"),
});

contextBridge.exposeInMainWorld("aiService", {
  status: () => ipcRenderer.send("ai-status"),
  generateInsight: (force?: boolean) => ipcRenderer.send("ai-insight-generate", { force }),
  dismissInsight: () => ipcRenderer.send("ai-insight-dismiss"),
  listModels: () => ipcRenderer.send("ai-model-list"),
  download: (modelId: string) => ipcRenderer.send("ai-model-download", modelId),
  cancelDownload: (modelId: string) => ipcRenderer.send("ai-model-download-cancel", modelId),
  selectModel: (modelId: string) => ipcRenderer.send("ai-model-select", modelId),
  deleteModel: (modelId: string) => ipcRenderer.send("ai-model-delete", modelId),
  addCustomModel: (filePath?: string) => ipcRenderer.send("ai-model-add", filePath),
  revealModelFile: (modelId: string) => ipcRenderer.send("ai-model-reveal", modelId),
});

contextBridge.exposeInMainWorld("updateService", {
  check: () => ipcRenderer.send("update-check"),
  download: () => ipcRenderer.send("update-download"),
  install: () => ipcRenderer.send("update-install"),
  getState: () => ipcRenderer.invoke("update-get-state"),
  getReleaseNotes: (version: string) => ipcRenderer.invoke("update-release-notes", version),
});
