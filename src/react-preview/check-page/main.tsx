// Shows the preview alone, with whatever ../browser-check.ts passes to it. This page is not part of the game.

import { createRoot } from "react-dom/client";
import type { ReactCompiler } from "../../shared/computer.ts";
import type { Game, OwnData, PreviewProps } from "../../shared/parts.ts";
import { reactPreview } from "../index.tsx";

export interface PreviewCheck {
  readonly react: ReactCompiler;
  show(props: Pick<PreviewProps, "files" | "view" | "data">): void;
  /** Closes the preview, as when the player opens another window. */
  hide(): void;
  /** What the preview reported since the last look. */
  readonly errors: string[];
  readonly links: string[];
  /** The longest time that this page's thread was busy, in milliseconds. */
  longestPause: number;
}

declare global {
  interface Window {
    previewCheck: PreviewCheck;
  }
}

const root = createRoot(document.getElementById("root")!);
const { Preview } = reactPreview;

const check: PreviewCheck = {
  react: reactPreview.createServices({} as Game, {} as OwnData<null>).react,
  show: (props) => root.render(
    <Preview {...props} onNavigate={(path) => check.links.push(path)} onError={(message) => check.errors.push(message)} />,
  ),
  hide: () => root.render(null),
  errors: [],
  links: [],
  longestPause: 0,
};
window.previewCheck = check;

let last = performance.now();
setInterval(() => {
  const now = performance.now();
  check.longestPause = Math.max(check.longestPause, now - last);
  last = now;
}, 10);
