import { useEffect, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from "@mui/material";
import Spinner from "../Spinner";
import type { ReleaseNotesResultDto } from "../../../../backend/dtos/update";

interface ReleaseNotesDialogProps {
  version: string | null;
  releaseNotesUrl?: string;
  onClose: () => void;
}

const ReleaseNotesDialog = ({ version, releaseNotesUrl, onClose }: ReleaseNotesDialogProps) => {
  const [notes, setNotes] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadedVersion, setLoadedVersion] = useState<string | null>(version);

  // Reset synchronously when the target version changes so the dialog never flashes the
  // empty-state text before the fetch's loading state takes over.
  if (version !== loadedVersion) {
    setLoadedVersion(version);
    setLoading(version !== null);
    setNotes(null);
    setError(null);
  }

  useEffect(() => {
    if (!version) {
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
          setError(result.error);
        } else {
          setNotes(result.notes ?? "");
        }
        setLoading(false);
      })
      .catch(() => {
        // The handler converts fetch failures into `error`; a rejection here means the IPC
        // call itself failed.
        if (isActive) {
          setError("Failed to load the release notes");
          setLoading(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, [version]);

  return (
    <Dialog open={version !== null} onClose={onClose}>
      <DialogTitle>Release notes{version ? ` — ${version}` : ""}</DialogTitle>
      <DialogContent>
        {error ? (
          <Typography variant="body2" color="error">
            {error}
          </Typography>
        ) : loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 2 }}>
            <Spinner />
          </Box>
        ) : notes ? (
          <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
            {notes}
          </Typography>
        ) : (
          <Typography variant="body2">No release notes were published for this version.</Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        {releaseNotesUrl ? (
          <Button href={releaseNotesUrl} target="_blank" rel="noopener noreferrer" variant="contained">
            View on GitHub
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
};

export default ReleaseNotesDialog;