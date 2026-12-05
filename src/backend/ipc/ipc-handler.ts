import { ipcMain } from "electron";

export const replyToSender = (event: Electron.IpcMainEvent, channel: string, payload?: unknown): void => {
  if (!event.sender.isDestroyed()) {
    event.reply(channel, payload);
  }
};

export const registerSenderHandler = <TPayload>(
  channel: string,
  run: (...args: any[]) => Promise<TPayload> | TPayload,
  buildErrorPayload?: (error: { message: string }, args: any[]) => unknown
): void => {
  ipcMain.on(channel, async (event, ...args) => {
    try {
      const payload = await run(...args);
      replyToSender(event, `${channel}-success`, payload);
    } catch (error: any) {
      const errorPayload = buildErrorPayload ? buildErrorPayload(error, args) : { error: error.message };
      replyToSender(event, `${channel}-error`, errorPayload);
    }
  });
};