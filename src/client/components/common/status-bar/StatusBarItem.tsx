import React from "react";
import { Box } from "@mui/material";

export const StatusBarAlignments = {
  left: "left",
  right: "right",
} as const;

export type StatusBarAlignment =
  (typeof StatusBarAlignments)[keyof typeof StatusBarAlignments];

const regionOrders: Record<StatusBarAlignment, number> = {
  [StatusBarAlignments.left]: 0,
  [StatusBarAlignments.right]: 1,
};

interface StatusBarItemProps {
  align: StatusBarAlignment;
  children: React.ReactNode;
}

const StatusBarItem = ({ align, children }: StatusBarItemProps) => {
  if (!children) {
    return null;
  }

  return (
    <Box sx={{ order: regionOrders[align], whiteSpace: "nowrap" }}>
      {children}
    </Box>
  );
};

export default StatusBarItem;
