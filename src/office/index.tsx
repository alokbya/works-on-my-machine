import type { OfficePart } from "../shared/parts.ts";
import { Office } from "./Office.tsx";
import { followTheStory, newOfficeState, type OfficeState } from "./player.ts";

export const office: OfficePart<OfficeState> = {
  id: "office",
  stateVersion: 2,
  newState: newOfficeState,
  start: followTheStory,
  Office,
};
