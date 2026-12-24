import type { ComputerPart } from "../shared/parts.ts";
import { Screen } from "./Screen.tsx";
import { startComputer } from "./start.ts";
import { type ComputerState, newComputerState } from "./state.ts";

export const computer: ComputerPart<ComputerState> = {
  id: "computer",
  stateVersion: 2,
  newState: newComputerState,
  start: startComputer,
  Screen,
};
