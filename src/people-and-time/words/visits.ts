// What people say at the player's desk (PPL-2, PPL-3).

import type { Choice, DropIn, VisitTopic } from "./types.ts";

/** Diane's first words after an unanswered message. */
export const openings = [
  "Knock knock. I sent you a message, but I thought I'd save you the typing.",
  "Hi! I was just passing by. I wasn't, actually. I came here.",
  "Hello! I could see that you're online, so I came to check that you're also here.",
  "Sorry, sorry. One minute. Did my message arrive?",
  "I know, I know. But you didn't answer, and I'm a worrier.",
  "Don't get up. Well. Do turn around.",
  "Hello again. I've had three coffees and no reply.",
  "Is Deskside broken on your side? No? Oh. Well, I've walked here now.",
  "Me again! In person this time. It's the premium version.",
  "I was going to send another message, but that felt like a lot of messages.",
] as const;

/** When the player is explaining something to the rubber duck. */
export const duringDuck = [
  "Oh! You're in a meeting. I can wait until the duck is finished.",
  "Don't stop because of me. What does the duck think?",
] as const;

/** When she had to wait at an empty desk. */
export const waited = [
  "Ah, there you are! I've only been here a minute. I've read all your sticky notes.",
  "You're back! I was going to leave a note, but I couldn't find a pen. There used to be a good one.",
  "Oh good. I was starting to look like the person who works here.",
  "There you are. I moved your mouse a little so that your screen wouldn't lock.",
] as const;

/** When she had to wait for more than ten minutes. */
export const waitedLong = [
  "You're back! I answered your phone. It was for whoever sat here before you.",
  "I took a call at your desk. And then another one. You're right about this chair.",
  "There you are! I've had a whole meeting here. You were mentioned.",
] as const;

/** When the player walks up to her while she is on her way. */
export const onHerWay = [
  "Oh, perfect. I was just on my way to you.",
  "Look at that, we meet in the middle. I had a question.",
] as const;

/** After a long silence at the desk. */
export const givesUp = [
  "You're deep in thought. I'll come back when you're out of it.",
  "I'm going to take that as \"in progress\". Bye!",
  "OK. I'll... put you down as yellow.",
] as const;

const stuck = (text: string, answer: string): Choice => ({ text, opinion: -1, answer, stuck: true });

