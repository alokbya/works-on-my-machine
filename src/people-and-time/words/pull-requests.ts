// What Marcus writes in a pull request (PC-11), and what people say about its ticket. He always approves, sometimes only
// after a change (requested-changes.ts). He has read the code and not the page, so he never says that a change works. His
// questions are the ones in review.ts. The word in square brackets is filled in: [ticket].

import type { Replies } from "./types.ts";

/** The first message of the day, before anybody has a reason to push. */
export const morning = {
  from: "marcus",
  text: "IT protected master last night. Nobody pushes to it anymore, not even me. Push a branch, and it gets a pull request by itself. I approve those until five. The rest I read tomorrow at seven, when it's quiet here.",
} as const;

export const leadIns = [
  "[ticket]: approved. I read the code, not the page. The page is yours to look at, after the merge.",
  "I read your change for [ticket], and you can merge it. Whether it solves the ticket, only the test site can tell.",
  "Approved. I read [ticket] and then your change, in that order. The test site is next, and it's stricter than I am.",
] as const;

export const clean = [
  "[ticket]: approved. I read it twice, because I found nothing to ask the first time.",
  "Approved, and no questions about [ticket]. Look at the page on the test site after the merge. I only looked at the code.",
  "I read your change for [ticket] from top to bottom and never had to go back up. Approved.",
] as const;

/** A second pull request for the same ticket, with nothing new to ask about. */
export const askedBefore = "[ticket] again. I have no question that I haven't asked already. Approved.";

export const withoutTicket = "I don't know a ticket for this one, but I read it anyway. Approved.";
/** Nobody could compare the code. */
export const skimmed = "Approved. I only skimmed it, and I'd like that to stay between us.";

/** From whoever reported the ticket, when the merged code does not solve it. */
export const notSolved = [
  "I tried [ticket] on the test site, now that it's merged. The problem is still there. So the ticket stays open, sorry.",
  "[ticket] is merged, and I still see the same thing on the test site. I looked twice. The ticket stays open for now.",
] as const;

/** The same, when only the test is missing that the ticket asks for (PC-13). */
export const noTest = [
  "[ticket] is merged, and the test site is right now. The ticket stays open anyway, because it also asks for a test. I moved the limit by one step, and no test noticed.",
  "I tried [ticket] on the test site, and every number is right. What's still missing is the test from the ticket. Without it, the next person can move that limit and never hear about it.",
] as const;

/** The same two, when the player had closed the ticket before the merge. */
export const reopened = {
  "not solved": [
    "I saw that [ticket] was closed, so I tried the test site. The problem is still there. I've opened the ticket again. I'm sorry, I really wanted it to be true.",
    "[ticket] was closed, and my problem wasn't. I've opened the ticket again. The test site has your change now, and it still does the same thing.",
  ],
  "no test": [
    "[ticket] was closed, and the test site is right now, so I was almost happy. But the ticket also asks for a test, and I moved the limit by one step without anybody noticing. It's open again.",
    "The numbers on the test site are right. I've opened [ticket] again anyway, because the test that it asks for isn't there. I'm told that's the boring half.",
  ],
} as const;
/** From Marcus, when there is nothing on the test site to try. */
export const reopenedByMarcus = {
  "closed": "[ticket] was closed, and now its pull request is closed, too, without a merge. So nobody has the fix. I've opened the ticket again. One of them has to know about the problem.",
  "master": "[ticket] is merged, but the build of master failed, so the test site never got it. I've opened the ticket again until it's green.",
} as const;

/** Somebody asks about a ticket that is closed, although its pull request is not merged. Nobody has to answer. */
export const notMerged = [
  { id: "not-merged/1", from: "diane", text: "[ticket] is closed, so I told the branch it's done. Now they say it isn't. Is there a step after \"closed\" that I should know about?" },
  { id: "not-merged/2", from: "marcus", text: "[ticket] is closed, and its pull request is still open. I've seen it the other way around, too. Did you want to merge it, or is it only there to look at?" },
  { id: "not-merged/3", from: "diane", text: "Quick one about [ticket]: it's closed on my list, and the test site looks the way it did this morning. Which one of them should I believe?" },
  { id: "not-merged/4", from: "marcus", text: "I like how fast [ticket] was closed. The code would like to come along. Its pull request isn't merged yet." },
] as const;

/** The second one gets what he would do instead. */
export const replies: Replies = [
  { text: "Good point. I'll change it.", opinion: 0, answer: "No hurry. Push it to the same branch, and it's in here too. The approval stays." },
  { text: "What would you do instead?", opinion: 0 },
  { text: "I'd like to leave it as it is.", opinion: 0, answer: "Then leave it. It's approved either way. I only think of whoever opens that file next. It's usually me." },
];
