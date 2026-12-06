import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import UpdateErrorDialog from "./update/UpdateErrorDialog";
import UpdateDialog from "./update/UpdateDialog";
import UpdateContext from "../../context/UpdateContext";
import useIpcRendererCallback from "../../hooks/UseIpcRendererCallback";
import { Channels } from "../../constants/channels";
import type { UpdateStateDto } from "../../../backend/dtos/update";

const startDownload = () => window.updateService.download();

export interface IUpdateContext {
  state: UpdateStateDto | null;
  openUpdateDialog: () => void;
}

interface IUpdateProviderProps {
  children: React.ReactNode;
}

const UpdateProvider = ({ children }: IUpdateProviderProps) => {
  const [state, setState] = useState<UpdateStateDto | null>(null);
  const [errorDialogOpen, setErrorDialogOpen] = useState(false);
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);
  const lastErrorAt = useRef<string | null>(null);

  const fetchState = () => {
    window.updateService.getState().then(setState).catch(() => undefined);
  };
  useIpcRendererCallback<UpdateStateDto>(Channels.UPDATE_STATE, fetchState, setState);

  useEffect(() => {
    if (state?.status === "error" && state.errorAt && state.errorAt !== lastErrorAt.current) {
      lastErrorAt.current = state.errorAt;
      setErrorDialogOpen(true);
    }
  }, [state]);

  useEffect(() => {
    if (state?.status === "error") {
      setUpdateDialogOpen(false);
    }
  }, [state]);

  const openUpdateDialog = useCallback(() => setUpdateDialogOpen(true), []);

  const contextValue = useMemo(() => ({ state, openUpdateDialog }), [state, openUpdateDialog]);

  return (
    <UpdateContext.Provider value={contextValue}>
      {state && (
        <>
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
      )}
      {children}
    </UpdateContext.Provider>
  );
};

export default UpdateProvider;