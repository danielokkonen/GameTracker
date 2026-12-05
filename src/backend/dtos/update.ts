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

export interface ReleaseNotesResultDto {
  notes?: string;
  error?: string;
}
