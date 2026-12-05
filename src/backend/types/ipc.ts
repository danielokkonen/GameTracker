import GameService from "../services/game-service";
import { IgdbService } from "../services/igdb-service";
import SettingsService from "../services/settings-service";
import SteamService from "../services/steam-service";
import AiService from "../services/ai-service";
import UpdateService from "../services/update-service";

export interface IpcDependencies {
  gameService: GameService;
  igdbService: IgdbService;
  settingService: SettingsService;
  steamService: SteamService;
  aiService: AiService;
  updateService: UpdateService;
  applyThemeSource: (darkMode?: boolean | null) => void;
}