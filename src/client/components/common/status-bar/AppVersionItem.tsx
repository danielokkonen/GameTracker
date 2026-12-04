import { useEffect, useState } from "react";
import { Typography } from "@mui/material";
import StatusBarItem, { StatusBarAlignments } from "./StatusBarItem";

const AppVersionItem = () => {
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    window.appService
      .getVersion()
      .then((version: string) => isActive && setVersion(version))
      .catch(() => undefined);

    return () => {
      isActive = false;
    };
  }, []);

  return (
    <StatusBarItem align={StatusBarAlignments.right}>
      {version ? <Typography variant="body2">{version}</Typography> : null}
    </StatusBarItem>
  );
};

export default AppVersionItem;
