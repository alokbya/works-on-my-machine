import type { InventedWebPart } from "../shared/parts.ts";
import { Placeholder } from "../shared/Placeholder.tsx";

export const inventedWeb: InventedWebPart<null> = {
  id: "invented-web",
  stateVersion: 1,
  newState: () => null,
  WebPage: ({ address }) => <Placeholder name={address} />,
  Notebook: ({ onClose }) => (
    <Placeholder name="Training notebook">
      <button type="button" onClick={onClose}>Close the notebook</button>
    </Placeholder>
  ),
};
