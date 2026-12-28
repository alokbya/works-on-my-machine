// What coworkers write without a reason. Diane is friendly and busy, Marcus calm and precise, Gwen talkative and
// sometimes useful by accident, Sam brisk and kind. Each message arrives at most once a day.

import { type Chatter, at } from "./types.ts";

export const chatter: readonly Chatter[] = [
  // Gwen
  {
    id: "gwen-intense",
    from: "gwen",
    between: [at(9), at(10, 30)],
    text: "Morning! Fair warning: the coffee machine has a new setting called \"Intense\". It's the same coffee, but it beeps.",
  },
  {
    id: "gwen-designed",
    from: "gwen",
    text: "Do you know what \"works as designed\" means? I've closed three bugs with it today and I'd like to be sure.",
  },
  {
    id: "gwen-lunch",
    from: "gwen",
    between: [at(11, 15), at(12, 15)],
    text: "Someone labeled their lunch \"NOT YOURS, GWEN\". I didn't even know it was there until I read that.",
  },
  {
    id: "gwen-test",
    from: "gwen",
    text: "We have a customer whose last name is Test. Real person. Very patient about it.",
  },
  {
    id: "gwen-cyan",
    from: "gwen",
    text: "The printer says it's out of cyan. I was printing in black. We're both disappointed.",
  },
  {
    id: "gwen-window",
    from: "gwen",
    between: [at(10), at(15)],
    text: "Quick poll for the whole floor: window open or closed?",
    replies: [
      { text: "Open a crack.", opinion: 1, answer: "A diplomat! We needed one." },
      { text: "Closed, please.", opinion: 1, answer: "That's four against one. The one is Marcus." },
      { text: "I'm trying to concentrate.", opinion: -1, answer: "Right, sorry! Concentrate! I'll tell everyone you're concentrating." },
    ],
  },
  {
    id: "gwen-button",
    from: "gwen",
    text: "I've been testing the same button for an hour. I've started to feel sorry for it.",
  },
  {
    id: "gwen-odd-data",
    from: "gwen",
    text: "If you ever need odd data, ask me. I have a customer with an apostrophe, one with two birthdays and one who was born tomorrow.",
  },
  {
    id: "gwen-boring",
    from: "gwen",
    text: "I always try the boring customers last, and that's always where it breaks. Never the famous one. We have one famous one.",
  },
  {
    id: "gwen-dark",
    from: "gwen",
    between: [at(15, 40), at(16, 40)],
    text: "It's getting dark and it's barely four. I'd write it up, but I know who they'd assign it to.",
  },
  {
    id: "gwen-elevator",
    from: "gwen",
    text: "Someone in the elevator asked me what we do up here. I said we look at screens and sigh. He's from the branch. He nodded.",
  },
  {
    id: "gwen-pen",
    from: "gwen",
    text: "Did you take the good pen from the standup area? No judgment. It's just that there's only one.",
    replies: [
      { text: "Yes. I'll bring it back.", opinion: 1, answer: "An honest person! In this building!" },
      { text: "It wasn't me.", opinion: 0, answer: "That's what Sam said. Word for word." },
      { text: "There's a good pen?", opinion: 0, answer: "There WAS a good pen." },
    ],
  },
  {
    id: "gwen-meeting",
    from: "gwen",
    text: "I've been invited to a meeting called \"Meeting\". No agenda. I'm quite looking forward to it.",
  },
  {
    id: "gwen-towels",
    from: "gwen",
    text: "Heads up: the bathroom is out of paper towels. There's a sign. The sign is a paper towel.",
  },
  {
    id: "gwen-soup",
    from: "gwen",
    between: [at(12), at(13, 15)],
    text: "Soup update: it's the orange one again.",
  },
  {
    id: "gwen-sneeze",
    from: "gwen",
    text: "I just found a bug by sneezing on the keyboard. I can't reproduce it. I'm trying.",
  },
  {
    id: "gwen-wrong-window",
    from: "gwen",
    text: "Ask {name}, {they} {is|are} on that one today. {They} {looks|look} busy but {they} {doesn't|don't} bite.\n\nOh. Wrong window. Hi!",
  },
  {
    id: "gwen-useful-1",
    from: "gwen",
    mission: "mission-1",
    text: "Funny thing. I had to look up everyone who's left the bank, for a letter, and all of their pages open fine. It's the people who stay that we treat badly.",
  },
  {
    id: "gwen-useful-2",
    from: "gwen",
    mission: "mission-2",
    text: "My gym charged me on the 31st and it's missing from my statement. The last day of the month is cursed. I test it first, always, and I'm always right.",
  },
  {
    id: "gwen-useful-3",
    from: "gwen",
    mission: "mission-3",
    text: "Did you know there are customers nobody has ever contacted? Not once. No date, nothing. It sounds peaceful.",
  },
  {
    id: "gwen-useful-4",
    from: "gwen",
    mission: "mission-4",
    text: "I split a pizza with my sister, and she says that 3 of 8 slices is \"basically nothing\". She'd be good at whole numbers.",
  },
  {
    id: "gwen-useful-5",
    from: "gwen",
    mission: "mission-5",
    text: "My library lists who has a book out. I've read everything they have, and so I'm not on the list. It feels personal.",
  },

  // Sam
  {
    id: "sam-chair",
    from: "sam",
    text: "If your chair sinks, pull the lever up twice. Nobody tells you that. It took me a year.",
  },
  {
    id: "sam-advice",
    from: "sam",
    between: [at(9), at(12)],
    text: "Commit early, push when it's green. That's all the advice I have. The rest is typing.",
  },
  {
    id: "sam-sandwich",
    from: "sam",
    between: [at(11, 30), at(12, 10)],
    text: "Going down for sandwiches in ten. Want one?",
    replies: [
      { text: "Yes please. Anything but egg.", opinion: 1, answer: "Good call on the egg." },
      { text: "No thanks, I brought lunch.", opinion: 0, answer: "Organized. Respect." },
      { text: "No time for lunch.", opinion: -1, answer: "There's always time for a sandwich. But OK." },
    ],
  },
  {
    id: "sam-egg",
    from: "sam",
    between: [at(12, 25), at(13, 30)],
    text: "Leftover sandwich on the filing cabinet, for whoever wants it. It's egg. Nobody ordered egg.",
  },
  {
    id: "sam-first-try",
    from: "sam",
    text: "My build passed on the first try. I don't trust it. Running it again.",
  },
  {
    id: "sam-first-day",
    from: "sam",
    between: [at(9), at(12, 30)],
    text: "On my first day with real tickets I deleted a page. An important one. So whatever happens today, you're doing fine.",
  },
  {
    id: "sam-mule",
    from: "sam",
    text: "If Build Mule looks frozen, it isn't. It's thinking. Give it a minute.",
  },
  {
    id: "sam-temp",
    from: "sam",
    text: "I named a variable \"temp\" in March. It's November. It has its own tests now.",
  },
  {
    id: "sam-headphones",
    from: "sam",
    text: "Headphones on for a bit. If something is on fire, wave.",
  },
  {
    id: "sam-blanket",
    from: "sam",
    between: [at(14), at(16)],
    text: "It gets cold on the window side after three. There's a blanket in the cabinet. I can't call it clean, but it's a blanket.",
  },
  {
    id: "sam-network",
    from: "sam",
    text: "Is the network slow for you too, or is it me?",
    replies: [
      { text: "Slow here too.", opinion: 0, answer: "Good. I mean, bad. But good." },
      { text: "Fine here.", opinion: 0, answer: "So it's me. OK. Restarting. See you in an hour." },
      { text: "Try turning it off and on.", opinion: 1, answer: "I walked right into that." },
    ],
  },
  {
    id: "sam-release",
    from: "sam",
    text: "Nice thing about Tuesdays: no releases. We tried it once.",
  },
  {
    id: "sam-drill",
    from: "sam",
    text: "There's a fire drill on Thursday. If the alarm goes off today, that's a different thing.",
  },
  {
    id: "sam-new-person",
    from: "sam",
    text: "Someone from the branch called and asked for \"the new person\". I said {their} name is {name} and {they} {is|are} busy. You're welcome.",
  },
  {
    id: "sam-useful-3",
    from: "sam",
    mission: "mission-3",
    text: "I'm changing the customer list today, too. It's a small change. If Git grumbles at you, that's me. Sorry in advance.",
  },

  // Marcus
  {
    id: "marcus-clock",
    from: "marcus",
    text: "The clock on the wall is four minutes fast. The one on the server isn't. Use the server's.",
  },
  {
    id: "marcus-change-back",
    from: "marcus",
    text: "If you change something and don't know why it works, change it back. Then find out.",
  },
  {
    id: "marcus-comment",
    from: "marcus",
    text: "If you find a comment in that code that's still true, please leave it where it is. There are two.",
  },
  {
    id: "marcus-tea",
    from: "marcus",
    between: [at(14), at(15, 50)],
    text: "I'm making tea. The kettle holds three cups. Would you like the third?",
    replies: [
      { text: "Yes, thank you.", opinion: 1, answer: "Four minutes." },
      { text: "Is it the good tea?", opinion: 1, answer: "It's the only tea. So, yes." },
      { text: "No, thank you.", opinion: 0, answer: "Then I'll drink two, and regret it." },
    ],
  },
  {
    id: "marcus-right-again",
    from: "marcus",
    text: "I didn't believe an error message this morning. It was right. It's usually right.",
  },
  {
    id: "marcus-rowkeeper",
    from: "marcus",
    text: "Rowkeeper runs whatever you type and never asks whether you're sure. I mention it for no particular reason.",
  },
  {
    id: "marcus-third",
    from: "marcus",
    text: "You don't need to understand all of that code. I don't, and I wrote a third of it.",
  },
  {
    id: "marcus-list",
    from: "marcus",
    between: [at(11), at(16, 40)],
    text: "There were two bugs on my list this morning. I fixed one. Now there are three.",
  },
  {
    id: "marcus-five",
    from: "marcus",
    between: [at(15, 50), at(16, 35)],
    text: "I leave at five. Not at ten past. If you need something from me, now is a good time to find out.",
  },
  {
    id: "marcus-useful-2",
    from: "marcus",
    mission: "mission-2",
    text: "When the ticket and a test disagree, don't assume that the test is right. Somebody typed that number too.",
  },
  {
    id: "marcus-useful-6",
    from: "marcus",
    mission: "mission-6",
    text: "0.1 + 0.2 is 0.30000000000000004. I had that on a mug once. The number didn't fit on the mug.",
  },
  {
    id: "marcus-useful-7",
    from: "marcus",
    mission: "mission-7",
    text: "\"Up to ten\" and \"under ten\" are two different numbers. I've been in a meeting about that. It lasted up to an hour, or under one.",
  },

  // Diane
  {
    id: "diane-welcome",
    from: "diane",
    between: [at(9), at(10, 30)],
    text: "Welcome to your first real day of code! Ask me anything, any time. Ideally not between ten and twelve. Or one and three.",
  },
  {
    id: "diane-invite",
    from: "diane",
    text: "Please ignore the invite I just sent. And the one that cancels it.",
  },
  {
    id: "diane-end-of-day",
    from: "diane",
    between: [at(10), at(16)],
    text: "Not about the ticket! When someone says \"end of day\", what time is that? I'm settling something.",
    replies: [
      { text: "Five.", opinion: 0, answer: "Thank you. That's what I said." },
      { text: "Midnight.", opinion: 0, answer: "Interesting. Please don't say that upstairs." },
      { text: "When the work is done.", opinion: 1, answer: "Oh, that's going on a slide." },
    ],
  },
  {
    id: "diane-cake",
    from: "diane",
    text: "There's cake upstairs for someone's anniversary. I don't know whose. Nobody up here does either.",
  },
  {
    id: "diane-meetings",
    from: "diane",
    between: [at(11), at(16, 40)],
    text: "I just came out of a meeting about having fewer meetings. We're continuing on Friday.",
  },
  {
    id: "diane-survey",
    from: "diane",
    text: "Could you fill in the training survey at some point? It's four questions. The fourth has nineteen parts.",
  },
  {
    id: "diane-projector",
    from: "diane",
    between: [at(13), at(16)],
    text: "Does anyone know why the projector only shows the left half? I'm presenting the right half.",
  },
  {
    id: "diane-bicycle",
    from: "diane",
    between: [at(9, 20), at(12)],
    text: "Is the bicycle by the front door yours? It's fine! The building just wrote me a very long email about it.",
    replies: [
      { text: "It's mine. Sorry about that.", opinion: 1, answer: "Don't be! I only read the first page." },
      { text: "It's locked to the bike rack.", opinion: 0, answer: "That's what I told them. They'd like a photo." },
      { text: "What bicycle?", opinion: -1, answer: "The one with your name on it." },
    ],
  },
  {
    id: "diane-thanks",
    from: "diane",
    between: [at(14), at(14, 50)],
    text: "Thanks for all your hard work today, everyone! (I'm sending this at two so that I don't forget at five.)",
  },
  {
    id: "diane-badge",
    from: "diane",
    text: "I forgot my badge, so I'm borrowing Gwen's. If anybody asks, I'm Gwen.",
  },
  {
    id: "diane-upstairs",
    from: "diane",
    text: "This is what I wrote upstairs: \"{name} is on it, and {they} {has|have} everything {they} {needs|need}.\" So please have everything you need!",
  },
];

