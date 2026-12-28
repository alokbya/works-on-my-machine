// Which windows are open, which one is in front, and which ones wait in the task bar. The front one is
// `state.computer.openTool`. Everything else about windows is this folder's own data.

import type { ToolId } from "../shared/computer.ts";
import type { MenuItem } from "../shared/context-menu.ts";
import { useGame, useOwnData } from "../shared/hooks.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import type { ComputerState } from "./state.ts";

const without = (tools: readonly ToolId[] = [], tool: ToolId): ToolId[] => tools.filter((other) => other !== tool);

/** A window came to the front. */
export const opened = ({ windows, taskBar = windows, minimized }: ComputerState, tool: ToolId): Partial<ComputerState> => ({
  windows: [...without(windows, tool), tool],
  taskBar: taskBar.includes(tool) ? taskBar : [...taskBar, tool],
  minimized: without(minimized, tool),
});

/** Open windows, from back to front. The story can open a window by itself, such as Mail for the signature. */
export const fromBackToFront = ({ windows }: ComputerState, front: ToolId | null): readonly ToolId[] =>
  front ? [...without(windows, front), front] : windows;

/** Open windows, in the order in which the player opened them. */
export function inTaskBar(state: ComputerState, front: ToolId | null): readonly ToolId[] {
  const open = fromBackToFront(state, front);
  const known = (state.taskBar ?? state.windows).filter((tool) => open.includes(tool));
  return [...known, ...open.filter((tool) => !known.includes(tool))];
}

/** If this window was in front, the next one behind it comes to the front. */
function leaveFront(game: Game, own: OwnData<ComputerState>, tool: ToolId): void {
  if (game.getState().computer.openTool === tool) {
    game.send({ type: "computer/tool-closed" });
    const { windows, minimized = [] } = own.getState();
    const next = windows.filter((other) => !minimized.includes(other)).at(-1);
    if (next) {
      game.send({ type: "computer/tool-opened", tool: next });
    }
  }
}

export function closeWindow(game: Game, own: OwnData<ComputerState>, tool: ToolId): void {
  const now = own.getState();
  own.setState({ ...now, windows: without(now.windows, tool), taskBar: without(now.taskBar ?? now.windows, tool), minimized: without(now.minimized, tool) });
  leaveFront(game, own, tool);
}

/** The window leaves the desktop, but not the task bar, and stays as it is. */
export function minimizeWindow(game: Game, own: OwnData<ComputerState>, tool: ToolId): void {
  const now = own.getState();
  own.setState({
    ...now,
    windows: now.windows.includes(tool) ? now.windows : [...now.windows, tool],
    minimized: [...without(now.minimized, tool), tool],
  });
  leaveFront(game, own, tool);
}

/** Only the desktop is left. */
export function minimizeAll(game: Game, own: OwnData<ComputerState>): void {
  const now = own.getState();
  const { openTool } = game.getState().computer;
  const windows = fromBackToFront(now, openTool);
  own.setState({ ...now, windows, minimized: windows });
  if (openTool) {
    game.send({ type: "computer/tool-closed" });
  }
}

/** What a right-click offers on a button in the task bar and on the bar at the top of a window. */
export function useWindowItems(): (tool: ToolId) => readonly MenuItem[] {
  const game = useGame();
  const open = useOpen();
  const [{ minimized = [] }, own] = useOwnData<ComputerState>("computer");
  return (tool) => [
    game.getState().computer.openTool === tool
      ? { label: "Minimize", run: () => minimizeWindow(game, own, tool) }
      : { label: minimized.includes(tool) ? "Restore" : "Bring to the front", run: () => open(tool) },
    { label: "Close", run: () => closeWindow(game, own, tool) },
  ];
}

export function useOpen(): (tool: ToolId) => void {
  const game = useGame();
  return (tool) => {
    if (game.getState().computer.openTool !== tool) {
      game.send({ type: "computer/tool-opened", tool });
    }
  };
}
