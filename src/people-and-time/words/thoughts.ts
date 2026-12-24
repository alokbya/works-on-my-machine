// What the character thinks after a break that gives no hint (BRK-1 to BRK-3). None of these says anything about the
// solution. Each appears at most once per mission.

export const thoughts = {
  notSeenYet: "I haven't actually seen the problem yet. I should look at it before I think about it.",
  solved: "It works on the test site. I can close that ticket.",
  noMoreIdeas: "I've had every idea I'm going to have about this one. The rest is typing.",
} as const;
