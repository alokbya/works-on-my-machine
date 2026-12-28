// What Marcus writes about the change that solved a ticket (PPL-7). He asks, because the game knows who calls a method,
// but not whether code is good. Words in square brackets are filled in: [ticket], [name], [other], [file] and [line].

import type { ReviewKind } from "../../shared/computer.ts";
import type { Replies } from "./types.ts";

export const leadIns = [
  "I read your change for [ticket]. It works, and it stays.",
  "[ticket]: I looked at what you pushed. It does what the ticket says, and it can stay that way.",
  "I was curious, so I read your change for [ticket]. It's right. I still like to ask.",
] as const;
/** After 5 pm. */
export const leadInAtHome = "I read your change for [ticket] at home. It works, and this can wait until tomorrow.";

export const howMany = ["One question.", "Two questions."] as const;

export const clean = [
  "I read your change for [ticket] twice, because I found nothing the first time. Still nothing. Good.",
  "I read your change for [ticket]. I have no questions. The last time that happened was in March.",
  "I read your change for [ticket]. It does one thing, and I can see which one. No questions.",
] as const;
export const cleanAtHome = "I read your change for [ticket] at home. No questions. Now I can have dinner.";

/** What he asks, and what he would do instead. */
export const questions: Readonly<Record<ReviewKind, { readonly ask: string; readonly instead: string }>> = {
  "test changed": {
    ask: "You changed [name], and that test came with the ticket. Was the test wrong, or was it in your way?",
    instead: "I'd put the test back and let the code do the work, because that test says what the ticket wants. If it really is wrong, the commit message should say so.",
  },
  "test removed": {
    ask: "[name] is gone from the tests. Did it stop being true, or did it only stop passing?",
    instead: "I'd bring the test back and put the right result in it. A wrong test can be repaired. A missing one never complains.",
  },
  "swallowed": {
    ask: "The catch in [file], line [line], keeps the [name] to itself. If this goes wrong on a Sunday, how do we find out?",
    instead: "I'd check for the case that you expect, and let everything else crash. A crash is loud. I like that about it.",
  },
  "fixed value": {
    ask: "[file], line [line], knows about \"[name]\". What does it do for everything else?",
    instead: "I'd pass it in as a parameter. The page already knows which customer and which month it wants. Otherwise the next ticket is the same one with another name.",
  },
  "passes anyway": {
    ask: "I put the old code back and ran [name]. It still passes. What does it check?",
    instead: "I'd take the fix out for a minute and change the test until it fails. Then I'd put the fix back. A test that has never failed is only a rumor.",
  },
  "only tests": {
    ask: "Who calls [name] in [file], apart from the tests?",
    instead: "I'd leave [name] out of the bank's code. The test can call what the page calls, and pick out what it needs by itself. Then we only look after code that somebody uses.",
  },
  "copied": {
    ask: "[name] and [other] are nearly the same method. When one of them has a mistake, who tells the other one?",
    instead: "I'd keep one method and give it a parameter for what's different. If that looks worse, keep both. Sometimes it does.",
  },
  "no test": {
    ask: "I didn't see a test. If somebody breaks this again in March, what tells them?",
    instead: "I'd add a test that fails without your fix and passes with it. The ones that are already there are a good start. All of mine began as a copy of somebody else's.",
  },
  "note": {
    ask: "[name] came along with the change. Is it part of the fix, or did it just want to see the server?",
    instead: "I'd delete [name] with the next commit and keep notes outside of customer-lookup. A commit takes everything that's lying around, and Git never forgets. I once pushed a shopping list. It's still in the history of the loan application.",
  },
  "not run": {
    ask: "No test gets as far as line [line] in [file]. Is that on purpose?",
    instead: "I'd look for the case that needs that line, and write a test for it. If I can't find one, I'd delete the line. So far, it has always been one of the two.",
  },
  "any": {
    ask: "[file], line [line], says \"[name]\". What is it really? That's where the type checker stops looking.",
    instead: "I'd write down the type, even if it only has two fields. The type checker reads every line every time. None of us does that.",
  },
  "unused": {
    ask: "Nobody calls [name] in [file]. Is somebody coming for it, or can it go?",
    instead: "I'd delete [name]. Git keeps it, in case anyone asks for it. So far, nobody ever has.",
  },
  "debug output": {
    ask: "[name] is still in [file], line [line]. Who reads that on the server?",
    instead: "I'd take the output out before the commit. It did its job when you found the problem, and git diff shows you where you left it.",
  },
  "commented out": {
    ask: "There's code in a comment in [file], line [line]. What is it waiting for?",
    instead: "I'd delete the comment. Git remembers the old code, and the next person won't have to wonder whether it's important.",
  },
};

/** The second one gets what he would do instead. None of them changes what anybody thinks of the player. */
export const replies: Replies = [
  { text: "Good point. I'll change it.", opinion: 0, answer: "No hurry. The ticket doesn't wait for it, and neither do I." },
  { text: "What would you do instead?", opinion: 0 },
  { text: "It works, though.", opinion: 0, answer: "It does. That's why I'm asking and not stopping you. I only think of whoever opens that file next. It's usually me." },
];

/** The player pushed something else, and what he asked about is gone. */
export const thanks = [
  "I saw your last push. What I asked about is gone. Thank you. Most people say \"later\".",
  "You changed what I asked about. I noticed, and whoever opens that file next will notice nothing. That's the idea.",
] as const;
