import { ipcMain } from "electron";
import GameDto from "../dtos/game";
import { IpcDependencies } from "../types/ipc";
import { registerSenderHandler, replyToSender } from "./ipc-handler";

const dialog = require("electron").dialog;

export const registerGameIpcHandlers = ({ gameService, igdbService }: IpcDependencies): void => {
  registerSenderHandler("list-games", () => gameService.list());

  registerSenderHandler("get-game", (data: number) => gameService.get(data));

  registerSenderHandler("create-game", async (data: GameDto) => {
    await gameService.create(data);
  });

  registerSenderHandler("update-game", (data: GameDto) => gameService.update(data));

  registerSenderHandler("delete-game", async (data: number) => {
    await gameService.delete(data);
  });

  registerSenderHandler("delete-all-games", async () => {
    await gameService.deleteAll();
  });

  registerSenderHandler("dashboard", () => gameService.dashboard());

  registerSenderHandler("adddetails-game", async (id: number) => {
    const game = await gameService.get(id);
    const gameDetails = await igdbService.getGameDetails(game.name);
    await gameService.addGameDetails(
      id,
      gameDetails.filter((r) => !!r.cover)[0]
    );
    return id;
  });

  // Dialog-driven chain kept as-is; a cancelled dialog rejects the chain, matching current behavior.
  ipcMain.on("import-games", async (event) => {
    dialog
      .showOpenDialog({
        properties: ["openFile"],
        filters: [{ name: "", extensions: ["csv"] }],
      })
      .then((value: Electron.OpenDialogReturnValue) => {
        const path = value.filePaths[0];
        if (!path) {
          throw new Error("Parameter path cannot be empty");
        }
        return gameService.import(path);
      })
      .then(() => replyToSender(event, "import-games-success"));
  });

  registerSenderHandler("igdb-get-game", (title: string) => igdbService.getGameDetails(title));
};