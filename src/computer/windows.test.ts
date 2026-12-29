// Opening, minimizing and closing windows, with the real rules.

import { beforeEach, expect, it } from "vitest";
import { createGame, type RunningGame } from "../core/game.ts";
import type { ToolId } from "../shared/computer.ts";
import type { OwnData, Parts } from "../shared/parts.ts";
import { THEY } from "../shared/people.ts";
import { startComputer } from "./start.ts";
import { type ComputerState, newComputerState } from "./state.ts";
import { closeWindow, inTaskBar, minimizeAll, minimizeWindow } from "./windows.ts";

const part = (id: string, more: object = {}) => ({ id, stateVersion: 1, newState: () => null, createServices: () => ({}), ...more });
const parts = {
  story: part("story"),
  computer: part("computer", { newState: newComputerState, start: startComputer }),
  developerTools: part("developer-tools"),
  reactPreview: part("react-preview"),
  office: part("office"),
  peopleAndTime: part("people-and-time"),
  inventedWeb: part("invented-web"),
  phoneGame: part("phone-game"),
  music: part("music"),
} as unknown as Parts;

let game: RunningGame;
let own: OwnData<ComputerState>;
const front = () => game.getState().computer.openTool;
const taskBar = () => inTaskBar(own.getState(), front());
const open = (...tools: ToolId[]) => tools.forEach((tool) => game.send({ type: "computer/tool-opened", tool }));

beforeEach(() => {
  game = createGame({ parts });
  own = game.ownData("computer") as OwnData<ComputerState>;
  game.send({ type: "story/commute-finished" });
  game.send({ type: "story/signature-created", name: "Alex", pronouns: THEY });
  game.send({ type: "story/introduction-chosen", introduction: "modest" });
  game.send({ type: "player/moved-to", place: "desk" });
});

it("says who wrote into a pull request, with the page that a click opens, but not while the player reads it (PC-11)", () => {
  const comment = { type: "pull-request/commented", number: 3, from: "marcus", text: "Approved.", approves: true } as const;
  game.send(comment);
  expect(own.getState().notices.at(-1)).toMatchObject({ title: "Pull request #3", text: "Marcus Obi approved it.", tool: "browser", address: "git.thirdprairie.example/pulls/3" });
  const { length } = own.getState().notices;
  open("browser");
  game.send({ type: "browser/navigated", address: "git.thirdprairie.example/pulls/3" });
  game.send({ type: "player/looked-at", view: "monitor" });
  game.send(comment);
  expect(own.getState().notices).toHaveLength(length);
});

it("keeps the order of the task bar when another window comes to the front", () => {
  open("mail", "studio", "browser", "mail");
  expect(front()).toBe("mail");
  expect(taskBar()).toEqual(["mail", "studio", "browser"]);
});

it("shows the desktop, and keeps every window in the task bar", () => {
  open("mail", "studio", "browser");
  minimizeWindow(game, own, "mail");
  minimizeAll(game, own);
  expect(front()).toBeNull();
  expect(taskBar()).toEqual(["mail", "studio", "browser"]);
  minimizeAll(game, own);
  expect(taskBar()).toEqual(["mail", "studio", "browser"]);
  open("studio");
  expect(front()).toBe("studio");
});

it("brings the next window to the front when the front one is minimized, and skips minimized ones", () => {
  open("mail", "studio", "browser");
  minimizeWindow(game, own, "browser");
  expect(front()).toBe("studio");
  minimizeWindow(game, own, "studio");
  expect(front()).toBe("mail");
  minimizeWindow(game, own, "mail");
  expect(front()).toBeNull();
  expect(taskBar()).toEqual(["mail", "studio", "browser"]);
});

it("shows a minimized window again when it is opened", () => {
  open("mail", "studio");
  minimizeWindow(game, own, "studio");
  open("studio");
  expect(front()).toBe("studio");
  expect(own.getState().minimized).toEqual([]);
});

it("takes a closed window out of the task bar, and does not bring back a minimized one", () => {
  open("mail", "studio");
  minimizeWindow(game, own, "mail");
  closeWindow(game, own, "studio");
  expect(front()).toBeNull();
  expect(taskBar()).toEqual(["mail"]);
});

it("minimizes a window behind the front one without changing the front", () => {
  open("mail", "studio");
  minimizeWindow(game, own, "mail");
  expect(front()).toBe("studio");
});

it("reads a day from before the task bar had its own order", () => {
  own.setState({ ...own.getState(), windows: ["mail", "studio"], taskBar: undefined, minimized: undefined });
  open("mail");
  expect(taskBar()).toEqual(["mail", "studio"]);
  minimizeWindow(game, own, "mail");
  expect(front()).toBe("studio");
});
