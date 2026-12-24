import { notBuiltYet } from "../shared/not-built.ts";
import type { ReactPreviewPart } from "../shared/parts.ts";
import { Placeholder } from "../shared/Placeholder.tsx";

export const reactPreview: ReactPreviewPart<null> = {
  id: "react-preview",
  stateVersion: 1,
  newState: () => null,
  createServices: () => ({ react: notBuiltYet("react") }),
  // Shows the page's data as text until the real preview draws the page.
  Preview: ({ view, data }) => (
    <Placeholder name={view}>
      <pre>{JSON.stringify(data, null, 2)}</pre>
    </Placeholder>
  ),
};
