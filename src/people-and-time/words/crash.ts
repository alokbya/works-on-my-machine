// What people say about the player's blue screen (PC-6). "My computer crashed" is always a good answer: it costs nothing.

import type { PersonId } from "../../shared/people.ts";
import type { Choice, Reply, VisitTopic } from "./types.ts";

/** Diane asked in the chat, and the player could not answer. This replaces one of the replies when the computer is back. */
export const crashReply: Reply = {
  text: "My computer crashed. It's back now.",
  opinion: 0,
  answer: "Oh no! And thank you for telling me. The sheet has a box for that. It's a popular box.",
};

/** The same in person, when the player walks up to Diane during the restart. */
export const crashChoice: Choice = {
  text: "My computer crashed. It's starting again.",
  opinion: 0,
  answer: "Oh no. Then don't stand here because of me. Stand here because of the computer.",
};

/** Diane comes to the desk after a message that the player could not answer. */
export const crashOpening = "I wrote to you, and then it got very quiet over here.";
export const crashTopic: VisitTopic = {
  id: "crash",
  rounds: [
    {
      ask: "Are you all right?",
      choices: [
        { text: "My computer crashed.", opinion: 0, answer: "Oh, thank goodness. I mean, how annoying. I thought it was me." },
        { text: "I am. The computer isn't.", opinion: 0, answer: "Then you're ahead of it. I'll write \"technical reasons\". Nobody ever asks about those." },
        { text: "I was stuck before it crashed.", opinion: 0, stuck: true, answer: "Then it did you a favor. I'll send Marcus. He's good with both." },
      ],
    },
    {
      ask: "Does it do that often?",
      choices: [
        { text: "About once every two weeks.", opinion: 0, answer: "That's more reliable than our printer. All right. Good luck to you both!" },
        { text: "Only when I'm close to the answer.", opinion: 0, answer: "Then it's a good sign! I'll put it down as a good sign." },
        { text: "I try not to ask.", opinion: 0, answer: "Very wise. I'll do the same. Bye!" },
      ],
    },
  ],
};

/** The first words when the player walks up to someone while the computer is down. */
export const whileDown: Readonly<Record<PersonId, string>> = {
  diane: "Hello! You're not at your desk, and your desk looks very blue. Are those two things connected?",
  marcus: "Blue screen. I could tell from the way you walked over here.",
  gwen: "Did yours go blue? Was it a nice blue? Mine was more of a purple last time.",
  sam: "Blue screen? Get a coffee. It never starts faster if you watch it.",
};

/** One of these arrives in the chat, a few minutes after the computer is back. */
export const afterwards = [
  { from: "gwen", text: "I heard you had a blue screen. The printer has been out of cyan all week, so now we know where it went." },
  { from: "sam", text: "I heard your computer start up. Nobody has ever found out why it does that. Commit often." },
] as const;
