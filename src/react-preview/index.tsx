import { notBuiltYet } from "../shared/not-built.ts";
import type { ReactPreviewPart } from "../shared/parts.ts";

export const reactPreview: ReactPreviewPart<null> = {
  id: "react-preview",
  stateVersion: 1,
  newState: () => null,
  createServices: () => ({ react: notBuiltYet("react") }),
  Preview: () => (
    // Never add allow-same-origin: the player's code could then reach the game's page and its save.
    <iframe title="Page preview" sandbox="allow-scripts" src={`${import.meta.env.BASE_URL}react-preview-frame.html`} />
  ),
};
