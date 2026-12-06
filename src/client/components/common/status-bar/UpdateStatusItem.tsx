import { useContext } from "react";
import { Box, Button } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import StatusBarItem, { StatusBarAlignments } from "./StatusBarItem";
import UpdateContext from "../../../context/UpdateContext";
import { STATUS_BAR_HEIGHT } from "../../../constants/status-bar";

// The bar's minHeight is border-box and includes its 1px top border, so buttons are clamped
// to that content height — anything taller stretches the status bar past its canonical height.
const statusButtonSx = {
  height: (theme: Theme) => `calc(${theme.spacing(STATUS_BAR_HEIGHT)} - 1px)`,
};

const UpdateStatusItem = () => {
  const { state, openUpdateDialog } = useContext(UpdateContext);

  if (!state) {
    return null;
  }

  const showsUpdateAffordance =
    state.status === "available" ||
    state.status === "downloading" ||
    state.status === "ready" ||
    state.status === "installing" ||
    state.status === "error" ||
    (state.status === "checking" && state.version !== undefined);

  if (!showsUpdateAffordance) {
    return null;
  }

  return (
    <StatusBarItem align={StatusBarAlignments.right}>
      <Box sx={{ mr: 1 }}>
        <Button size="small" color="success" sx={statusButtonSx} onClick={openUpdateDialog}>
          Update {state.version} available
        </Button>
      </Box>
    </StatusBarItem>
  );
};

export default UpdateStatusItem;
