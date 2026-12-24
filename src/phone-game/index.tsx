import type { PhoneGamePart } from "../shared/parts.ts";
import { PhoneGame, type PhoneGameState } from "./PhoneGame.tsx";

export const phoneGame: PhoneGamePart<PhoneGameState> = {
  id: "phone-game",
  stateVersion: 1,
  newState: () => null,
  PhoneGame,
};