/** After something that the whole team can see. Each arrives once. */
export const reactions = {
  /** For the first, second and third closed ticket. */
  ticketClosed: [
    { from: "diane", text: "The ticket is closed! I've told everyone. I may have told some people twice." },
    { from: "gwen", text: "I spent ten minutes trying to break your fix and couldn't. I'm a little annoyed and very proud." },
    { from: "marcus", text: "That was the third one. I've had weeks with fewer, and I was busy in all of them." },
  ],
  /** The same after 5 pm, when everyone is at home. */
  ticketClosedLate: [
    { from: "marcus", text: "I saw the ticket close. Good. Now you close." },
    { from: "sam", text: "Saw it go green from my couch. Nice. Go home." },
    { from: "diane", text: "I just got the email that your ticket is closed. At this hour! Thank you. Go home!" },
  ],
  /** For the first, second and third ticket of the day, when the test site works and the ticket is still open. */
  solved: [
    { from: "gwen", text: "I just tried your fix on the test site and it holds. You can close that ticket, you know. It's the good part." },
    { from: "gwen", text: "Test site looks right to me now. If you don't close the ticket soon, Diane will find it." },
    { from: "sam", text: "It works on the test site. Close the ticket before someone adds a comment to it." },
  ],
  firstFailedBuild: { from: "sam", text: "Saw Build Mule go red. Read the log from the top, not the bottom. Everyone starts at the bottom." },
  secondFailedBuild: { from: "gwen", text: "Build Mule just emailed everyone about you. Don't worry, nobody opens those. I open those." },
  firstGoodBuild: { from: "marcus", text: "That was your first green build. There's no ceremony. But I noticed." },
  duck: { from: "sam", text: "I can hear you explaining things over there. No judgment. Is the duck free later?" },
  conflict: { from: "sam", text: "That merge conflict is with me, isn't it? We both added something in the same spot. Neither of us is wrong. Keep yours and keep mine." },
} as const satisfies Record<string, Remark | readonly Remark[]>;

