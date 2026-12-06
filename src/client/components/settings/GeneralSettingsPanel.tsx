import { useContext } from "react";
import { Box, Button, Checkbox, CircularProgress, Divider, FormControlLabel, Stack, Typography } from "@mui/material";
import { useFormikContext } from "formik";
import SettingsDto from "../../../backend/dtos/settings";
import type { UpdateStateDto } from "../../../backend/dtos/update";
import { SETTINGS_PANEL_SPACING } from "../../constants/settings-layout";
import { collapseWhitespace } from "../../utils/formatUtils";
import { Channels } from "../../constants/channels";
import useIpcRendererCallback from "../../hooks/UseIpcRendererCallback";
import SnackbarContext from "../../context/SnackbarContext";
import UpdateContext from "../../context/UpdateContext";

const GeneralSettingsPanel = () => {
  const formik = useFormikContext<SettingsDto>();
  const disabled = !formik.dirty || formik.isSubmitting;
  const snackbarDispatch = useContext(SnackbarContext);
  const { state: updateState, openUpdateDialog } = useContext(UpdateContext);

  useIpcRendererCallback<UpdateStateDto>(Channels.UPDATE_CHECK_SUCCESS, null, (state) => {
    if (state.status === "available") {
      openUpdateDialog();
      return;
    }

    snackbarDispatch({
      type: "show_message",
      payload: "You're up to date",
    });
  });

  useIpcRendererCallback<{ error: string }>(Channels.UPDATE_CHECK_ERROR, null, (payload) => {
    const message = payload?.error ? collapseWhitespace(payload.error) : "";
    snackbarDispatch({
      type: "show_message",
      payload: message ? `Update check failed: ${message}` : "Update check failed",
    });
  });

  const updateInProgress = updateState?.status === "downloading" || updateState?.status === "installing";
  const isChecking = updateState?.status === "checking";

  const checkDisabled =
    updateInProgress ||
    updateState?.status === "checking" ||
    updateState?.status === "ready";

  const checkForUpdates = () => {
    if (updateState?.status === "disabled") {
      snackbarDispatch({ type: "show_message", payload: "Updates are unavailable in development builds" });
      return;
    }

    window.updateService.check();
  };

  return (
    <Box component="form" onSubmit={formik.handleSubmit}>
      <Stack spacing={SETTINGS_PANEL_SPACING}>
        <Typography variant="h6">Appearance</Typography>
        <FormControlLabel
          label="Dark Mode"
          control={
            <Checkbox
              name="darkMode"
              checked={formik.values.darkMode}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
            />
          }
        />
        <Box>
          <Button type="submit" variant="contained" disabled={disabled}>
            Save
          </Button>
        </Box>
        <Divider />
        <Typography variant="h6">Updates</Typography>
        <Box>
          <Button
            type="button"
            variant="outlined"
            onClick={checkForUpdates}
            disabled={checkDisabled}
            startIcon={isChecking ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {isChecking ? "Checking…" : "Check for updates"}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
};

export default GeneralSettingsPanel;
