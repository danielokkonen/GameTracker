import fs from "node:fs";
import path from "node:path";
import { app, BrowserWindow } from "electron";
import { AppUpdater, DebUpdater, NsisUpdater } from "electron-updater";
import type { UpdateStateDto } from "../dtos/update";
import {
  UPDATE_FEED_OWNER,
  UPDATE_FEED_REPO,
  UPDATE_RECORD_FILE_NAME,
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

const compareVersions = (a: string, b: string): number => {
  const aSegments = a.split(".");
  const bSegments = b.split(".");
  const length = Math.max(aSegments.length, bSegments.length);

  for (let i = 0; i < length; i++) {
    const aSegment = parseInt(aSegments[i] ?? "0", 10) || 0;
    const bSegment = parseInt(bSegments[i] ?? "0", 10) || 0;
    if (aSegment !== bSegment) {
      return aSegment - bSegment;
    }
  }

  return 0;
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

  // Runs once the window is ready: announces a completed update, then checks the feed silently.
  // Development builds (no updater) neither announce nor touch the network.
  start = async (): Promise<void> => {
    if (!this.updater) {
      return;
    }

    this.announceCompletedUpdate();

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
      // The completed-update announcement is sticky for the session, including through the
      // startup check that follows it.
      if (!this.isAnnouncingUpdate()) {
        this.setState({ status: "checking" });
      }
    });

    this.updater?.on("update-available", (info) => {
      this.setState({ status: "available", version: info.version });
    });

    this.updater?.on("update-not-available", () => {
      if (!this.isAnnouncingUpdate()) {
        this.setState({ status: "idle" });
      }
    });

    this.updater?.on("download-progress", (info) => {
      this.setState({ status: "downloading", progress: Math.round(info.percent) });
    });

    this.updater?.on("update-downloaded", (info) => {
      this.setState({ status: "ready", version: info.version });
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

  private announceCompletedUpdate = (): void => {
    const recordPath = this.getRecordFilePath();
    const currentVersion = app.getVersion();

    let lastInstalledVersion: string | null = null;
    try {
      const record = JSON.parse(fs.readFileSync(recordPath, "utf8"));
      lastInstalledVersion = typeof record.lastInstalledVersion === "string" ? record.lastInstalledVersion : null;
    } catch {
      // First installed run or an unreadable record: nothing to announce.
    }

    if (lastInstalledVersion !== null && compareVersions(currentVersion, lastInstalledVersion) > 0) {
      this.setState({
        status: "updated",
        version: currentVersion,
        releaseNotesUrl: `${UPDATE_RELEASE_TAG_URL}/${currentVersion}`,
      });
    }

    this.persistInstalledVersion(currentVersion);
  };

  private persistInstalledVersion = (version: string): void => {
    try {
      fs.writeFileSync(this.getRecordFilePath(), JSON.stringify({ lastInstalledVersion: version }));
    } catch {
      // Losing the record only means a missed announcement on the next startup.
    }
  };

  private getRecordFilePath = (): string => path.join(app.getPath("userData"), UPDATE_RECORD_FILE_NAME);

  private isAnnouncingUpdate = (): boolean => this.state.status === "updated";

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
