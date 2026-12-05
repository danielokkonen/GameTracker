import { useEffect, useRef, useState, type ReactNode } from "react";
import { Box, Button, Link, Tooltip, Typography } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import StatusBarItem, { StatusBarAlignments } from "./StatusBarItem";
import UpdateErrorDialog from "./UpdateErrorDialog";
import ReleaseNotesDialog from "./ReleaseNotesDialog";
import useIpcRendererCallback from "../../../hooks/UseIpcRendererCallback";
import { Channels } from "../../../constants/channels";
import { STATUS_BAR_HEIGHT, UPDATE_ERROR_MAX_WIDTH } from "../../../constants/status-bar";
import { collapseWhitespace } from "../../../utils/formatUtils";
import type { UpdateStateDto } from "../../../../backend/dtos/update";

const startDownload = () => window.updateService.download();

// The bar's minHeight is border-box and includes its 1px top border, so buttons are clamped
// to that content height — anything taller stretches the status bar past its canonical height.
const statusButtonSx = {
  height: (theme: Theme) => `calc(${theme.spacing(STATUS_BAR_HEIGHT)} - 1px)`,
};

const UpdateStatusItem = () => {
  const [state, setState] = useState<UpdateStateDto | null>(null);
  const [errorDialogOpen, setErrorDialogOpen] = useState(false);
  const [notesVersion, setNotesVersion] = useState<string | null>(null);
  const lastErrorAt = useRef<string | null>(null);

  // The startup broadcast can precede this component's subscription, so fetch the current
  // state once on mount in addition to listening for transitions.
  const fetchState = () => {
    window.updateService.getState().then(setState).catch(() => undefined);
  };

  useIpcRendererCallback<UpdateStateDto>(Channels.UPDATE_STATE, fetchState, setState);

  // One dialog per error occurrence: errorAt identifies the occurrence, so rebroadcasts of the
  // same failure do not reopen it while a new failure always does.
  useEffect(() => {
    if (state?.status === "error" && state.errorAt && state.errorAt !== lastErrorAt.current) {
      lastErrorAt.current = state.errorAt;
      setErrorDialogOpen(true);
    }
  }, [state]);

  if (!state || state.status === "disabled" || state.status === "idle" || state.status === "checking") {
    return null;
  }

  let content: ReactNode;
  switch (state.status) {
    case "available":
      content = (
        <Button size="small" color="success" sx={statusButtonSx} onClick={startDownload}>
          Update {state.version} available
        </Button>
      );
      break;
    case "downloading":
      content = <Typography variant="body2">Downloading update… {state.progress}%</Typography>;
      break;
    case "ready":
      content = (
        <Button size="small" sx={statusButtonSx} onClick={() => window.updateService.install()}>
          Restart to update
        </Button>
      );
      break;
    case "installing":
      content = <Typography variant="body2">Updating…</Typography>;
      break;
    case "error": {
      const message = state.error ? collapseWhitespace(state.error) : "";
      content = (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {message ? (
            <Tooltip title={message}>
              <Typography
                variant="body2"
                sx={{
                  maxWidth: (theme) => theme.spacing(UPDATE_ERROR_MAX_WIDTH),
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {message}
              </Typography>
            </Tooltip>
          ) : null}
          <Button size="small" color="error" sx={statusButtonSx} onClick={startDownload}>
            Update failed — retry
          </Button>
        </Box>
      );
      break;
    }
    case "updated":
      content = (
        <Typography variant="body2">
          Updated to {state.version} —{" "}
          <Link component="button" onClick={() => setNotesVersion(state.version ?? null)}>
            release notes
          </Link>
        </Typography>
      );
      break;
  }

  return (
    <>
      <StatusBarItem align={StatusBarAlignments.right}>
        <Box sx={{ mr: 1 }}>{content}</Box>
      </StatusBarItem>
      <UpdateErrorDialog
        open={errorDialogOpen}
        message={state.error ?? ""}
        onClose={() => setErrorDialogOpen(false)}
        onRetry={() => {
          setErrorDialogOpen(false);
          startDownload();
        }}
      />
      <ReleaseNotesDialog
        version={notesVersion}
        releaseNotesUrl={state.releaseNotesUrl}
        onClose={() => setNotesVersion(null)}
      />
    </>
  );
};

export default UpdateStatusItem;
