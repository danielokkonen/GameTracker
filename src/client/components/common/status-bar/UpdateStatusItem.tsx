import { useContext } from "react";
import { Box, Button } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import StatusBarItem, { StatusBarAlignments } from "./StatusBarItem";
import UpdateContext from "../../../context/UpdateContext";
import { STATUS_BAR_HEIGHT } from "../../../constants/status-bar";
import type { UpdateStateDto } from "../../../../backend/dtos/update";

// The bar's minHeight is border-box and includes its 1px top border, so buttons are clamped
// to that content height — anything taller stretches the status bar past its canonical height.
const statusButtonSx = {
  height: (theme: Theme) => `calc(${theme.spacing(STATUS_BAR_HEIGHT)} - 1px)`,
};

interface ChipPresentation {
  label: string;
  color: "success" | "primary" | "error";
  disabled?: boolean;
}

const chipPresentation = (state: UpdateStateDto): ChipPresentation => {
  switch (state.status) {
    case "downloading":
      return { label: `Downloading ${state.progress ?? 0}%`, color: "primary" };
    case "ready":
      return { label: "Restart to update", color: "success" };
    case "installing":
      return { label: "Installing update…", color: "success", disabled: true };
    case "error":
      return { label: "Update failed", color: "error" };
    default:
      return { label: `Update ${state.version} available`, color: "success" };
  }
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

  const { label, color, disabled } = chipPresentation(state);

  return (
    <StatusBarItem align={StatusBarAlignments.right}>
      <Box sx={{ mr: 1 }}>
        <Button
          size="small"
          color={color}
          disabled={disabled}
          sx={statusButtonSx}
          onClick={openUpdateDialog}
        >
          {label}
        </Button>
      </Box>
    </StatusBarItem>
  );
};

export default UpdateStatusItem;
