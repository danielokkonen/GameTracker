import { app, BrowserWindow } from "electron";
import { AppUpdater, DebUpdater, NsisUpdater } from "electron-updater";
import type { UpdateStateDto } from "../dtos/update";
import {
  UPDATE_FEED_OWNER,
  UPDATE_FEED_REPO,
  UPDATE_RELEASE_NOTES_TIMEOUT_MS,
  UPDATE_RELEASE_TAG_URL,
} from "../constants/updater";

const createUpdater = (): AppUpdater | null => {
  // The class is chosen explicitly: electron-updater's auto-selection looks for a `package-type` file that
  // electron-builder writes but Forge's makers do not.
  if (process.platform === "win32") {
    return new NsisUpdater(null);
  }
  if (process.platform === "linux") {
    return new DebUpdater(null);
  }
  return null;
};

export default class UpdateService {
  private updater: AppUpdater | null = null;
  private state: UpdateStateDto = { status: "disabled" };
  private lastCheckWasManual = false;

  constructor() {
    if (!app.isPackaged) {
      return;
    }

    this.updater = createUpdater();
    if (!this.updater) {
      return;
    }

    this.updater.autoDownload = false;
    this.updater.setFeedURL({ provider: "github", owner: UPDATE_FEED_OWNER, repo: UPDATE_FEED_REPO });
    this.registerUpdaterEvents();
  }

  // Runs once the window is ready. Development builds (no updater) never touch the network.
  start = async (): Promise<void> => {
    if (!this.updater) {
      return;
    }

    try {
      await this.updater.checkForUpdates();
    } catch {
      // A failed startup check stays silent; the error handler has already reset the state.
    }
  };

  getCurrentState = (): UpdateStateDto => this.state;

  // Release notes are not part of electron-updater's UpdateInfo, so the announcement fetches the
  // published GitHub release body for the version on demand.
  getReleaseNotes = async (version: string): Promise<string> => {
    const url = `https://api.github.com/repos/${UPDATE_FEED_OWNER}/${UPDATE_FEED_REPO}/releases/tags/${encodeURIComponent(version)}`;
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { Accept: "application/vnd.github+json" },
        signal: AbortSignal.timeout(UPDATE_RELEASE_NOTES_TIMEOUT_MS),
      });
    } catch {
      throw new Error("Could not reach GitHub — check the connection and try again");
    }

    if (!response.ok) {
      throw new Error(
        response.status === 404
          ? `No release found for version ${version}`
          : `GitHub API request failed with status ${response.status}`
      );
    }

    const release = (await response.json()) as { body?: string | null };
    return release.body ?? "";
  };

  check = async (): Promise<UpdateStateDto> => {
    if (!this.updater) {
      throw new Error("Update handling is disabled in development builds");
    }

    this.lastCheckWasManual = true;
    try {
      await this.updater.checkForUpdates();
    } finally {
      this.lastCheckWasManual = false;
    }

    return this.state;
  };

  download = async (): Promise<void> => {
    if (!this.updater) {
      return;
    }

    try {
      await this.updater.downloadUpdate();
    } catch (error: any) {
      this.setState({
        status: "error",
        error: error?.message ?? "Update download failed",
        errorAt: new Date().toISOString(),
      });
    }
  };

  install = (): void => {
    if (!this.updater || this.state.status !== "ready") {
      return;
    }

    this.setState({ status: "installing" });
    this.updater.quitAndInstall();
  };

  // Called after a window finishes loading so it always has the current state, even if transitions
  // happened before the renderer subscribed.
  resendState = (): void => {
    this.broadcast(this.state);
  };

  private registerUpdaterEvents = (): void => {
    this.updater?.on("checking-for-update", () => {
      this.setState({ status: "checking" });
    });

    this.updater?.on("update-available", (info) => {
      this.setState({
        status: "available",
        version: info.version,
        releaseNotesUrl: this.buildReleaseNotesUrl(info.version),
      });
    });

    this.updater?.on("update-not-available", () => {
      this.setState({ status: "idle" });
    });

    // Version and notes URL ride along: each progress event replaces the whole state object, and
    // the update dialog needs both for its title and escape hatch while the download runs.
    this.updater?.on("download-progress", (info) => {
      this.setState({
        status: "downloading",
        progress: Math.round(info.percent),
        version: this.state.version,
        releaseNotesUrl: this.state.releaseNotesUrl,
      });
    });

    this.updater?.on("update-downloaded", (info) => {
      this.setState({
        status: "ready",
        version: info.version,
        releaseNotesUrl: this.buildReleaseNotesUrl(info.version),
      });
    });

    this.updater?.on("error", (error) => {
      const isUserDriven = this.lastCheckWasManual || this.state.status === "downloading" || this.state.status === "installing";
      if (isUserDriven) {
        this.setState({ status: "error", error: error.message, errorAt: new Date().toISOString() });
      } else if (this.state.status === "checking") {
        // A failed startup check must show no indication or error.
        this.setState({ status: "idle" });
      }
    });
  };

  private buildReleaseNotesUrl = (version: string): string => `${UPDATE_RELEASE_TAG_URL}/${version}`;

  private setState = (state: UpdateStateDto): void => {
    this.state = state;
    this.broadcast(state);
  };

  private broadcast = (state: UpdateStateDto): void => {
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()) {
        window.webContents.send("update-state", state);
      }
    }
  };
}
