// Everything that is said at the two standups. Text about the player uses the placeholders of
// src/shared/player-text.ts, so that names, pronouns and verbs are always right (DAY-4).

import type { PersonId } from "../shared/people.ts";
import type { GameState } from "../shared/state.ts";
import type { Introduction, Update } from "../shared/story.ts";
import { type DayResult, isLiked, type Outcome } from "./score.ts";
import type { DayFacts, Morning } from "./state.ts";

export interface Line {
  /** Null: nobody speaks. The text describes what happens. */
  readonly speaker: PersonId | "player" | null;
  readonly text: string;
}

const NUMBERS = ["none", "one", "two", "three"] as const;
export const inWords = (count: number): string => NUMBERS[count] ?? String(count);
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

// The first standup (DAY-5, STU-1)

export const INTRODUCTIONS: readonly { readonly id: Introduction; readonly manner: string; readonly text: string }[] = [
  { id: "confident", manner: "Confident", text: "Give me the hard ones." },
  { id: "modest", manner: "Modest", text: "I'll probably have questions." },
  { id: "joking", manner: "Joking", text: "I finally have access to break things." },
];

function queueOf(total: number): string {
  return total === 1
    ? "there's one small ticket in {their} queue"
    : `there are ${inWords(total)} small tickets in {their} queue. One at a time is fine`;
}

export const firstStandup = (total: number): readonly Line[] => [
  { speaker: "diane", text: "Morning, everyone. Let's keep this short. At 9:30 I have a meeting about having fewer meetings." },
  { speaker: "marcus", text: "The interest rounding is fixed. We were off by one cent. Finding the cent took two days." },
  {
    speaker: "gwen",
    text: "I'm testing the branch app in the old browser, because four branches still use it. They love it. Also, the printer on two is making the noise again.",
  },
  { speaker: "sam", text: "I'm still on the customer list. The branches want one more column. They also wanted one more column last Tuesday." },
  {
    speaker: "diane",
    text: `And {name} starts writing code today. You all know {them} from training. {They} {has|have} the customer lookup app, and ${queueOf(total)}.`,
  },
  { speaker: "diane", text: "{name}, do you want to say something? It doesn't have to be a speech. Last time it became a speech." },
];

const REACTIONS: Readonly<Record<Introduction, readonly Line[]>> = {
  confident: [
    { speaker: "marcus", text: "There's a job on the server that nobody has touched since 2009. {They} can have it." },
    { speaker: "diane", text: "\"Give me the hard ones.\" I love that. I'm writing it down." },
    { speaker: "gwen", text: "She really is writing it down." },
  ],
  modest: [
    { speaker: "marcus", text: "Good. Ask them early. The first answer is free." },
    { speaker: "sam", text: "After that he breathes in before he answers." },
    { speaker: "diane", text: "And I'll check in now and then, so that {they} {doesn't|don't} get stuck. Only quick ones. I'm around all day." },
  ],
  joking: [
    { speaker: "gwen", text: "Finally. I've been breaking things alone for six years." },
    { speaker: "sam", text: "I took down the branch app in my second week. People still bring it up. Mostly Gwen." },
    { speaker: "diane", text: "On the test site, please. {They} can break anything {they} {likes|like} on the test site." },
  ],
};

export const reactionsTo = (introduction: Introduction): readonly Line[] => [
  { speaker: "player", text: INTRODUCTIONS.find(({ id }) => id === introduction)!.text },
  ...REACTIONS[introduction],
  { speaker: "diane", text: "Okay, that's standup. The first ticket is in the queue. Thanks, everybody." },
];

// The final standup (STU-2)

/** How far the player is, in the words that the player would use. */
export interface Progress extends DayResult {
  /** The ticket that the player works on now, if there is one. */
  readonly open: { readonly problemSeen: boolean } | null;
  /** How many tickets are open. Since PC-11, it can be more than one. */
  readonly started: number;
}

const SIX_PM = 18 * 60;
const FIVE_PM = 17 * 60;

function gwensNews({ leftAt }: DayFacts): Line {
  if (leftAt !== null && leftAt >= SIX_PM) {
    return { speaker: "gwen", text: "The night guard asked me who {name} is. I said {they} {is|are} new, and that the lights are supposed to go off." };
  }
  if (leftAt !== null && leftAt < FIVE_PM) {
    return { speaker: "gwen", text: "I saw {name} go home before five, with an empty queue. I didn't know we could do that." };
  }
  return { speaker: "gwen", text: "The printer on two has stopped making the noise. It has also stopped printing." };
}

