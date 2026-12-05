import { useContext, useState } from "react";
import { Box, Button, Checkbox, Divider, FormControlLabel, Stack, Typography } from "@mui/material";
import { useFormikContext } from "formik";
import SettingsDto from "../../../backend/dtos/settings";
import type { UpdateStateDto } from "../../../backend/dtos/update";
import { SETTINGS_PANEL_SPACING } from "../../constants/settings-layout";
import { collapseWhitespace } from "../../utils/formatUtils";
import { Channels } from "../../constants/channels";
import useIpcRendererCallback from "../../hooks/UseIpcRendererCallback";
import SnackbarContext from "../../context/SnackbarContext";

const GeneralSettingsPanel = () => {
  const formik = useFormikContext<SettingsDto>();
  const disabled = !formik.dirty || formik.isSubmitting;
  const snackbarDispatch = useContext(SnackbarContext);

  const [updateState, setUpdateState] = useState<UpdateStateDto | null>(null);
  // This panel mounts on Settings navigation, long after the startup broadcast, so it fetches
  // the current state once on mount in addition to listening for transitions.
  const fetchUpdateState = () => {
    window.updateService.getState().then(setUpdateState).catch(() => undefined);
  };
  useIpcRendererCallback<UpdateStateDto>(Channels.UPDATE_STATE, fetchUpdateState, setUpdateState);

  useIpcRendererCallback<UpdateStateDto>(Channels.UPDATE_CHECK_SUCCESS, null, (state) => {
    snackbarDispatch({
      type: "show_message",
      payload: state.status === "available" ? `Update ${state.version} available` : "You're up to date",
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

  // A re-check while an update is staged would replace the restart prompt and allow a redundant
  // re-download; checking itself is in flight until its reply arrives.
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
          <Button type="button" variant="outlined" onClick={checkForUpdates} disabled={checkDisabled}>
            Check for updates
          </Button>
        </Box>
      </Stack>
    </Box>
  );
};

export default GeneralSettingsPanel;
