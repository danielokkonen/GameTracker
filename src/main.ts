import { app, BrowserWindow, nativeTheme, shell } from "electron";
import path from "path";
import GameService from "./backend/services/game-service";
import { IgdbService } from "./backend/services/igdb-service";
import SettingsService from "./backend/services/settings-service";
import SteamService from "./backend/services/steam-service";
import AiService from "./backend/services/ai-service";
import SquirrelStartupService from "./backend/services/squirrel-startup-service";
import UpdateService from "./backend/services/update-service";
import { registerIpcHandlers } from "./backend/ipc";

const squirrelStartupService = new SquirrelStartupService();

// The installer drives the app through Squirrel events to create/remove shortcuts and waits for it to exit,
// so this has to terminate the process before any window, database or IPC setup runs.
const squirrelExitCode = squirrelStartupService.handleStartupEvent();
if (squirrelExitCode !== undefined) {
  process.exit(squirrelExitCode);
}

// Electron derives userData from productName ("Game Tracker"), which would move the folder of existing
// installs (and the DB with it on Linux/macOS) on upgrade, so pin the pre-rename path for every platform.
const USER_DATA_DIR_NAME = "game-tracker";
app.setPath("userData", path.join(app.getPath("appData"), USER_DATA_DIR_NAME));

const DARK_WINDOW_BACKGROUND = "#121212";
const LIGHT_WINDOW_BACKGROUND = "#FFFFFF";

const applyThemeSource = (darkMode?: boolean | null) => {
  if (darkMode === null || darkMode === undefined) {
    return;
  }
  nativeTheme.themeSource = darkMode ? "dark" : "light";
  for (const win of BrowserWindow.getAllWindows()) {
    win.setBackgroundColor(darkMode ? DARK_WINDOW_BACKGROUND : LIGHT_WINDOW_BACKGROUND);
  }
};

const createWindow = async () => {
  try {
    applyThemeSource((await settingService.get())?.darkMode);
  } catch {
    // A broken Settings row must never block the window; fall back to the system theme.
  }

  // Create the browser window.
  const mainWindow = new BrowserWindow({
    show: false,
    width: 1400,
    height: 900,
    backgroundColor: nativeTheme.shouldUseDarkColors ? DARK_WINDOW_BACKGROUND : LIGHT_WINDOW_BACKGROUND,
    // Only used on Windows and X11; Wayland compositors take the icon from the desktop entry instead.
    icon: path.join(__dirname, "..", "..", "assets", "icons", "256x256.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
    },
    autoHideMenuBar: true,
  });

  // and load the index.html of the app.
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`)
    );
  }

  // Open the DevTools.
  // mainWindow.webContents.openDevTools();

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://") || url.startsWith("http://")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  // Keeps the renderer on the document that carries our CSP meta tag; hash-router
  // navigations share the same base URL and stay allowed.
  mainWindow.webContents.on("will-navigate", (event, url) => {
    const [targetBase] = url.split("#");
    const [currentBase] = mainWindow.webContents.getURL().split("#");
    if (targetBase !== currentBase) {
      event.preventDefault();
    }
  });

  mainWindow.webContents.on("did-finish-load", () => {
    updateService.resendState();
  });

  mainWindow.once("ready-to-show", () => {
    void updateService.start();
    setTimeout(() => {
      mainWindow.show();
    }, 100);
  });
};

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.on("ready", createWindow);

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

const gameService = new GameService();
const igdbService = new IgdbService();
const settingService = new SettingsService();
const steamService = new SteamService(settingService);
const aiService = new AiService();
const updateService = new UpdateService();

registerIpcHandlers({
  gameService,
  igdbService,
  settingService,
  steamService,
  aiService,
  updateService,
  applyThemeSource,
});
