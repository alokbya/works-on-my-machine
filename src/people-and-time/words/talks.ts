// Short talks that start when the player walks up to a coworker.

import type { MissionId } from "../../shared/missions.ts";
import type { PersonId } from "../../shared/people.ts";
import type { Choice } from "./types.ts";

/** What a coworker says first, at their desk and at the coffee machine. */
export const greetings: Readonly<Record<PersonId, { readonly desk: readonly string[]; readonly coffee: readonly string[] }>> = {
  diane: {
    desk: [
      "Oh! You came to me. That never happens. Is something wrong?",
      "{name}! Come in, come in. There's no door, but come in.",
      "Hi! I have two minutes. I had five, but I spent three of them finding out that I have two.",
    ],
    coffee: ["Coffee! Yes. I have four minutes, and this machine takes three."],
  },
  marcus: {
    desk: [
      "You have the face of someone with a question.",
      "Go ahead. I'm only waiting for a test to finish.",
      "One second. ... All right. Yes?",
      "Hello. Mind the cable.",
    ],
    coffee: ["I'm only here for the hot water."],
  },
  gwen: {
    desk: [
      "Oh good, a person! Hang on, let me finish this click. ... There.",
      "Look at this. No, don't look, it's gone. It was amazing.",
      "I was about to test something very boring. Save me.",
    ],
    coffee: ["You too? It says \"Intense\". Don't believe it."],
  },
  sam: {
    desk: [
      "Hey. Two seconds, let me save this. ... Saved. Hi.",
      "Hey. You walked all the way over here. Must be serious.",
      "Hey. What's up?",
    ],
    coffee: ["Two buttons. The left one works."],
  },
};

/** When the player comes back within a few minutes. */
export const busy: Readonly<Record<PersonId, readonly string[]>> = {
  diane: ["I'm on a call! No, you're fine. No, not you, I was talking to {name}. Yes. {They} {is|are} standing right here."],
  marcus: ["Give me ten minutes. I'm in the middle of a sentence, and it has a semicolon in it."],
  gwen: ["Again! I love it. But I have a test running, and it only works if I stare at it."],
  sam: ["Back already? Give me ten minutes. I'm holding four things in my head."],
};

/** Nice to a coworker once a day counts. After that, the same line changes nothing. */
const friendly = 1;

export const marcusTalks: readonly Choice[] = [
  { text: "What are you working on?", opinion: friendly, answer: "I'm removing code. It's the best part of the job." },
  { text: "What are you working on?", opinion: friendly, answer: "The nightly job failed at 2:13. It has failed at 2:13 every night this month. I'm starting to respect it." },
  { text: "What are you working on?", opinion: friendly, answer: "A report that's been late since 2011. Mostly I keep it company." },
];
export const marcusGoodbye: Choice = { text: "Nothing. Sorry.", opinion: 0, answer: "Nothing is fine. Nothing is underrated." };

/** "Useful by accident": true for the bank's app, and close to the cause. */
export const gwenUseful: Readonly<Record<MissionId, string>> = {
  "mission-1": "I've opened every customer who ever left us, and not one of them crashed. Loyalty is what breaks it.",
  "mission-2": "Not in the app. But I always check what happens on the last day of a month, close to midnight. It's never nothing.",
  "mission-3": "Half of my test customers have empty fields. I leave them empty on purpose. You'd be amazed what falls over.",
  "mission-4": "Five is not zero percent of anything, I checked. The app can count and it can multiply. So I'd look at what it does in between.",
  "mission-5": "Harold Nyberg has never been on that page, in any month. He has also never paid for anything. I'm not saying that those two know each other.",
  "mission-6": "Some are a cent short, and none is ever a cent too much. An honest mistake goes both ways. This one has a direction.",
  "mission-7": "I never test a price with a nice number in the middle. I go and stand right on the edge, and then one cent to the left. That's where people live.",
};
export const gwenNothingUseful = "Everything in there is strange if you look at it long enough. That's not a finding. That's just my week.";

export const gwenTalks: readonly Choice[] = [
  { text: "How do you find all these bugs?", opinion: friendly, answer: "I do what nobody would do. Then somebody does it." },
  { text: "How's the testing going?", opinion: friendly, answer: "It passed, so I'm testing it again. Passing makes me nervous." },
  { text: "Any plans for lunch?", opinion: friendly, answer: "There's soup. There's always soup. I've stopped asking what it is and started asking when it was." },
];
export const gwenGoodbye: Choice = { text: "I'm just stretching my legs.", opinion: 0, answer: "Good! Legs are important. I read that somewhere." };

export const samTalks: readonly Choice[] = [
  { text: "Any advice?", opinion: friendly, answer: "Make it fail first, on purpose. If you can't make it break, you can't know that you fixed it." },
  { text: "Any other advice?", opinion: friendly, answer: "Read the last thing that changed. It's nearly always the last thing that changed." },
  { text: "One more piece of advice?", opinion: friendly, answer: "Eat lunch. I'm serious. Half of my bugs are from before lunch." },
];
export const samWork = "The customer list, at some point. A column, probably. It's always a column.";
export const samWorkMission3 = "The customer list. It gets a Branch column today, so you'll want the newest master before you're done.";
export const samGoodbye: Choice = { text: "Just saying hi.", opinion: 0, answer: "Hi. That's allowed." };

/** Telling Diane before she asks. */
export const dianeUpdate: readonly Choice[] = [
  { text: "I have an update: it's coming along.", opinion: 2, answer: "And I didn't even have to ask! I'm going to remember this." },
  { text: "Quick update: still at it, no surprises.", opinion: 2, answer: "You're going to put me out of a job. A small part of it. The best part." },
  { text: "Another update: slow, but steady.", opinion: 2, answer: "Look at you. I'm telling the others that this is how it's done." },
];
export const dianeStuck: Choice = {
  text: "I'm stuck.",
  opinion: 0,
  stuck: true,
  answer: "Thank you for telling me before I had to ask. I'll send Marcus a note right now.",
};
export const dianeGoodbye: Choice = { text: "Just saying hello.", opinion: 0, answer: "Hello! That's lovely. I have a call." };
export const dianeNoTicket: readonly Choice[] = [
  { text: "How's your day?", opinion: friendly, answer: "I've been to four meetings, and three of them were the same one. How kind of you to ask." },
  { text: "Anything I can do?", opinion: friendly, answer: "You can stand there for a minute, so that it looks like I'm busy with you." },
];
