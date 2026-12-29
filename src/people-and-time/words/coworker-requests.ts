// What coworkers say around their own pull requests (PPL-8). What they say about the code itself comes with each pull
// request, in content/coworker-requests. [program] is "nightly job" or whatever the pull request belongs to.

import type { Developer } from "../../shared/people.ts";

interface Words {
  /** Asks for a review. The address follows on its own line. */
  readonly asks: readonly string[];
  /** The second time that the player worries about the same thing. */
  readonly sameAgain: string;
  /** Approves somebody else's change that was right from the beginning. Marcus has his own words for each of those. */
  readonly approves: string;
  readonly approvesCorrection: string;
  /** To a player who has written a review. */
  readonly merged: string;
}

export const words: Readonly<Record<Developer, Words>> = {
  marcus: {
    asks: [
      "I've opened a pull request for the [program], and you're one of the reviewers. One approval is enough, so it's fine if you're busy.",
      "There's a small pull request for the [program], if you want a break from your own code. If you don't, somebody else will read it.",
    ],
    sameAgain: "That's the same thing as above, so I'll stand by the same answer.",
    approves: "I read it twice, the second time with coffee. Approved.",
    approvesCorrection: "That does it. Approved.",
    merged: "My pull request for the [program] is merged. We wrote something under your review. Thank you for reading it.",
  },
  sam: {
    asks: [
      "Small pull request for the [program]! You're one of the reviewers, but only if you have a minute. One approval is enough.",
      "Could use a second pair of eyes on the [program]. No rush, and no hard feelings if your own ticket comes first.",
    ],
    sameAgain: "Same as above! It's the same thing.",
    approves: "Read it and ran the tests. It's nice when there's nothing to say. Approved!",
    approvesCorrection: "Read the new part, too. Approved!",
    merged: "My [program] thing is merged! We answered your review, in case you're curious. Thanks for having a look.",
  },
};
