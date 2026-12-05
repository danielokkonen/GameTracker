import { ipcMain } from "electron";
import GameDto from "../dtos/game";
import { IpcDependencies } from "../types/ipc";
import { registerSenderHandler, replyToSender } from "./ipc-handler";

export const registerSteamIpcHandlers = ({ gameService, steamService }: IpcDependencies): void => {
  registerSenderHandler("get-steam-games", async (): Promise<GameDto[]> => {
    return steamService.getOwnedGames();
  });

  // Aggregate result with per-item errors; kept hand-written outside the helper.
  ipcMain.on("import-steam-games", async (event, games: GameDto[]) => {
    if (!Array.isArray(games)) {
      replyToSender(event, "import-steam-games-success", { imported: 0, skipped: 0, errors: ["Invalid payload: games must be an array"] });
      return;
    }

    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const game of games) {
      try {
        await gameService.create(game);
        imported++;
      } catch (error: any) {
        if (error.message === "DUPLICATE") {
          skipped++;
        } else {
          errors.push(`${game.name}: ${error.message || "Unknown error"}`);
        }
      }

      await new Promise((resolve) => setImmediate(resolve));
    }

    replyToSender(event, "import-steam-games-success", { imported, skipped, errors });
  });
};