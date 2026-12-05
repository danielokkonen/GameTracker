import { ipcMain, shell } from "electron";
import { DownloadCancelledError } from "../services/model-manager";
import { IpcDependencies } from "../types/ipc";
import { registerSenderHandler, replyToSender } from "./ipc-handler";

const dialog = require("electron").dialog;

export const registerAiIpcHandlers = ({ aiService }: IpcDependencies): void => {
  registerSenderHandler("ai-status", () => aiService.getStatus());

  registerSenderHandler("ai-insight-generate", (data?: { force?: boolean }) =>
    aiService.generateInsight(data?.force ?? false)
  );

  ipcMain.on("ai-insight-dismiss", (event) => {
    aiService.dismissInsight();
    replyToSender(event, "ai-insight-dismiss-success");
  });

  registerSenderHandler("ai-model-list", () => aiService.listModels());

  // Progress channel and dedicated -cancelled reply don't fit the helper; kept hand-written.
  ipcMain.on("ai-model-download", async (event, modelId: string) => {
    try {
      await aiService.download(modelId, (id, downloadedBytes, totalBytes) => {
        replyToSender(event, "ai-model-download-progress", { modelId: id, downloadedBytes, totalBytes });
      });
      replyToSender(event, "ai-model-download-success");
    } catch (error: any) {
      if (error instanceof DownloadCancelledError) {
        replyToSender(event, "ai-model-download-cancelled", { modelId });
      } else {
        replyToSender(event, "ai-model-download-error", { modelId, error: error.message });
      }
    }
  });

  ipcMain.on("ai-model-download-cancel", (event, modelId: string) => {
    aiService.cancelDownload(modelId);
    replyToSender(event, "ai-model-download-cancel-success");
  });

  registerSenderHandler("ai-model-select", (modelId: string) => aiService.selectModel(modelId));

  registerSenderHandler("ai-model-delete", (modelId: string) => aiService.deleteModel(modelId), (error, args) => ({ modelId: args[0], error: error.message }));

  // Cancelled file dialog must not reply; kept hand-written.
  ipcMain.on("ai-model-add", async (event, filePath?: string) => {
    try {
      let chosen = filePath;
      if (!chosen) {
        const result = await dialog.showOpenDialog({
          properties: ["openFile"],
          filters: [{ name: "GGUF model", extensions: ["gguf"] }],
        });
        chosen = result.filePaths[0];
        if (!chosen) {
          return;
        }
      }
      await aiService.addCustomModel(chosen);
      replyToSender(event, "ai-model-add-success");
    } catch (error: any) {
      replyToSender(event, "ai-model-add-error", { error: error.message });
    }
  });

  registerSenderHandler("ai-model-reveal", async (modelId: string) => {
    const filePath = await aiService.getModelFilePath(modelId);
    shell.showItemInFolder(filePath);
  });
};