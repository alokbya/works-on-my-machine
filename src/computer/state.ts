// What the computer saves with the game: its windows, the browser's history, and what the player has read.

import type { ToolId } from "../shared/computer.ts";
import { BROWSER_HOME } from "../shared/state.ts";
import type { StoryMinutes } from "../shared/time.ts";
import type { Sheets } from "./blotter/sheets.ts";

/** Where a window is, as parts of the desktop between 0 and 1, so that it fits on every size of monitor. */
export interface WindowPlace {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly full: boolean;
}

/** A small message in the corner of the screen. It goes away by itself. */
export interface Notice {
  readonly id: number;
  readonly title: string;
  readonly text: string;
  /** The window that a click opens. */
  readonly tool: ToolId;
  /** The page that the Browser window shows after the click. */
  readonly address?: string;
  readonly until: StoryMinutes;
}

export interface ComputerState {
  /** Open windows, from back to front. */
  readonly windows: readonly ToolId[];
  /** The same windows in the order in which the player opened them. Days from an earlier version do not have this. */
  readonly taskBar?: readonly ToolId[];
  /** Open windows that are only in the task bar right now. */
  readonly minimized?: readonly ToolId[];
  /** Only windows that the player has moved. */
  readonly places: Readonly<Partial<Record<ToolId, WindowPlace>>>;
  readonly notices: readonly Notice[];
  readonly browser: { readonly history: readonly string[]; readonly at: number };
  readonly readMail: readonly string[];
  readonly closedAt: Readonly<Record<string, StoryMinutes>>;
  /** The folder that Files shows. Missing until the player opens one. */
  readonly folder?: string;
  /** The player's notes. Days from an earlier version do not have this. */
  readonly blotter?: Sheets;
  /** When the player wrote the email signature. */
  readonly signedAt: StoryMinutes | null;
}

export const newComputerState = (): ComputerState => ({
  windows: [],
  places: {},
  notices: [],
  browser: { history: [BROWSER_HOME], at: 0 },
  readMail: [],
  closedAt: {},
  signedAt: null,
});

export const TOOLS: Readonly<Record<ToolId, { readonly name: string; readonly place: WindowPlace }>> = {
  "mail": { name: "Mail", place: { x: 0.12, y: 0.06, width: 0.74, height: 0.82, full: false } },
  "tickets": { name: "Tickets", place: { x: 0.17, y: 0.1, width: 0.7, height: 0.8, full: false } },
  "chat": { name: "Deskside", place: { x: 0.33, y: 0.06, width: 0.64, height: 0.86, full: false } },
  "browser": { name: "Browser", place: { x: 0.1, y: 0.03, width: 0.84, height: 0.93, full: false } },
  "studio": { name: "Lanternworks Studio", place: { x: 0.1, y: 0.04, width: 0.86, height: 0.9, full: true } },
  "rowkeeper": { name: "Rowkeeper", place: { x: 0.14, y: 0.06, width: 0.78, height: 0.86, full: false } },
  "terminal": { name: "Rash", place: { x: 0.16, y: 0.08, width: 0.7, height: 0.78, full: false } },
  "notepad": { name: "Blotter", place: { x: 0.38, y: 0.05, width: 0.56, height: 0.8, full: false } },
  "files": { name: "Files", place: { x: 0.2, y: 0.07, width: 0.64, height: 0.74, full: false } },
  "music": { name: "Hold Music", place: { x: 0.34, y: 0.12, width: 0.42, height: 0.6, full: false } },
  "build-mule": { name: "Build Mule", place: { x: 0.18, y: 0.08, width: 0.74, height: 0.82, full: false } },
};

/** The order on the desktop. */
export const TOOL_ORDER: readonly ToolId[] = ["mail", "tickets", "chat", "browser", "studio", "rowkeeper", "build-mule", "terminal", "notepad", "files", "music"];
