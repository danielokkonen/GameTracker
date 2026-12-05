import { useEffect, useRef, useState } from "react";
import { Box, Button } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import StatusBarItem, { StatusBarAlignments } from "./StatusBarItem";
import UpdateErrorDialog from "./UpdateErrorDialog";
import UpdateDialog from "./UpdateDialog";
import useIpcRendererCallback from "../../../hooks/UseIpcRendererCallback";
import { Channels } from "../../../constants/channels";
import { STATUS_BAR_HEIGHT } from "../../../constants/status-bar";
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
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);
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

  // A failed update presents itself through the error dialog; the update dialog must not linger
  // underneath it.
  useEffect(() => {
    if (state?.status === "error") {
      setUpdateDialogOpen(false);
    }
  }, [state]);

  if (!state) {
    return null;
  }

  // The green affordance is the only update indication the bar ever shows, and it stays up for
  // every state in which the update is still pending — installing and error included, since
  // neither means the update was applied. It disappears only when no update was found, or after
  // a successful update: restarting into the new version resets the state.
  const showsUpdateAffordance =
    state.status === "available" ||
    state.status === "downloading" ||
    state.status === "ready" ||
    state.status === "installing" ||
    state.status === "error";

  return (
    <>
      {showsUpdateAffordance && (
        <StatusBarItem align={StatusBarAlignments.right}>
          <Box sx={{ mr: 1 }}>
            <Button size="small" color="success" sx={statusButtonSx} onClick={() => setUpdateDialogOpen(true)}>
              Update {state.version} available
            </Button>
          </Box>
        </StatusBarItem>
      )}
      <UpdateErrorDialog
        open={errorDialogOpen}
        message={state.error ?? ""}
        onClose={() => setErrorDialogOpen(false)}
        onRetry={() => {
          setErrorDialogOpen(false);
          startDownload();
        }}
      />
      <UpdateDialog open={updateDialogOpen} state={state} onClose={() => setUpdateDialogOpen(false)} />
    </>
  );
};

export default UpdateStatusItem;
