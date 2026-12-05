export type UpdateStatus =
  | "disabled"
  | "idle"
  | "checking"
  | "available"
  | "downloading"
  | "ready"
  | "installing"
  | "error"
  | "updated";

export interface UpdateStateDto {
  status: UpdateStatus;
  version?: string;
  progress?: number;
  error?: string;
  // Identifies a single error occurrence so consumers can tell a new failure apart
  // from a rebroadcast of the previous one.
  errorAt?: string;
  releaseNotesUrl?: string;
}

// Result of the one-shot release-notes query. The IPC handler converts service failures into
// the `error` field instead of rejecting: Electron wraps thrown errors with
// "Error invoking remote method …", which would leak into user-facing text.
export interface ReleaseNotesResultDto {
  notes?: string;
  error?: string;
}