/** PC-11: Marcus likes to be here before everybody else. */
export function marcusMorning(state: GameState, { merged, left, reopened = [] }: Morning): readonly Line[] {
  const lines: Line[] = [];
  const say = (text: string) => lines.push({ speaker: "marcus", text });
  const [one, several] = [merged.length === 1, inWords(merged.length)];
  if (merged.length > 0) {
    const isDone = merged.every((ticket) => ticket === null || state.missions[ticket].status === "closed");
    say(`I came in at seven, when it's quiet here. {name} had left ${one ? "a pull request" : `${several} pull requests`}, so I read ${one ? "it" : "them"} and merged ${one ? "it" : "them"}. ${isDone
      ? "The test site is happy."
      : `Build Mule was happy. The test site ${one ? "still has the problem" : "still has a problem"}, so not every merge closed a ticket.`}`);
  }
  if (left.length > 0) {
    const others = merged.length > 0 ? "The other one" : left.length === 1 ? "{name}'s pull request" : "{name}'s pull requests";
    const areOpen = left.length === 1 ? "is still open" : "are still open";
    say(`${merged.length > 0 && left.length > 1 ? "The others" : others} ${areOpen}. ${left.includes("conflict")
      ? "There's a conflict with master in there, and I don't decide what stays of somebody else's lines."
      : left.includes("build") ? "The build is red, and I don't merge red. Not even at seven."
        : "I ran out of quiet."}`);
  }
  if (reopened.length > 0) {
    say(reopened.length === 1
      ? "One ticket said that it was closed. I've opened it again, because the problem hadn't heard about it."
      : `${capital(inWords(reopened.length))} tickets said that they were closed. I've opened them again, because the problems hadn't heard about it.`);
  }
  return lines;
}

export function finalStandup(state: GameState, progress: Progress, facts: DayFacts, morning: Morning): readonly Line[] {
  return [
    {
      speaker: "diane",
      // The opinion is hidden. This line is the only sign of it before the player chooses an update.
      text: isLiked(progress)
        ? "Morning, everyone. {name}, that coffee is for you. It's from the machine, so it's mostly a gesture."
        : "Morning, everyone. {name}, I'd like to hear about your day in a minute. With details.",
    },
    { speaker: "marcus", text: "I found another cent. I'd rather not talk about it." },
    ...marcusMorning(state, morning),
    gwensNews(facts),
    {
      speaker: "sam",
      text: state.missions["mission-3"].status === "closed"
        ? "The customer list has both new columns. We edited the same file on the same day, and everybody is still speaking."
        : "The customer list is done. I said that yesterday too, but today it's true.",
    },
    { speaker: "diane", text: "Good. {name}, how did yesterday go?" },
  ];
}

function honestUpdate({ closed, total, open, started }: Progress): string {
  if (closed === total) {
    return total === 1
      ? "The ticket is closed, and the fix is on the test site."
      : `${total === 2 ? "Both" : `All ${inWords(total)}`} tickets are closed, and the fixes are on the test site.`;
  }
  const notStarted = total - closed - started;
  const which = closed === 0 ? (total === 1 ? "it" : "the first one") : "the next one";
  return [
    closed === 0
      ? `I didn't close ${total === 1 ? "the ticket" : "any of the tickets"}.`
      : `I closed ${inWords(closed)} of the ${inWords(total)} tickets.`,
    started > 1 ? `I've started ${started === total ? "all of them" : started === total - closed ? "the others" : `${inWords(started)} ${closed > 0 ? "more" : "of them"}`}, but the problems aren't gone.` : open && (open.problemSeen
      ? `I've seen the problem in ${which}, but it isn't fixed.`
      : `I haven't found the problem in ${which} yet.`),
    notStarted > 0 && `I didn't get to the ${notStarted === 1 ? "last one" : "others"}.`,
  ].filter(Boolean).join(" ");
}

function vagueUpdate({ closed, total }: Progress): string {
  if (closed === total) {
    return "It was a full day. There was a lot of movement on the ticket side, and overall I'd say we're in a strong place.";
  }
  return closed === 0
    ? "It was more of a groundwork day. I built up a lot of context, on several fronts, and I'm in a strong position for today."
    : "It was a productive day. I made real progress on several fronts, and things are starting to come together.";
}

