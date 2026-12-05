import GameService from "../services/game-service";
import { IgdbService } from "../services/igdb-service";
import SettingsService from "../services/settings-service";
import SteamService from "../services/steam-service";
import AiService from "../services/ai-service";

export interface IpcDependencies {
  gameService: GameService;
  igdbService: IgdbService;
  settingService: SettingsService;
  steamService: SteamService;
  aiService: AiService;
  applyThemeSource: (darkMode?: boolean | null) => void;
}