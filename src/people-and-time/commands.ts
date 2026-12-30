// Marcus's commands (PPL-6). The player asks in the chat or at Marcus's desk, and the command always arrives in the chat,
// where it can be copied. A line of a message that starts with "$ " is a command.

import type { PastedCommand } from "../shared/formats/mission.ts";
import { subject } from "../shared/state.ts";
import type { MissionId } from "../shared/missions.ts";
import { add, plan } from "./messages.ts";
import { change, type Desk, isFree, needsHelp, now, once, openMission, pickText } from "./state.ts";
import * as words from "./words/commands.ts";

const isWriting = (desk: Desk): boolean => desk.own.getState().planned.some(({ kind, from }) => kind === "answer" && from === "marcus");

/** The ticket that a command would be for. Undefined when there is nothing to ask, or nobody. */
function ticketFor(desk: Desk): MissionId | undefined {
  const { missions, people } = desk.game.getState();
  const mission = desk.own.getState().talk?.topic ?? subject(desk.game.getState());
  return mission && isFree(desk) && needsHelp(missions[mission]) && people.whereabouts.marcus.place !== "gone-home" ? mission : undefined;
}

export const canAsk = (desk: Desk): boolean => ticketFor(desk) !== undefined && !isWriting(desk);

/** Whether Marcus's last command is about the open ticket, and he has not explained it yet. */
export const canAskWhichPart = (desk: Desk): boolean => canAsk(desk) && desk.own.getState().pasted?.mission === ticketFor(desk);

/** The next command that fits what the player is doing, and that Marcus has not pasted for this ticket. */
function nextCommand(desk: Desk, mission: MissionId): readonly [id: string, command: PastedCommand] | undefined {
  const { work, used, requests } = desk.own.getState();
  const own = (desk.game.missions[mission]?.commands ?? []).map((command, index) => [`own-${index}`, command] as const);
  return words.general(requests !== undefined)[mission===openMission(desk) ? work?.code ?? "untouched" : "untouched"].flatMap((entry) => entry === "ticket" ? own : [entry])
    .find(([id]) => !used.includes(`command/${mission}/${id}`));
}

/** What Marcus writes, and whether there is a command in it. */
function answer(desk: Desk, mission: MissionId): { readonly text: string; readonly pasted: boolean } {
  if (!desk.game.getState().missions[mission].problemSeen) {
    return { text: words.notSeenYet, pasted: false };
  }
  const next = nextCommand(desk, mission);
  if (!next) {
    return { text: pickText(desk, "no-command", words.noCommand), pasted: false };
  }
  const [id, { command, change: toChange, explained }] = next;
  once(desk, `command/${mission}/${id}`);
  const isNew = id.startsWith("own-") || once(desk, `command/${id}`);
  const leadIn = isNew ? pickText(desk, "command-lead-in", words.leadIns) : pickText(desk, "command-again", words.again);
  change(desk, { pasted: { mission, explained } });
  return { text: `${leadIn}\n$ ${command}\n${toChange}`, pasted: true };
}

function write(desk: Desk, mission: MissionId, text: string, minutes: number): void {
  plan(desk, { kind: "answer", from: "marcus", text, due: now(desk) + minutes, mission, useful: true });
}

const say = (desk: Desk, text: string) => add(desk, { conversation: "marcus", from: "player", at: now(desk), text, read: true, replies: [] });

/** In the chat. Returns false if that is not possible now. */
export function askForCommand(desk: Desk): boolean {
  const mission = ticketFor(desk);
  if (!mission || !canAsk(desk) || desk.game.getState().clock.paused) {
    return false;
  }
  say(desk, words.ask);
  write(desk, mission, answer(desk, mission).text, 1);
  return true;
}

/** In the chat, about the last command. */
export function askWhichPart(desk: Desk): boolean {
  const { pasted } = desk.own.getState();
  if (!pasted || !canAskWhichPart(desk) || desk.game.getState().clock.paused) {
    return false;
  }
  say(desk, words.askWhichPart);
  write(desk, pasted.mission, pasted.explained, 1);
  change(desk, { pasted: null });
  return true;
}

/** At Marcus's desk. Returns what he says. The command itself follows in the chat. */
export function commandInPerson(desk: Desk): string {
  const mission = ticketFor(desk);
  if (!mission || isWriting(desk)) {
    return words.onItsWay;
  }
  const { text, pasted } = answer(desk, mission);
  if (!pasted) {
    return text;
  }
  write(desk, mission, text, 2);
  return pickText(desk, "command-in-person", words.inPerson);
}