interface Remark extends Pick<Chatter, "from" | "text"> {}

/** After 5 pm, when everyone writes from home. `after` counts minutes from 5 pm. */
export const lateMessages: readonly (Omit<Chatter, "between" | "mission"> & {
  readonly after: number;
  /** Only while a ticket is open. */
  readonly needsTicket?: true;
})[] = [
  {
    id: "late-train",
    from: "marcus",
    after: 12,
    needsTicket: true,
    text: "I'm on the train. There's signal until the tunnel. Are you stuck, or just staying?",
    replies: [
      { text: "I'm stuck.", opinion: 0, stuck: true, answer: "All right. One moment. I'm typing with one thumb." },
      { text: "Just staying.", opinion: 0, answer: "Then turn off the big lights when you go. The switch is behind the plant." },
      { text: "Both.", opinion: 0, stuck: true, answer: "Honest. One moment." },
    ],
  },
  {
    id: "late-sandwich",
    from: "sam",
    after: 38,
    text: "Did you eat? There's still an egg sandwich on the filing cabinet. Nobody's proud of it, but it's there.",
  },
  {
    id: "late-green",
    from: "diane",
    after: 70,
    text: "Your light is still green in Deskside. Go home when you can! It'll all be there tomorrow. (How is it going, though?)",
  },
  {
    id: "late-film",
    from: "gwen",
    after: 112,
    text: "I'm watching a film about a bank robbery, and their customer page loads FINE.",
  },
  {
    id: "late-cleaners",
    from: "marcus",
    after: 152,
    text: "The cleaners come at eight. They unplug things. Save your work.",
  },
  {
    id: "late-delete",
    from: "gwen",
    after: 215,
    text: "Can't sleep. Did you know there's a test customer called \"Do Not Delete\"? I've wanted to for years.",
  },
  {
    id: "late-bed",
    from: "sam",
    after: 295,
    text: "Still green? Commit what you have and go to bed. It compiles better in the morning.",
  },
  {
    id: "late-budget",
    from: "diane",
    after: 375,
    text: "I'm only awake because of the budget. You have no such excuse. See you at standup!",
  },
];
