// What Diane says when she comes to a desk with a dark monitor (PC-9). Turning off the computer is allowed, so none of the
// answers costs anything. That she had to come at all already did.

import type { VisitTopic } from "./types.ts";

export const darkOpenings = [
  "Your screen is dark. I can see my own face in it.",
  "Oh, it's off. From over there, it just looked very calm.",
  "I came to ask you something, and now I have a different question.",
] as const;

export const darkTopic: VisitTopic = {
  id: "dark",
  rounds: [
    {
      ask: "Is the computer off on purpose?",
      choices: [
        { text: "Yes. I'm thinking.", opinion: 0, answer: "Then I'll write \"thinking\". The sheet doesn't have a box for that, so I'll draw one." },
        { text: "I'm saving the bank some power.", opinion: 0, answer: "That's very kind of you. The bank won't notice, but I did." },
        { text: "I'm stuck, so I sent it to its room.", opinion: 0, stuck: true, answer: "Ha! Then turn it on again in a minute. I'll send Marcus. He's good with both of you." },
      ],
    },
    {
      ask: "And if somebody writes to you?",
      choices: [
        { text: "It waits until I'm back.", opinion: 0, answer: "That's what the mail room says, too. All right. Back to your thinking!" },
        { text: "You're faster than Deskside anyway.", opinion: 0, answer: "Oh! I am, aren't I? Don't tell Deskside. Bye!" },
        { text: "I was about to turn it on.", opinion: 0, answer: "Then I was never here. Good luck to you both!" },
      ],
    },
  ],
};
