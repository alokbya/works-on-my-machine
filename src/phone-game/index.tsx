import type { PhoneGamePart } from "../shared/parts.ts";
import { Placeholder } from "../shared/Placeholder.tsx";

export const phoneGame: PhoneGamePart<null> = {
  id: "phone-game",
  stateVersion: 1,
  newState: () => null,
  PhoneGame: ({ onClose }) => (
    <Placeholder name="Pigeon Commute">
      <button type="button" onClick={onClose}>Put the phone away</button>
    </Placeholder>
  ),
};
