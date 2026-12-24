import { lazy, Suspense } from "react";
import type { InventedWebPart } from "../shared/parts.ts";
import { newWebState, type WebState } from "./state.ts";

// The pages and the Markdown reader load when the player first needs them.
const WebPage = lazy(() => import("./WebPage.tsx"));
const Notebook = lazy(() => import("./notebook/Notebook.tsx"));

export const inventedWeb: InventedWebPart<WebState> = {
  id: "invented-web",
  stateVersion: 2,
  newState: newWebState,
  WebPage: (props) => <Suspense fallback={null}><WebPage {...props} /></Suspense>,
  Notebook: (props) => <Suspense fallback={null}><Notebook {...props} /></Suspense>,
};
