import type { PhoneGamePart } from "../shared/parts.ts";
import { Phone } from "./Phone.tsx";
import type { PhoneGameState } from "./PigeonCommute.tsx";

export const phoneGame: PhoneGamePart<PhoneGameState> = {
  id: "phone-game",
  stateVersion: 1,
  newState: () => null,
  Phone,
};