export const topics: readonly VisitTopic[] = [
  {
    id: "where-are-we",
    rounds: [
      {
        ask: "So, the ticket. Where are we?",
        choices: [
          { text: "Closer than this morning.", opinion: 1, answer: "Closer is good. I like closer." },
          { text: "Still looking for the cause.", opinion: 0, answer: "That's a phase. I know that phase." },
          stuck("I'm stuck, to be honest.", "Then I'm glad I walked over. I'll send Marcus your way."),
        ],
      },
      {
        ask: "And if someone upstairs asks me for a date?",
        choices: [
          { text: "Tell them today.", opinion: 1, answer: "Today! They'll be thrilled. They won't show it." },
          { text: "Tell them I'll let you know.", opinion: 0, answer: "That's what I always tell them. All right. Back to it!" },
          { text: "Tell them to ask me.", opinion: -1, answer: "Oh, you don't want that. You really don't. OK. Bye!" },
        ],
      },
    ],
  },
  {
    id: "next-meeting",
    rounds: [
      {
        ask: "I just need one line for my next meeting. What do I write?",
        choices: [
          { text: "Write that it's going well.", opinion: 1, answer: "\"Going well.\" I'll underline it." },
          { text: "Write \"in progress\".", opinion: 0, answer: "It's been \"in progress\" since before you worked here." },
          stuck("Write that I need help.", "I'll write \"collaborating\", and I'll go and get Marcus."),
        ],
      },
      {
        ask: "Is there anything I can do to speed things up?",
        choices: [
          { text: "No, but thanks for asking.", opinion: 1, answer: "That's what I'm here for. That and the meetings." },
          { text: "Fewer messages would help.", opinion: 0, answer: "Noted! I'll send you a message about it." },
          { text: "You could stop asking.", opinion: -2, answer: "Ha. Ha! ... I'll let you work." },
        ],
      },
    ],
  },
  {
    id: "show-me",
    rounds: [
      {
        ask: "Can you show me? Just quickly. I won't touch the screen.",
        choices: [
          { text: "Sure. It's this part here.", opinion: 1, answer: "Mm. Mm-hm. I understand none of that, and it looks great." },
          { text: "There's not much to see yet.", opinion: 0, answer: "That's all right. I'll imagine it." },
          stuck("I would, but I'm stuck.", "Stuck where? No, don't tell me, tell Marcus. I'll get him."),
        ],
      },
      {
        ask: "Is it supposed to be red like that?",
        choices: [
          { text: "For now, yes.", opinion: 1, answer: "\"For now.\" Good answer. I'm taking that one with me." },
          { text: "No.", opinion: 0, answer: "OK! I'll pretend I didn't see it." },
          { text: "Could you stand a little further back?", opinion: -1, answer: "Of course. Personal space. We had a training about it." },
        ],
      },
    ],
  },
  {
    id: "first-day",
    rounds: [
      {
        ask: "How's your day? Really. And then also: how's the ticket?",
        choices: [
          { text: "Good. And also good.", opinion: 1, answer: "Both! You're my easiest conversation today." },
          { text: "Long. And not done.", opinion: 0, answer: "Both normal. I'd worry if you said \"easy\"." },
          stuck("Fine. But the ticket is winning.", "It happens to everyone. It happens to Marcus, and he'll say so. I'll ask him."),
        ],
      },
      {
        ask: "And do you have everything? Chair? Badge? The thing for the door?",
        choices: [
          { text: "I have everything, thanks.", opinion: 1, answer: "Wonderful. Then I'm late for something. Bye!" },
          { text: "What thing for the door?", opinion: 0, answer: "Hm. I'll find out. Stay inside until then." },
          { text: "All I need is a quiet hour.", opinion: 0, answer: "Say no more. Literally. I'm going." },
        ],
      },
    ],
  },
  {
    id: "short-straw",
    rounds: [
      {
        ask: "I drew the short straw, so I'm the one asking: is it going to be today?",
        choices: [
          { text: "I think so.", opinion: 1, answer: "I'll take \"think\". \"Think\" is strong." },
          { text: "I can't promise that.", opinion: 0, answer: "That's honest. I can't repeat it, but it's honest." },
          stuck("Not without help. I'm stuck.", "OK. Help I can do. Marcus, specifically."),
        ],
      },
      {
        ask: "What should I tell the branch?",
        choices: [
          { text: "That we're sorry, and we're on it.", opinion: 1, answer: "Oh, that's nice. They never get the \"sorry\"." },
          { text: "That these things take time.", opinion: 0, answer: "They'll say they had time last week. But OK." },
          { text: "Nothing.", opinion: -1, answer: "I've tried telling them nothing. They call back." },
        ],
      },
    ],
  },
  {
    id: "two-minutes",
    rounds: [
      {
        ask: "Two minutes. I timed it. What's the situation?",
        choices: [
          { text: "I have an idea. I'm trying it out.", opinion: 1, answer: "An idea! I'll say \"approach\". It's more expensive." },
          { text: "Reading. Lots of reading.", opinion: 0, answer: "Nobody ever puts that in the job ad." },
          stuck("The situation is that I'm stuck.", "Then that's one minute. Marcus gets the other one."),
        ],
      },
      {
        ask: "That's one minute. Is there anything you want to ask me?",
        choices: [
          { text: "How's your day going?", opinion: 1, answer: "Oh! Nobody asks that. It's... busy. Thank you, {name}." },
          { text: "No, I'm good.", opinion: 0, answer: "Then I'm giving you fifty seconds back. Use them well." },
          { text: "When's the next check-in?", opinion: -1, answer: "That depends a little on this one." },
        ],
      },
    ],
  },
  {
    id: "yellow",
    rounds: [
      {
        ask: "I have your ticket down as yellow. Should I be worried?",
        choices: [
          { text: "No. It's turning green.", opinion: 1, answer: "There's a light green! I never get to use the light green." },
          { text: "A little, maybe.", opinion: 0, answer: "I'm always a little worried. So no change there." },
          stuck("Yes. I'm stuck.", "OK. I'm not worried, I'm just walking faster. I'll get Marcus."),
        ],
      },
      {
        ask: "And is anything blocking you? That one's from a form.",
        choices: [
          { text: "Nothing's blocking me.", opinion: 1, answer: "Then I can leave the big box empty. I love an empty box." },
          { text: "I'm not sure yet.", opinion: 0, answer: "There's a box for that too. There's a box for everything." },
          { text: "Only this conversation.", opinion: -1, answer: "I'll write \"none\"." },
        ],
      },
    ],
  },
  {
    id: "obviously",
    rounds: [
      {
        ask: "I won't stay long. It's about the ticket, obviously.",
        choices: [
          { text: "It's moving. Slowly, but it's moving.", opinion: 1, answer: "Slow is my favorite speed. Slow doesn't break things." },
          { text: "Nothing new yet.", opinion: 0, answer: "Nothing new. OK. I'll say it with more confidence." },
          stuck("Good timing. I'm stuck.", "Then you get Marcus. He's better than me at this. Don't tell him."),
        ],
      },
      {
        ask: "Would it help if I set up a short meeting about it?",
        choices: [
          { text: "Thanks, but I'd rather finish it.", opinion: 1, answer: "That's the best reason not to have a meeting I've heard all week." },
          { text: "Maybe tomorrow.", opinion: 0, answer: "Tomorrow. Thirty minutes. I'll invite nobody." },
          { text: "Please don't.", opinion: -1, answer: "Right. No. Of course. I'll... go and unsend it." },
        ],
      },
    ],
  },
  {
    id: "as-a-customer",
    rounds: [
      {
        ask: "Say I'm a customer, and I've been waiting for this ticket. What would you tell me?",
        choices: [
          { text: "That it won't be long now.", opinion: 1, answer: "I'd believe you. I'd also call again tomorrow." },
          { text: "That we're looking into it.", opinion: 0, answer: "As a customer, I've heard that before." },
          stuck("That I'm stuck.", "Never tell them that. Tell Marcus. I'll go and get him."),
        ],
      },
      {
        ask: "And as your manager, what would you tell me?",
        choices: [
          { text: "The same, without the hold music.", opinion: 1, answer: "Ha! They should put you on the phones. No, they shouldn't." },
          { text: "The same.", opinion: 0, answer: "Consistent. Good. OK!" },
          { text: "That I'd be faster if I could work.", opinion: -1, answer: "Right. Yes. That's... yes. Going." },
        ],
      },
    ],
  },
  {
    id: "checking-in",
    rounds: [
      {
        ask: "I'm not checking up on you. I'm checking in. There was a course about the difference.",
        choices: [
          { text: "Then I'm checking in too. It's going fine.", opinion: 1, answer: "See? That's exactly how they did it in the video." },
          { text: "It's going. That's all I have.", opinion: 0, answer: "\"It's going.\" The video didn't cover that one." },
          stuck("Then please check in with Marcus. I'm stuck.", "I will. He'll love it. He won't say so."),
        ],
      },
      {
        ask: "Last question, and then I'm gone. Is it the computer or is it the code?",
        choices: [
          { text: "It's the code.", opinion: 1, answer: "Oh good. I couldn't get you a new computer until March." },
          { text: "A bit of both.", opinion: 0, answer: "It's always a bit of both. OK! Gone!" },
          { text: "Right now it's the interruptions.", opinion: -1, answer: "Oh, those. Everybody says that. Anyway!" },
        ],
      },
    ],
  },
];

