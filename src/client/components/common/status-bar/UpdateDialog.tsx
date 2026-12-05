import { useEffect, useState } from "react";
import { Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from "@mui/material";
import Spinner from "../Spinner";
import type { ReleaseNotesResultDto, UpdateStateDto } from "../../../../backend/dtos/update";

interface UpdateDialogProps {
  open: boolean;
  state: UpdateStateDto;
  onClose: () => void;
}

const UpdateDialog = ({ open, state, onClose }: UpdateDialogProps) => {
  const [notes, setNotes] = useState<string | null>(null);
  const [notesError, setNotesError] = useState<string | null>(null);
  const [notesLoading, setNotesLoading] = useState(false);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [downloadStarted, setDownloadStarted] = useState(false);

  const version = state.version ?? null;
  const fetchKey = open && version ? version : null;

  // Reset synchronously when the fetch target changes so the dialog never flashes the
  // empty-state text before the loading state takes over.
  if (fetchKey !== loadedKey) {
    setLoadedKey(fetchKey);
    setNotesLoading(fetchKey !== null);
    setNotes(null);
    setNotesError(null);
  }

  useEffect(() => {
    if (!open || !version) {
      return;
    }

    let isActive = true;

    window.updateService
      .getReleaseNotes(version)
      .then((result: ReleaseNotesResultDto) => {
        if (!isActive) {
          return;
        }

        if (result.error) {
          setNotesError(result.error);
        } else {
          setNotes(result.notes ?? "");
        }
        setNotesLoading(false);
      })
      .catch(() => {
        // The handler converts fetch failures into `error`; a rejection here means the IPC
        // call itself failed.
        if (isActive) {
          setNotesError("Failed to load the release notes");
          setNotesLoading(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, [open, version]);

  // The transient "download starting" flag must not survive a close: a reopened dialog
  // reflects the real state again.
  useEffect(() => {
    if (!open) {
      setDownloadStarted(false);
    }
  }, [open]);

  // The Update click flips straight to a 0% progress display; real progress events take over
  // from the state once electron-updater reports the first one.
  const isDownloading = state.status === "downloading" || (downloadStarted && state.status === "available");
  const isReady = state.status === "ready";
  const canStartDownload = state.status === "available";

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogTitle>{version ? `Update to ${version}` : "Update"}</DialogTitle>
      <DialogContent>
        {notesLoading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 2 }}>
            <Spinner />
          </Box>
        ) : notesError ? (
          <Typography variant="body2" color="error">
            {notesError}
          </Typography>
        ) : notes ? (
          <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
            {notes}
          </Typography>
        ) : (
          <Typography variant="body2">No release notes were published for this version.</Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ justifyContent: "space-between" }}>
        {state.releaseNotesUrl ? (
          <Button href={state.releaseNotesUrl} target="_blank" rel="noopener noreferrer">
            View on GitHub
          </Button>
        ) : (
          <span />
        )}
        <Box sx={{ display: "flex", gap: 1 }}>
          <Button onClick={onClose}>Dismiss</Button>
          {isReady ? (
            <Button variant="contained" onClick={() => window.updateService.install()}>
              Restart to update
            </Button>
          ) : isDownloading ? (
            <Button variant="contained" disabled startIcon={<CircularProgress size={16} color="inherit" />}>
              Downloading… {state.progress ?? 0}%
            </Button>
          ) : canStartDownload ? (
            <Button
              variant="contained"
              onClick={() => {
                setDownloadStarted(true);
                window.updateService.download();
              }}
            >
              Update
            </Button>
          ) : null}
        </Box>
      </DialogActions>
    </Dialog>
  );
};

export default UpdateDialog;
