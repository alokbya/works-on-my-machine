// What the character thinks after a break that gives no hint (BRK-1 to BRK-4). None of these says anything about the
// solution.

/** Each appears at most once per mission. */
export const thoughts = {
  notSeenYet: "I haven't actually seen the problem yet. I should look at it before I think about it.",
  solved: "It works on the test site. I can close that ticket.",
  noMoreIdeas: "I've had every idea I'm going to have about this one. The rest is typing.",
} as const;

/** After a cup that does not help anymore (BRK-4). The first one appears once, and then the other one. */
export const tooMuchCoffee = [
  "Third cup. The first two helped. This one only wants me to find the bathroom.",
  "More coffee. I can hear the lights now. I need the bathroom.",
] as const;