/** Visits without a reason, after the joking introduction: coworkers chat, sometimes usefully. */
export const dropIns: readonly DropIn[] = [
  {
    id: "drop-gwen-notes",
    person: "gwen",
    ask: "You're the one who wants to break things! I break things for a living. We should compare notes.",
    choices: [
      { text: "What's the best thing you ever broke?", opinion: 1, answer: "The date picker. I asked it for the 31st of every month, and it gave me one in February." },
      { text: "Nothing broken yet. Give me an hour.", opinion: 1, answer: "That's the spirit. I'll be watching. Professionally." },
      { text: "Sorry, I'm in the middle of something.", opinion: 0, answer: "The middle is the best part! OK. I was never here." },
    ],
  },
  {
    id: "drop-sam-line",
    person: "sam",
    ask: "Quick thing. I liked your line at standup. Diane wrote it down, though. Just so you know.",
    choices: [
      { text: "Should I be worried?", opinion: 1, answer: "No. She writes everything down. She can't read her own handwriting." },
      { text: "Good. I meant it.", opinion: 1, answer: "Good. Keep backups." },
      { text: "Sorry, I have to finish this.", opinion: 0, answer: "No, right, go. Good luck." },
    ],
  },
  {
    id: "drop-gwen-smudge",
    person: "gwen",
    ask: "Can I borrow your eyes for a second? On this printout, is that an L or a one?",
    choices: [
      { text: "It's a one.", opinion: 0, answer: "Then the last two years make a lot more sense." },
      { text: "It's an L.", opinion: 0, answer: "Then I owe someone in accounting an apology." },
      { text: "I think it's a smudge.", opinion: 1, answer: "It IS a smudge! Oh, you're good." },
    ],
  },
  {
    id: "drop-sam-stand",
    person: "sam",
    ask: "You look like someone who hasn't stood up in two hours. This is me, telling you to stand up at some point.",
    choices: [
      { text: "Good idea. I'll take a walk.", opinion: 1, answer: "Walk past the windows. People come back with ideas. Not me. Other people." },
      { text: "In a minute.", opinion: 0, answer: "That's what I said in 2012. My back remembers." },
      { text: "I'm fine.", opinion: 0, answer: "OK. The offer stands. Unlike you." },
    ],
  },
  {
    id: "drop-gwen-two-things",
    person: "gwen",
    ask: "Two things. One: there's half a cake by the coffee machine. Two: I've forgotten two.",
    choices: [
      { text: "Was it about the app?", opinion: 1, answer: "It was! Try it with the customers nobody ever tries. That's all. That was two." },
      { text: "One is enough. Thank you.", opinion: 1, answer: "That's what I said about the cake, and then I had another one." },
      { text: "Can it wait?", opinion: 0, answer: "It'll have to. I don't know what it is." },
    ],
  },
];
