// The Deskside chat: what arrives, what the player answers, and Marcus's clues.

import type { MissionId } from "../shared/missions.ts";
import type { PersonId } from "../shared/people.ts";
import { hasCrashed, subject } from "../shared/state.ts";
import type { StoryMinutes } from "../shared/time.ts";
import {
  change, type ChatMessage, type ConversationId, type Desk, fill, fillReplies, isFree, now, openMission, pickText,
  type PlannedMessage,
} from "./state.ts";
import { BETWEEN_CLUES, DIANE_WAITS } from "./timing.ts";
import { answers } from "./words/check-ins.ts";
import { crashReply } from "./words/crash.ts";
import { directLeadIns, inWriting, leadIns, noMoreClues } from "./words/marcus.ts";

export function add(desk: Desk, message: Omit<ChatMessage, "id">, id?: string): string {
  const { messages } = desk.own.getState();
  const newId = id ?? `message-${messages.length + 1}`;
  change(desk, { messages: [...messages, { ...message, id: newId }] });
  return newId;
}

function update(desk: Desk, id: string, next: Partial<ChatMessage>): void {
  change(desk, {
    messages: desk.own.getState().messages.map((message) => message.id === id ? { ...message, ...next } : message),
  });
}

/** Puts a message in the chat and tells the other folders, so that Computer can show a notification. */
export function deliver(desk: Desk, message: Pick<PlannedMessage, "from" | "text" | "replies">, at: StoryMinutes): string {
  const { from } = message;
  const text = fill(desk, message.text);
  // The replies always belong to the last thing that this person said, so an older question is over.
  for (const old of desk.own.getState().messages) {
    if (old.conversation === from && old.replies.length > 0) {
      update(desk, old.id, { replies: [] });
    }
  }
  // Saved first, because the event can already make another folder ask for it.
  const id = add(desk, { conversation: from, from, at, text, read: false, replies: fillReplies(desk, message.replies) });
  desk.game.send({ type: "chat/message-received", id, from, text });
  change(desk, { lastInterruptionAt: at });
  return id;
}

/** Diane waits for a reply, or this person's own answer is on its way. Until then, they write about nothing else. */
export function isInConversation(desk: Desk, person: PersonId): boolean {
  const { planned, question } = desk.own.getState();
  return (person === "diane" && question !== null) || planned.some(({ kind, from }) => kind === "answer" && from === person);
}

/** A question from Diane has to be answered, or she comes to the desk (PPL-2). */
export function deliverQuestion(desk: Desk, message: Pick<PlannedMessage, "from" | "text" | "replies">, at: StoryMinutes): void {
  const id = deliver(desk, message, at);
  const mission = openMission(desk);
  change(desk, { question: { message: id, comesAt: at + DIANE_WAITS, excused: hasCrashed(desk.game.getState()), ...mission && { mission } } });
}

/** PC-6: the player cannot answer Diane now, so the silence is not their fault. */
export function excuseQuestion(desk: Desk): void {
  const { question } = desk.own.getState();
  if (question) {
    change(desk, { question: { ...question, excused: true } });
  }
}

/** PC-6: the computer is back, and the player can tell Diane why there was no answer. */
export function offerExcuse(desk: Desk): void {
  const { question, messages } = desk.own.getState();
  const replies = messages.find(({ id }) => id === question?.message)?.replies ?? [];
  const plainest = replies.filter(({ stuck }) => !stuck).sort((one, other) => Math.abs(one.opinion) - Math.abs(other.opinion))[0];
  if (question?.excused && plainest) {
    update(desk, question.message, { replies: replies.map((reply) => reply === plainest ? crashReply : reply) });
  }
}

/** A message that something else than this folder sent, such as window.game or a check. */
export function keepForeignMessage(desk: Desk, id: string, from: PersonId, text: string): void {
  if (!desk.own.getState().messages.some((message) => message.id === id)) {
    add(desk, { conversation: from, from, at: now(desk), text, read: false, replies: [] }, id);
  }
}

/** The player's own idea, kept in the chat so that it can be read again. */
export function writeNote(desk: Desk, text: string): void {
  add(desk, { conversation: "notes", from: "player", at: now(desk), text, read: true, replies: [] });
}

export function plan(desk: Desk, message: Partial<PlannedMessage> & Pick<PlannedMessage, "kind" | "from" | "text" | "due">): void {
  change(desk, {
    planned: [...desk.own.getState().planned, { mission: null, useful: false, replies: [], ...message }],
  });
}

export function takeFromPlan(desk: Desk, message: PlannedMessage): void {
  change(desk, { planned: desk.own.getState().planned.filter((other) => other !== message) });
}

/** Nobody expects an answer to Diane's message anymore. */
export function closeQuestion(desk: Desk, note?: string): void {
  const { question } = desk.own.getState();
  if (question) {
    update(desk, question.message, { replies: [], ...(note && { note }) });
    change(desk, { question: null });
  }
}

/** Marcus's next clue, or null when he has told everything. Counts it as given. */
function nextClue(desk: Desk, mission: MissionId): string | null {
  const { cluesGiven } = desk.own.getState();
  const given = cluesGiven[mission] ?? 0;
  const clue = desk.game.missions[mission]?.clues[given];
  if (clue === undefined) {
    return null;
  }
  change(desk, { cluesGiven: { ...cluesGiven, [mission]: given + 1 }, lastClueAt: now(desk) });
  return clue;
}

