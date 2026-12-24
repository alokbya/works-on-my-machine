// How Marcus passes on a mission's clues (PPL-5).

/** After the player told Marcus himself. The clue follows on the next line. */
export const directLeadIns = ["This is where I'd look.", "Try this.", "One thought:"] as const;

/** After the player told somebody else. */
export const leadIns = [
  "Diane says you're stuck. This is where I'd look.",
  "I hear you could use a second pair of eyes.",
  "Being stuck is normal. It's most of the job. Try this.",
  "Diane sent me. In my experience:",
  "Leave the code alone for a moment and consider this.",
] as const;

/** After the player asked in person, so that nobody has to remember it. */
export const inWriting = [
  "What I said, in writing:",
  "For the record:",
  "So that you don't have to remember it:",
] as const;

/** The modest introduction's free clue (section 8 of INTENT.md). */
export const freeClue = "You said you'd probably have questions, so here's one answer in advance.";

export const noMoreClues = [
  "That was everything I know about this one. Read my last message again, slowly. Then read the error, slowly.",
  "I have nothing to add to my last message. Take a short walk. It works more often than it should.",
  "Still nothing new from me. You know as much as I do now. Possibly more.",
] as const;

/** In person, when the last clue is only minutes old. */
export const tryItFirst = [
  "You've had the last one for a few minutes. Try it first. Then come back.",
  "Not yet. Do something with what I told you, and see what changes.",
] as const;
