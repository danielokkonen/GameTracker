import { useState, type ReactNode } from "react";
import { Box, Button, Link, Typography } from "@mui/material";
import StatusBarItem, { StatusBarAlignments } from "./StatusBarItem";
import useIpcRendererCallback from "../../../hooks/UseIpcRendererCallback";
import { Channels } from "../../../constants/channels";
import type { UpdateStateDto } from "../../../../backend/dtos/update";

const startDownload = () => window.updateService.download();

const UpdateStatusItem = () => {
  const [state, setState] = useState<UpdateStateDto | null>(null);

  // The startup broadcast can precede this component's subscription, so fetch the current
  // state once on mount in addition to listening for transitions.
  const fetchState = () => {
    window.updateService.getState().then(setState).catch(() => undefined);
  };

  useIpcRendererCallback<UpdateStateDto>(Channels.UPDATE_STATE, fetchState, setState);

  if (!state || state.status === "disabled" || state.status === "idle" || state.status === "checking") {
    return null;
  }

  let content: ReactNode;
  switch (state.status) {
    case "available":
      content = (
        <Button size="small" color="success" onClick={startDownload}>
          Update {state.version} available
        </Button>
      );
      break;
    case "downloading":
      content = <Typography variant="body2">Downloading update… {state.progress}%</Typography>;
      break;
    case "ready":
      content = (
        <Button size="small" onClick={() => window.updateService.install()}>
          Restart to update
        </Button>
      );
      break;
    case "installing":
      content = <Typography variant="body2">Updating…</Typography>;
      break;
    case "error":
      content = (
        <Button size="small" color="error" onClick={startDownload}>
          Update failed — retry
        </Button>
      );
      break;
    case "updated":
      content = (
        <Typography variant="body2">
          Updated to {state.version} —{" "}
          <Link href={state.releaseNotesUrl} target="_blank" rel="noopener noreferrer">
            release notes
          </Link>
        </Typography>
      );
      break;
  }

  return (
    <StatusBarItem align={StatusBarAlignments.right}>
      <Box sx={{ mr: 1 }}>{content}</Box>
    </StatusBarItem>
  );
};

export default UpdateStatusItem;
