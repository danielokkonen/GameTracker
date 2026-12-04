import React from "react";
import { Box, Paper, Stack } from "@mui/material";
import { STATUS_BAR_HEIGHT } from "../../../constants/status-bar";

interface StatusBarProps {
  children: React.ReactNode;
}

const StatusBar = ({ children }: StatusBarProps) => {
  return (
    <Paper
      elevation={0}
      sx={{
        flexShrink: 0,
        borderTop: (theme) => `1px solid ${theme.palette.divider}`,
        minHeight: (theme) => theme.spacing(STATUS_BAR_HEIGHT),
        px: (theme) => theme.spacing(1.5),
      }}
    >
      <Stack
        direction="row"
        sx={{ alignItems: "center", flexWrap: "nowrap" }}
      >
        {children}
        <Box sx={{ flexGrow: 1 }} />
      </Stack>
    </Paper>
  );
};

export default StatusBar;
