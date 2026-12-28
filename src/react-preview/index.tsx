import type { PageData, ReactCompiler, SourceFiles } from "../shared/computer.ts";
import type { ReactPreviewPart } from "../shared/parts.ts";
import { openBankFrame } from "./bank-frame.ts";
import { ask } from "./compiler/client.ts";
import { Preview } from "./Preview.tsx";

/** Draws a page where the player does not see it, in a frame of its own that is gone afterwards. */
async function render(files: SourceFiles, view: string, data: PageData) {
  const box = document.createElement("div");
  box.inert = true;
  // Next to the visible page, not `display: none`: only a page with a layout knows which text it shows.
  box.style.cssText = "position: fixed; top: 0; left: -2000px; width: 1024px; height: 768px";
  document.body.append(box);
  const frame = openBankFrame(box, "Page check", { onNavigate() {}, onError() {}, onRightClick() {} });
  try {
    return await frame.draw(files, view, data);
  } finally {
    frame.close();
    box.remove();
  }
}

const react: ReactCompiler = {
  check: (files) => ask("check", files),
  describeName: (files, file, line, column) => ask("describeName", files, file, line, column),
  render,
};

export const reactPreview: ReactPreviewPart<null> = {
  id: "react-preview",
  stateVersion: 1,
  newState: () => null,
  createServices: () => ({ react }),
  Preview,
};
