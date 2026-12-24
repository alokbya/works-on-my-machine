// Diane's questions in the chat (PPL-1). A mission's own questions come first, and these fill the rest of the day.

import type { CheckIn, Replies } from "./types.ts";

export const checkIns: readonly CheckIn[] = [
  {
    id: "one-line",
    text: "Hi {name}! Quick update on your ticket? One line is plenty.",
    replies: [
      { text: "Nearly done.", opinion: 2, promise: true, answer: "Two words! Even better." },
      { text: "Still reading the code.", opinion: 0, answer: "OK! Let me know when you're past the reading part." },
      { text: "I'm stuck.", opinion: -1, stuck: true, answer: "OK, no problem. I'll point Marcus at you." },
    ],
  },
  {
    id: "colors",
    text: "Me again! I'm filling in the status sheet. Green, yellow or red?",
    replies: [
      { text: "Green.", opinion: 1, answer: "Green it is. I like the look of this column." },
      { text: "Yellow.", opinion: 0, answer: "Yellow is honest. I'll write \"green-ish\"." },
      { text: "Red. I'm stuck.", opinion: -1, stuck: true, answer: "The sheet doesn't really do red. I'll send Marcus instead." },
    ],
  },
  {
    id: "agenda",
    text: "I have a call in ten minutes and your ticket is on the agenda. Anything I can say?",
    replies: [
      { text: "Say it's nearly done.", opinion: 2, promise: true, answer: "Perfect. That's exactly the kind of sentence they like." },
      { text: "Say I'm working on it.", opinion: 0, answer: "I'll say \"actively\". It adds weight." },
      { text: "Say I'm stuck.", opinion: -1, stuck: true, answer: "I'll say \"investigating\", and I'll ask Marcus to help you." },
    ],
  },
  {
    id: "no-pressure",
    text: "How are we doing? No pressure. The branch did ask, though.",
    replies: [
      { text: "Getting there. One step at a time.", opinion: 1, answer: "I'll tell the branch \"getting there\". They know what it means." },
      { text: "Too early to say.", opinion: 0, answer: "Fair. I'll tell them \"soon\" and not define it." },
      { text: "Honestly? I'm stuck.", opinion: -1, stuck: true, answer: "Thanks for saying so. Marcus has a minute. He doesn't know it yet." },
    ],
  },
  {
    id: "today-or-tomorrow",
    text: "Quick one: is this a today thing or a tomorrow thing?",
    replies: [
      { text: "A today thing.", opinion: 1, answer: "Wonderful. Writing \"today\" in pen." },
      { text: "I don't know yet.", opinion: 0, answer: "OK. Writing \"today\" in pencil." },
      { text: "A today thing, if someone helps me.", opinion: -1, stuck: true, answer: "That can be arranged. Asking Marcus now." },
    ],
  },
  {
    id: "everything",
    text: "Just making sure you have everything you need. Do you have everything you need?",
    replies: [
      { text: "Yes, thanks. It's going well.", opinion: 1, answer: "Great. That was the whole question, for once." },
      { text: "I need a quiet hour.", opinion: 0, answer: "Of course! I'll only write if it's urgent. Or if I forget." },
      { text: "I need a hint. I'm stuck.", opinion: -1, stuck: true, answer: "That I can't give you, but Marcus can. Asking him now." },
    ],
  },
  {
    id: "news",
    text: "I told someone upstairs you'd have news by now. Do you have news?",
    replies: [
      { text: "Yes: I know where to look.", opinion: 1, answer: "That counts as news." },
      { text: "No news.", opinion: 0, answer: "OK. I'll show them last week's chart again." },
      { text: "The news is that I'm stuck.", opinion: -1, stuck: true, answer: "Also news! Let me get Marcus." },
    ],
  },
  {
    id: "good-or-bad",
    text: "Between meetings, so very short: ticket? Good? Bad?",
    replies: [
      { text: "Good.", opinion: 1, answer: "Good!" },
      { text: "Medium.", opinion: 0, answer: "OK! Running." },
      { text: "Bad. I'm stuck.", opinion: -1, stuck: true, answer: "Sending Marcus. Running." },
    ],
  },
  {
    id: "percentage",
    text: "Do you have a number for me? They'd like a percentage.",
    replies: [
      { text: "80%. Nearly done.", opinion: 2, promise: true, answer: "80! I'll round it up for the slide." },
      { text: "Code doesn't really come in percentages.", opinion: 0, answer: "I know, but the slide does. I'll say 60." },
      { text: "Zero, until somebody helps me.", opinion: -1, stuck: true, answer: "I'll leave that cell empty and ask Marcus." },
    ],
  },
  {
    id: "bad-time",
    text: "Is now a bad time? I only need a quick update.",
    replies: [
      { text: "It's fine. Things are moving.", opinion: 1, answer: "Good. Sorry. Carry on!" },
      { text: "It's a bit of a bad time.", opinion: 0, answer: "Understood! I'll write a shorter message next time." },
      { text: "It's a bad time because I'm stuck.", opinion: -1, stuck: true, answer: "Then it's a good time. Marcus is good at this. Hang on." },
    ],
  },
  {
    id: "weekly-report",
    text: "Could you give me two sentences for the weekly report? One is also fine.",
    replies: [
      { text: "The ticket is understood. Work is underway.", opinion: 1, answer: "That's two! Thank you." },
      { text: "Work continues.", opinion: 0, answer: "That's what I wrote last week too." },
      { text: "I'm stuck. Please send Marcus.", opinion: -1, stuck: true, answer: "Also two. I'll leave them out of the report and get Marcus." },
    ],
  },
  {
    id: "list",
    text: "I'm going down my list, and you're on it. How is the ticket?",
    replies: [
      { text: "Steady.", opinion: 1, answer: "Steady is good. Ticking you off." },
      { text: "Slow.", opinion: 0, answer: "Slow is still a direction. Ticking you off." },
      { text: "It isn't. I'm stuck.", opinion: -1, stuck: true, answer: "Then I'm moving you to Marcus's list." },
    ],
  },
  {
    id: "under-control",
    text: "If someone asked me whether your ticket is under control, what would I say?",
    replies: [
      { text: "You'd say yes.", opinion: 1, answer: "Then I'll say yes, and think of you while I say it." },
      { text: "You'd say \"mostly\".", opinion: 0, answer: "I say that about everything." },
      { text: "You'd say I'm stuck.", opinion: -1, stuck: true, answer: "I'd say you asked for help early, which is good. Asking Marcus." },
    ],
  },
  {
    id: "chairs",
    text: "Hello from upstairs! They have better chairs. How's the ticket?",
    replies: [
      { text: "Better than my chair.", opinion: 1, answer: "Ha! I'll look into both." },
      { text: "About as good as my chair.", opinion: 0, answer: "Oh no. OK. I'll look into both." },
      { text: "Stuck. The chair is fine.", opinion: -1, stuck: true, answer: "I'll ask Marcus. He knows nothing about chairs." },
    ],
  },
  {
    id: "a-second",
    text: "Small update when you have a second? I realize I'm using the second.",
    replies: [
      { text: "Going well. Back to it.", opinion: 1, answer: "Go, go!" },
      { text: "Nothing new since last time.", opinion: 0, answer: "Noted. Nothing new on my side either, if that helps." },
      { text: "I have time. I'm stuck.", opinion: -1, stuck: true, answer: "Oh! Then I'll use the next second to ask Marcus." },
    ],
  },
  {
    id: "deadlines",
    text: "I'm moving two deadlines around. Does yours need moving?",
    replies: [
      { text: "No. It's nearly done.", opinion: 2, promise: true, answer: "Music to my ears." },
      { text: "Ask me later.", opinion: 0, answer: "I will! You know I will." },
      { text: "It needs Marcus. I'm stuck.", opinion: -1, stuck: true, answer: "Marcus I can do. Marcus is easier to move than a deadline." },
    ],
  },
];

