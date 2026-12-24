import type { ReactNode } from "react";
import { TOOL_IDS, type ToolId } from "../shared/computer.ts";
import { useGame, useGameState, useParts } from "../shared/hooks.ts";
import type { ComputerPart } from "../shared/parts.ts";
import { Placeholder } from "../shared/Placeholder.tsx";

const names: Record<ToolId, string> = {
  "studio": "Lanternworks Studio",
  "rowkeeper": "Rowkeeper",
  "build-mule": "Build Mule",
  "browser": "Browser",
  "chat": "Deskside",
  "mail": "Mail",
  "tickets": "Tickets",
};

function BrowserWindow() {
  const game = useGame();
  const { inventedWeb } = useParts();
  const address = useGameState((state) => state.computer.browserAddress);
  return (
    <inventedWeb.WebPage address={address} onNavigate={(next) => game.send({ type: "browser/navigated", address: next })} />
  );
}

function Screen() {
  const game = useGame();
  const { developerTools, peopleAndTime } = useParts();
  const openTool = useGameState((state) => state.computer.openTool);
  const windows: Record<ToolId, ReactNode> = {
    "studio": <developerTools.Studio />,
    "rowkeeper": <developerTools.Rowkeeper />,
    "build-mule": <developerTools.BuildMule />,
    "browser": <BrowserWindow />,
    "chat": <peopleAndTime.Chat />,
    "mail": <Placeholder name="Mail" />,
    "tickets": <Placeholder name="Tickets" />,
  };
  return (
    <Placeholder name="Computer">
      {TOOL_IDS.map((tool) => (
        <button
          key={tool}
          type="button"
          aria-pressed={tool === openTool}
          onClick={() => game.send({ type: "computer/tool-opened", tool })}
        >
          {names[tool]}
        </button>
      ))}
      {openTool && windows[openTool]}
    </Placeholder>
  );
}

export const computer: ComputerPart<null> = { id: "computer", stateVersion: 1, newState: () => null, Screen };
