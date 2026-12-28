// Explaining a problem to the rubber duck (OFF-8). The duck never says anything. What the character notices is only
// ever a step of the work that they skipped. It says nothing about the solution of any ticket.

/** The first time, for a player who has never explained anything to a duck. */
export const firstMeeting =
  "A rubber duck. It came with the desk. You explain the problem to it, out loud, one sentence at a time. It won't help you. That's how it helps.";

export const meetings = [
  "The duck is where you left it.",
  "The duck has no other meetings.",
  "The duck turned up early. It lives here.",
  "The duck has cleared its calendar.",
] as const;

/** What the character has to put into words, one after the other. The labels of the text field. */
export const questions = ["What should happen?", "What happens instead?", "What do you know for sure, and how do you know it?"] as const;
export const questionsWithoutTicket = ["No ticket is open. What's on your mind?"] as const;

/** What the duck does after a sentence. */
export const silences = [
  "The duck says nothing.",
  "The duck doesn't interrupt.",
  "The duck looks straight ahead.",
  "The duck takes this in. Possibly.",
  "The duck has no questions. That worries you a little.",
  "The duck doesn't say that it works on its machine.",
  "The duck has heard worse.",
  "The duck lets that sentence stand there for a moment.",
  "The duck doesn't ask for an update.",
] as const;

/** After a sentence without words. */
export const nothingSaid = [
  "You say nothing. The duck says nothing. One of you has to start.",
  "The duck can wait. It's very good at it.",
] as const;

/** What the character notices after the last sentence. Each appears at most once per ticket. */
export const noticed = {
  noTicket: "I don't even have a ticket right now. I just like talking to it.",
  notSeen: "I described that very well for someone who hasn't seen it. I should make it go wrong with my own eyes first.",
  solved: "The thing I just described works on the test site. That problem doesn't exist anymore. If the ticket is still open, I can close it.",
  didNotCompile: "The compiler gave me a file, a line and a number. I only told the duck that it doesn't compile. I should read that message again, slowly.",
  testsFailed: "A failed test says what it expected and what it got. I only told the duck that it's red. The difference between those two is the interesting part.",
  stopped: "I said that the code just hangs. Code doesn't just hang. Something in there never ends, and I can find out what.",
  passed: "It builds on my machine. Nobody else has my machine. Nothing is fixed until I push it.",
  committed: "I committed it. So now it's safe, in a place where only I can see it. It still has to be pushed.",
  onABranch: "It's on the server, on a branch, where it changes nothing for anybody. It has a pull request, and somebody has to press Merge there. That somebody is me.",
  pushed: "Build Mule is still looking at my change. I'm describing a problem that may be gone in a minute.",
  buildFailed: "Build Mule wrote down exactly what went wrong, and I've been telling it from memory. I should open the log.",
  stillWrong: "Build Mule is happy, and the ticket still isn't. I should hold the page on the test site next to the ticket and compare them word by word.",
  noDatabase: "I keep saying what the data must look like. I haven't looked at it. Rowkeeper is right there.",
  noSearch: "Somebody had this before me. Somebody always did. I haven't even searched for it.",
  nothingTried: "I can explain all of it now, and I haven't tried anything yet. I think I'm ready to.",
} as const;

/** When nothing new comes to mind. */
export const nothingNoticed = [
  "Nothing. But I can say it in three sentences now.",
  "No idea came. The problem does look a little smaller from over here.",
  "Nothing new. The duck seems to think that I know enough to go on.",
] as const;