const afterPromise: Replies = [
  { text: "It took longer than I thought. Sorry.", opinion: 1, answer: "It always does. Thank you for saying it." },
  { text: "Soon. Really.", opinion: 0, answer: "\"Soon. Really.\" I'm writing that down too." },
  { text: "I'm stuck.", opinion: -1, stuck: true, answer: "Ah. OK. That's a different update. Let me get Marcus." },
];

/** What Diane asks when the player said "nearly done" the last time, and the ticket is still open. */
export const brokenPromises: readonly CheckIn[] = [
  { id: "promise-news", text: "I passed your good news on! Now they're asking where it is. Where is it?", replies: afterPromise },
  { id: "promise-sure", text: "Earlier you sounded very sure about that ticket. How sure are we now?", replies: afterPromise },
  { id: "promise-written", text: "Remember what you told me about the ticket? I wrote it down. Is it still true?", replies: afterPromise },
  { id: "promise-nearly", text: "So, \"nearly\". I looked it up, and it's shorter than this. How is it going?", replies: afterPromise },
];

/** Diane's answers to a mission's own questions, whose replies do not come with an answer. */
export const answers = {
  good: ["Great, thank you!", "Perfect. That's all I needed.", "Lovely. Passing it on.", "Excellent. I'll tell the others."],
  neutral: ["OK! Keep me posted.", "Noted!", "Thanks. I'll ask again at some point. You know me.", "OK. That's an answer."],
  bad: ["OK. Thanks for being straight with me.", "Hm. OK.", "Right. I'll phrase it differently upstairs."],
  stuck: [
    "OK, I'll ask Marcus to help.",
    "Got it. Marcus is on his way. Well, his message is.",
    "Thanks for telling me. Marcus likes this sort of thing.",
  ],
  turnedAround: ["Oh! I was already on my way to you. Turning around.", "Got it, just as I stood up. Sitting down again!"],
} as const;
