export {};

declare global {
  interface Window {
    electronApi: ElectronApi;
    appService: AppService;
    gameService: GameService;
    igdbService: IgdbService;
    settingsService: SettingsService;
    aiService: AiService;
    updateService: UpdateService;
  }
}
