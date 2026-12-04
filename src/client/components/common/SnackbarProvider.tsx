import React, { useReducer } from "react";
import { Snackbar } from "@mui/material";
import SnackbarContext from "../../../client/context/SnackbarContext";
import { STATUS_BAR_HEIGHT } from "../../../client/constants/status-bar";

interface ISnackbarState {
  open: boolean;
  message: string;
}

const initialState: ISnackbarState = {
  open: false,
  message: "",
};

export type SnackbarAction =
  | { type: "show_message"; payload: string }
  | { type: "hide"; payload?: undefined };

const reducer = (state: ISnackbarState, action: SnackbarAction) => {
  switch (action.type) {
    case "show_message":
      return {
        ...state,
        open: true,
        message: action.payload,
      };
    case "hide":
      return {
        ...state,
        open: false,
      };
    default:
      return state;
  }
};

interface ISnackbarProviderProps {
  children: React.ReactNode;
}

const SnackbarProvider = ({ children }: ISnackbarProviderProps) => {
  const [state, dispatch] = useReducer(reducer, initialState);

  const onClose = () => {
    dispatch({
      type: "hide",
    });
  };

  return (
    <SnackbarContext.Provider value={dispatch}>
      <Snackbar
        open={state.open}
        autoHideDuration={5000}
        onClose={onClose}
        message={state.message}
        sx={{ marginBottom: (theme) => theme.spacing(STATUS_BAR_HEIGHT) }}
        slotProps={{ clickAwayListener: { onClickAway: () => null } }}
      />
      {children}
    </SnackbarContext.Provider>
  );
};

export default SnackbarProvider;
