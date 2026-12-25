// The mail of the day. All of it is background: nothing here is needed to finish, and some of it might even help.

import { useGameState, useOwnData } from "../../shared/hooks.ts";
import { PEOPLE } from "../../shared/people.ts";
import type { GameState } from "../../shared/state.ts";
import type { StoryMinutes } from "../../shared/time.ts";
import type { ComputerState } from "../state.ts";

export interface MailMessage {
  readonly id: string;
  readonly from: string;
  readonly to?: string;
  readonly subject: string;
  /** Minutes since midnight on Tuesday. Below zero is before today, and `sent` says when. */
  readonly at: StoryMinutes;
  readonly sent?: string;
  /** Can use the player's name and pronouns, as in src/shared/player-text.ts. */
  readonly body: string;
  /** Ends with the player's signature. */
  readonly signed?: true;
}

const time = (hour: number, minute: number): StoryMinutes => hour * 60 + minute;

export const INBOX: readonly MailMessage[] = [
  {
    id: "account", from: "IT Service Desk", subject: "Your account is ready", at: -2, sent: "Mon 4:02 pm",
    body: "Your new account is ready to use.\n\nWe sent the first password to your training account. Your training account was closed at noon.\n\nIf you cannot log in, please open a ticket. You need to be logged in to open a ticket.",
  },
  {
    id: "elevator", from: "Facilities", subject: "Elevator inspection", at: -1, sent: "Tue 8:31 am",
    body: "The elevator will be inspected today. It will be out of service from 10 to 11, or from 1 to 4, or both.\n\nThe stairs were inspected last year and are still stairs.",
  },
  {
    id: "welcome", from: PEOPLE.diane.name, subject: "Your first day with real tickets", at: time(8, 47),
    body: "Hi!\n\nTraining is over, so today you write code. I picked three tickets that looked small to me. I don't write code, so that is not a promise.\n\nTwo things before standup at 9:\n\n1. Please set up your email signature. Legal reads every single one.\n2. Think of something to say at standup. Short is good.\n\nThe tools are all on your desktop, and your notes from training are on your desk.\n\nDiane",
  },
  {
    id: "elevator-2", from: "Facilities", subject: "RE: Elevator inspection", at: time(9, 48),
    body: "The elevator passed its inspection.\n\nIt is now out of service for repairs.",
  },
  {
    id: "password", from: "IT Service Desk", subject: "Your password expires in 0 days", at: time(10, 25),
    body: "Hello {fullName},\n\nYour password was created yesterday and is therefore almost expired. A good password:\n\n- has at least 11 characters\n- has no more than 12 characters\n- does not look like any of your last 24 passwords\n- does not look like a password\n\nThis message was sent automatically. So was the last one.",
  },
  {
    id: "first-error", from: PEOPLE.marcus.name, subject: "One thing I wish someone had told me", at: time(10, 55),
    body: "{name},\n\nWhen the compiler lists nine errors, fix the first one and build again. The other eight are usually its children.\n\nAlso, when something works on your machine and not in Build Mule, the difference is the machine. Build Mule always starts with a new copy of the database. Yours has you in it.\n\nMarcus",
  },
  {
    id: "potluck", from: PEOPLE.gwen.name, subject: "Potluck on Thursday", at: time(11, 35),
    body: "Hi all,\n\nThe list for Thursday so far: nine bags of chips.\n\nI am not saying anyone has to change their mind. I am saying that I tested this plan, and it failed.\n\nGwen",
  },
  {
    id: "fax", from: "Records", subject: "RE: RE: RE: RE: Who has the fax cover sheets", at: time(12, 50),
    body: "Please stop replying to everybody.\n\n(Sent to: Everybody)",
  },
  {
    id: "survey", from: "Human Resources", subject: "Reminder: anonymous survey", at: time(14, 5),
    body: "Dear {fullName},\n\nOur records show that you have not filled in the anonymous survey yet.\n\nYour honest answers matter. They cannot be traced back to you, {fullName}.",
  },
  {
    id: "lights", from: "Facilities", subject: "Parking lot lights", at: time(16, 10),
    body: "It now gets dark before 5 pm. The lights in the parking lot are on a timer, and the timer is still on summer time.\n\nIf you leave at 5, please bring a flashlight. If you leave at 6, enjoy the lights.",
  },
];

/** After the signature, the player's first message goes to everybody by accident, as is tradition. */
function signatureTest(signedAt: StoryMinutes): { sent: MailMessage; answer: MailMessage } {
  return {
    sent: {
      id: "sent-signature", from: "Me", to: "Everybody", subject: "Signature test", at: signedAt, signed: true,
      body: "Testing my new signature. Please ignore.",
    },
    answer: {
      id: "signature-answer", from: PEOPLE.gwen.name, subject: "RE: Signature test", at: signedAt + 2,
      body: "Looks good on my machine.\n\n(You sent this to the whole bank. Everyone does it once.)\n\nGwen",
    },
  };
}

function minutesOf({ clock }: GameState): StoryMinutes {
  return Math.floor(clock.minutes) + (clock.day === "wednesday" ? 24 * 60 : 0);
}

/** The messages that have arrived, newest first. */
export function useMail(): { inbox: readonly MailMessage[]; sent: readonly MailMessage[]; player: GameState["player"] } {
  const [{ signedAt }] = useOwnData<ComputerState>("computer");
  const minutes = useGameState(minutesOf);
  const player = useGameState((state) => state.player);
  const test = signedAt === null ? null : signatureTest(signedAt);
  const inbox = [...INBOX, ...(test ? [test.answer] : [])].filter(({ at }) => at <= minutes).sort((a, b) => b.at - a.at);
  return { inbox, sent: test ? [test.sent] : [], player };
}

export function useUnreadMail(): number {
  const [{ readMail }] = useOwnData<ComputerState>("computer");
  return useMail().inbox.filter(({ id }) => !readMail.includes(id)).length;
}
