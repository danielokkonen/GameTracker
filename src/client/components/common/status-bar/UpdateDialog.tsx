import { useEffect, useState, type ComponentProps } from "react";
import { Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import ReactMarkdown from "react-markdown";
import Spinner from "../Spinner";
import type { ReleaseNotesResultDto, UpdateStateDto } from "../../../../backend/dtos/update";

// Release bodies are network content: render them through react-markdown (React elements, no
// dangerouslySetInnerHTML) and route links through target="_blank" so the main process's
// window-open handler forwards them to the system browser instead of navigating the app.
const MarkdownLink = ({ href, children }: ComponentProps<"a"> & { node?: unknown }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);

const markdownComponents = { a: MarkdownLink };

const releaseNotesSx = (theme: Theme) => ({
  fontSize: theme.typography.body2.fontSize,
  lineHeight: theme.typography.body2.lineHeight,
  "& h1, & h2, & h3, & h4": {
    fontWeight: theme.typography.fontWeightMedium,
    margin: "0.9em 0 0.4em",
  },
  "& h1": { fontSize: "1.25rem" },
  "& h2": { fontSize: "1.15rem" },
  "& h3": { fontSize: "1.05rem" },
  "& h4": { fontSize: "1rem" },
  "& p": { margin: "0.5em 0" },
  "& ul, & ol": { margin: "0.5em 0", paddingLeft: "1.5em" },
  "& li": { margin: "0.15em 0" },
  "& code": {
    fontFamily: "monospace",
    fontSize: "0.85em",
    padding: "0.1em 0.35em",
    borderRadius: theme.shape.borderRadius,
    backgroundColor: theme.palette.action.hover,
  },
  "& pre": {
    margin: "0.5em 0",
    padding: theme.spacing(1.5),
    borderRadius: theme.shape.borderRadius,
    backgroundColor: theme.palette.action.hover,
    overflowX: "auto",
    "& code": { padding: 0, backgroundColor: "transparent" },
  },
  "& blockquote": {
    margin: "0.5em 0",
    paddingLeft: theme.spacing(1.5),
    borderLeft: `3px solid ${theme.palette.divider}`,
    color: theme.palette.text.secondary,
  },
  "& a": {
    color: theme.palette.primary.main,
    "&:hover": { textDecoration: "underline" },
  },
  "& img": { maxWidth: "100%" },
  "& hr": { border: "none", borderTop: `1px solid ${theme.palette.divider}`, margin: "0.8em 0" },
  "& > :first-child": { marginTop: 0 },
  "& > :last-child": { marginBottom: 0 },
});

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
  // from the state once electron-updater reports the first one. From the error state the same
  // click retries the download, so the gap flag covers both entry points.
  const isDownloading =
    state.status === "downloading" || (downloadStarted && (state.status === "available" || state.status === "error"));
  const isReady = state.status === "ready";
  const canStartDownload = state.status === "available" || state.status === "error";

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogTitle>{version ? `Update to ${version}` : "Update"}</DialogTitle>
      <DialogContent>
        {state.status === "error" && state.error && !downloadStarted && (
          <Typography variant="body2" color="error" sx={{ mb: 1.5, whiteSpace: "pre-wrap" }}>
            {state.error}
          </Typography>
        )}
        {notesLoading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 2 }}>
            <Spinner />
          </Box>
        ) : notesError ? (
          <Typography variant="body2" color="error">
            {notesError}
          </Typography>
        ) : notes ? (
          <Box sx={releaseNotesSx}>
            <ReactMarkdown components={markdownComponents}>{notes}</ReactMarkdown>
          </Box>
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
