// What Marcus wants changed before he approves a pull request (PC-11), and the reasons that the player can give for leaving
// it as it is. He says what bothers him and why, and never which code to write. After a push or a reason, he approves.
//
// Only what is worth a wait is in this list. Everything else that he finds stays a question in review.ts, next to his
// approval. Words in square brackets are filled in: [ticket], [name] and [line].

import type { ReviewKind } from "../../shared/computer.ts";

export interface Reason {
  /** On a button, and as the number that `hitch reply` takes. */
  readonly text: string;
  /** What he writes with his approval. */
  readonly answer: string;
  /**
   * The game can check this reason: it is false while the change still gives one of these remarks. Then he approves with
   * `caught` instead, and the team thinks a little less of the player. Missing when nobody can check it, so it costs nothing.
   */
  readonly falseWith?: readonly [ReviewKind, ...ReviewKind[]];
  readonly caught?: string;
}

export interface RequestedChange {
  readonly why: string;
  readonly reasons: readonly [Reason, Reason, Reason];
}

export const leadIns = [
  "One thing before I approve [ticket].",
  "I read your change for [ticket]. There's one thing that I'd like to see changed first.",
  "[ticket] is nearly there. One thing, and then it's yours to merge.",
] as const;

/** The end of every request. */
export const bothAreFine = "Push a change to the same branch, or tell me why it should stay. I can live with both.";

export const requestedChanges: Readonly<Partial<Record<ReviewKind, RequestedChange>>> = {
  "test changed": {
    why: "You changed [name], and that test came with the ticket. It says what the ticket wants. A test that changes together with the code agrees with everything. I'd like it back the way it was.",
    reasons: [
      {
        text: "The test was wrong.", falseWith: ["test changed"],
        answer: "Then it's right now. Approved.",
        caught: "I put the test next to the ticket and compared them line by line. The test was right. Approved anyway, because I'd rather argue with you than with a test.",
      },
      { text: "It still checks the same thing. I only wrote it differently.", answer: "Then we disagree about style, and not about the test. Approved." },
      { text: "You're right, but the ticket is more urgent.", answer: "They usually are. That's how most of this code got here. Approved." },
    ],
  },
  "test removed": {
    why: "[name] is gone from the tests. A test that fails is annoying. A test that's missing is quiet, and I trust that less. I'd like it back.",
    reasons: [
      {
        text: "It's still there. It only moved.", falseWith: ["test removed"],
        answer: "Then I looked in the wrong place. Approved.",
        caught: "I searched all of the tests for [name], twice. It didn't move. Approved anyway. You can tell me when you delete something. I delete things, too.",
      },
      { text: "It checked something that isn't true anymore.", answer: "Then it did its job until today. Approved." },
      { text: "You're right, but the ticket is more urgent.", answer: "Then the test waits. It's good at that. Approved." },
    ],
  },
  "swallowed": {
    why: "The catch in line [line] keeps the [name] to itself. If this goes wrong on a Sunday, the page looks fine, and nobody knows until a customer calls. I'd like us to hear about it.",
    reasons: [
      {
        text: "A test covers that case.", falseWith: ["no test", "not run"],
        answer: "Then at least Build Mule hears about it. Approved.",
        caught: "I looked for that test, and none of them ever gets into the catch. Approved anyway. \"Not today\" would have been enough for me.",
      },
      { text: "A page with less on it is better than no page.", answer: "Gwen sees that differently, and she collects examples. Approved." },
      { text: "You're right, but the ticket is more urgent.", answer: "I'll write it down. The list is long, and it's in good company. Approved." },
    ],
  },
  "fixed value": {
    why: "Line [line] knows about \"[name]\". So the code does one thing for that, and another thing for everybody else, and the next person has to find out why. I'd like it to have no favorites.",
    reasons: [
      {
        text: "A test covers all the others.", falseWith: ["no test"],
        answer: "Then I'll believe the test. Approved.",
        caught: "I looked, and there's no new test in this change. Approved anyway. Next time, \"I didn't get to it\" works just as well.",
      },
      { text: "The ticket is only about that one.", answer: "They usually are, until the next one. Approved." },
      { text: "That belongs in its own pull request.", answer: "Fair. I like small pull requests. Approved." },
    ],
  },
  "passes anyway": {
    why: "I put the old code back and ran [name]. It still passes. So on the day when somebody breaks this again, it passes then, too. I'd like a test that notices.",
    reasons: [
      {
        text: "It failed without the fix when I tried it.", falseWith: ["passes anyway"],
        answer: "Then I did something wrong. Approved.",
        caught: "I ran it three times, because I wanted to be the one who's wrong. It passes every time. Approved anyway. You can say that you didn't try it. I often don't.",
      },
      { text: "It's there for another case.", answer: "Then the other case is safe now. Approved." },
      { text: "You're right, but the ticket is more urgent.", answer: "Then it stays an optimistic test for now. Approved." },
    ],
  },
  "no test": {
    why: "I didn't see a test. Today you know exactly what can go wrong here. In March nobody does, and then I'd like to hear it from Build Mule and not from a customer.",
    reasons: [
      {
        text: "A test covers that already.", falseWith: ["no test"],
        answer: "Then I missed it. Approved.",
        caught: "I looked for it. The tests are the same as before your change, and none of them saw the problem then. Approved anyway. \"No time\" would have been fine, too.",
      },
      { text: "I tried it by hand.", answer: "I believe you. I just can't run you every night. Approved." },
      { text: "That belongs in its own pull request.", answer: "Fair. I'll look for it, and I won't ask when. Approved." },
    ],
  },
  "note": {
    why: "[name] came along with the change, and it isn't code. Once it's on master, it stays in the history for good, whatever you delete later. I'd like to keep it out.",
    reasons: [
      { text: "It explains the change.", answer: "Then it's the best documentation that we have. Approved." },
      { text: "It doesn't hurt anybody.", answer: "No. Neither did my shopping list, and people still quote from it. Approved." },
      { text: "You're right, but the ticket is more urgent.", answer: "Then [name] is a colleague now. Approved." },
    ],
  },
  "debug output": {
    why: "[name] is still in line [line]. It helped you find the problem, and it's done now. On the server it talks all day, and nobody listens. I'd like it to go first.",
    reasons: [
      {
        text: "It only runs on my computer.", falseWith: ["debug output"],
        answer: "Then it can stay there. Approved.",
        caught: "The test site gets everything that's on master, and [name] is part of it. Approved anyway. It'll have a lot to say, and it will say it to nobody.",
      },
      { text: "I still need it to find problems.", answer: "Then I hope it finds one. Approved." },
      { text: "You're right, but the ticket is more urgent.", answer: "Then the server gets somebody to talk to. Approved." },
    ],
  },
};

/** He looks again after a push. */
export const lookedAgain = [
  "I looked again, and that's what I meant. Approved. Most people start with \"actually\".",
  "I looked again. That was the only thing, and now it isn't one. Approved.",
  "Thank you. I looked again, and I'd have done the same. Approved.",
] as const;
/** The push did something else. */
export const notWhatIMeant = "I looked again. It isn't quite what I meant, but I only ask once. Approved.";
/** Nobody could compare the code. */
export const lookedBriefly = "I looked again, but only briefly. Approved.";
/** Before a question about something else, which nobody has to answer. */
export const andAQuestion = "One question is left, and it can wait.";
/** For a reason from another version of the game. */
export const fairEnough = "Fair enough. Approved.";
