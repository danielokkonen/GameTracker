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
