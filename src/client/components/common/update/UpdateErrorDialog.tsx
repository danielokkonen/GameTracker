import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from "@mui/material";

interface UpdateErrorDialogProps {
  open: boolean;
  message: string;
  onClose: () => void;
  onRetry: () => void;
}

const UpdateErrorDialog = ({ open, message, onClose, onRetry }: UpdateErrorDialogProps) => {
  return (
    <Dialog open={open} onClose={onClose}>
      <DialogTitle>Update failed</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
          {message}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button color="error" variant="contained" onClick={onRetry}>
          Retry
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default UpdateErrorDialog;
