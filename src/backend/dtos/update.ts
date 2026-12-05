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
  releaseNotesUrl?: string;
}
