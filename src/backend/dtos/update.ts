export type UpdateStatus =
  | "disabled"
  | "idle"
  | "checking"
  | "available"
  | "downloading"
  | "ready"
  | "installing"
  | "error";

export interface UpdateStateDto {
  status: UpdateStatus;
  version?: string;
  progress?: number;
  error?: string;
  errorAt?: string;
  releaseNotesUrl?: string;
}

// The IPC handler converts service failures into the `error` field instead of rejecting: Electron
// wraps thrown errors with "Error invoking remote method …", which would leak into user-facing text.
export interface ReleaseNotesResultDto {
  notes?: string;
  error?: string;
}