export const updatesFor = (progress: Progress): readonly { readonly id: Update; readonly manner: string; readonly text: string }[] => [
  { id: "straightforward", manner: "Straightforward", text: honestUpdate(progress) },
  { id: "roundabout", manner: "Roundabout", text: vagueUpdate(progress) },
];

function answerTo(outcome: Outcome, { closed, total, introduction }: Progress): readonly Line[] {
  const askedForHardOnes = introduction === "confident";
  switch (outcome) {
    case "clear":
      if (closed === total) {
        return [
          { speaker: "diane", text: "Done, or done done?" },
          { speaker: "marcus", text: "Done done. I looked." },
          { speaker: "gwen", text: "I've been trying to break it since eight. I'm taking it personally." },
          { speaker: "diane", text: "Then that's my favorite update this week. I know it's only Wednesday." },
        ];
      }
      return [
        ...(askedForHardOnes
          ? [{ speaker: "diane", text: "I have a note here from yesterday. It says \"Give me the hard ones.\"" } as const]
          : []),
        closed === 0
          ? { speaker: "marcus", text: "In my first week I closed one ticket. It was the wrong ticket." }
          : { speaker: "marcus", text: "The part that's done is good. I'll sit with {them} for the rest." },
        { speaker: "diane", text: "Okay. Thanks for saying it in plain words. That's something I can plan around." },
      ];
    case "gets-by":
      return [
        { speaker: "diane", text: "Great. I love the momentum." },
        { speaker: "sam", text: "What's a front?" },
        { speaker: "diane", text: askedForHardOnes ? "It's one of the hard ones, Sam. Okay, who's next?" : "It means it's going well, Sam. Okay, who's next?" },
        { speaker: null, text: "Marcus looks at you a little longer than he needs to. Then standup is over." },
      ];
    case "falls-apart":
      return [
        { speaker: "diane", text: "Good. So which tickets are closed?" },
        { speaker: "player", text: "That depends a little on what we mean by \"closed\"." },
        { speaker: "gwen", text: closed === 0 ? "The ticket system means closed. It says none." : `The ticket system means closed. It says ${inWords(closed)} of ${inWords(total)}.` },
        { speaker: null, text: "Everyone finds something interesting to look at on the floor." },
        { speaker: "diane", text: "Okay. {name}, let's talk after this. It's not a big talk. Bring the list, please, not the fronts." },
      ];
    case "undersold":
      return [
        { speaker: "diane", text: "Okay. That sounds like it needs a few more days. I'll put it down as in progress." },
        { speaker: "gwen", text: total === 1 ? "Isn't it closed? I tested it. It works." : "Aren't they closed? I tested them. They work." },
        { speaker: "diane", text: "{They} didn't say \"closed\". I would have written \"closed\"." },
        { speaker: null, text: "She has already written \"in progress\". In pen." },
      ];
  }
}

export const answersTo = (progress: Progress, update: Update, outcome: Outcome): readonly Line[] => [
  { speaker: "player", text: updatesFor(progress).find(({ id }) => id === update)!.text },
  ...answerTo(outcome, progress),
];

// The score (STU-3)

/** One dry comment that fits the result. */
export function commentOn(outcome: Outcome, result: DayResult): string {
  const { closed, total, introduction } = result;
  switch (outcome) {
    case "clear":
      if (closed === total) {
        return isLiked(result)
          ? "It works, and not only on your machine."
          : "The code works. Your replies to the team are still in the queue.";
      }
      if (introduction === "confident") {
        return "You asked for the hard ones. It turns out they were.";
      }
      return closed === 0
        ? "Nothing is fixed, and you said so in one breath. Diane has had worse Wednesdays."
        : "You said what was done and what wasn't. That is rarer than working code.";
    case "gets-by":
      return "Only Sam asked what a front is. Marcus will ask tomorrow.";
    case "falls-apart":
      return "Your update had everything in it except an answer.";
    case "undersold":
      return "You did all of the work, and then described it like weather.";
  }
}

const OPINIONS: readonly (readonly [from: number, text: string])[] = [
  [80, "They have started asking you things."],
  [60, "They like having you around."],
  [40, "They are still deciding."],
  [20, "They have started copying Diane on their messages to you."],
  [0, "They have asked who trained you."],
];

export const describeOpinion = (opinion: number): string => OPINIONS.find(([from]) => opinion >= from)![1];