interface ClueOptions {
  /** The player told Marcus, and not someone else. */
  readonly directly?: boolean;
  /** An extra clue that nobody asked for, with its own first line. */
  readonly extra?: string;
}

/**
 * PPL-5: Marcus writes the next clue. If he has told everything, he says so, unless nobody asked.
 * Returns whether he will write.
 */
export function planClue(desk: Desk, due: StoryMinutes, { directly = false, extra }: ClueOptions = {}): boolean {
  const mission = openMission(desk);
  // One clue on its way is enough, also when the player says "I'm stuck" twice.
  if (!mission || desk.own.getState().planned.some(({ kind }) => kind === "clue")) {
    return false;
  }
  const clue = nextClue(desk, mission);
  if (clue === null && extra !== undefined) {
    return false;
  }
  const text = clue === null
    ? pickText(desk, "no-more-clues", noMoreClues)
    : `${extra ?? (directly ? pickText(desk, "direct-lead-in", directLeadIns) : pickText(desk, "lead-in", leadIns))}\n${clue}`;
  plan(desk, { kind: "clue", from: "marcus", text, due, mission, useful: true });
  return true;
}

/** Marcus says the next clue in person, and sends it in writing too. Null when he has nothing new to say. */
export function clueInPerson(desk: Desk): string | null {
  const mission = desk.own.getState().talk?.topic ?? subject(desk.game.getState());
  if (mission && desk.game.getState().missions[mission].status !== "open") return null;
  if (mission && desk.game.getState().desk.focus === mission && !desk.game.getState().missions[mission].problemSeen)
    return "Show me what happens first. Open the affected file or try the page.";
  const clue = mission ? nextClue(desk, mission) : null;
  if (mission && clue !== null) {
    plan(desk, {
      kind: "clue",
      from: "marcus",
      text: `${pickText(desk, "in-writing", inWriting)}\n${clue}`,
      due: now(desk) + 2,
      mission,
      useful: true,
    });
  }
  return clue;
}

export function hasFreshClue(desk: Desk): boolean {
  const { lastClueAt, planned } = desk.own.getState();
  return planned.some(({ kind }) => kind === "clue") || (lastClueAt !== null && now(desk) < lastClueAt + BETWEEN_CLUES);
}

function answerTo(desk: Desk, opinion: number, stuck: boolean): string {
  if (stuck) {
    return pickText(desk, "answer-stuck", answers.stuck);
  }
  const mood = opinion > 0 ? "good" : opinion < 0 ? "bad" : "neutral";
  return pickText(desk, `answer-${mood}`, answers[mood]);
}

/** The player chose a reply. Everything that follows from it happens here. */
export function onReplied(desk: Desk, id: string, text: string): void {
  const { game, own } = desk;
  const message = own.getState().messages.find((other) => other.id === id);
  const reply = message?.replies.find((other) => other.text === text);
  if (!message || !reply || message.from === "player" || !isFree(desk)) {
    return;
  }
  const { from } = message;
  const at = now(desk);
  update(desk, id, { replies: [] });
  add(desk, { conversation: from, from: "player", at, text, read: true, replies: [] });
  if (reply.opinion !== 0) {
    game.send({ type: "opinion/changed", by: reply.opinion, reason: `Answered ${from} in the chat: "${text}"` });
  }

  const wasQuestion = own.getState().question?.message === id;
  const { visitor } = game.getState().people;
  const turnsAround = wasQuestion && visitor?.person === "diane" && !visitor.arrived;
  if (wasQuestion) {
    change(desk, { question: null, dianeHeardAt: at });
  }
  if (turnsAround) {
    game.send({ type: "visit/ended", person: "diane" });
  }
  if (reply.promise) {
    change(desk, { promise: openMission(desk) ?? null });
  }
  if (reply.stuck) {
    planClue(desk, at + 2, from === "marcus" ? { directly: true } : {});
  }
  const answer = turnsAround
    ? pickText(desk, "turned-around", answers.turnedAround)
    : reply.answer ?? (from === "diane" ? answerTo(desk, reply.opinion, reply.stuck === true) : null);
  if (answer !== null) {
    plan(desk, { kind: "answer", from, text: answer, due: at + 0.7 });
  }
}

export function openConversation(desk: Desk, conversation: ConversationId): void {
  if (desk.own.getState().open !== conversation) {
    change(desk, { open: conversation });
  }
}

/** The player sees the open conversation. */
export function markRead(desk: Desk): void {
  const { messages, open } = desk.own.getState();
  if (messages.some((message) => message.conversation === open && !message.read)) {
    change(desk, {
      messages: messages.map((message) => message.conversation === open && !message.read ? { ...message, read: true } : message),
    });
  }
}

/** Where Deskside opens: an unanswered question first, then the newest unread message. */
export function mostUrgent(messages: readonly ChatMessage[], open: ConversationId): ConversationId {
  const unread = messages.filter(({ read }) => !read);
  const question = unread.find(({ replies }) => replies.length > 0);
  return (question ?? unread.at(-1))?.conversation ?? open;
}
