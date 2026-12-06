import { createContext } from "react";
import { IUpdateContext } from "../components/common/UpdateProvider";

const context = undefined as unknown as IUpdateContext;

const UpdateContext = createContext(context);

export default UpdateContext;