// Fills the player's name and pronouns into in-game text (DAY-4).
//
//   "{They} {is|are} new, so be nice to {them}."   → "She is new, so be nice to her."
//
// Placeholders: {name} for what coworkers say, {fullName} for what a form or a machine writes, {they} {them} {their},
// the same three words with a capital letter to start a sentence, and {singular|plural} for a verb that has to agree
// with the pronoun.

import type { Named } from "./people.ts";

const PLACEHOLDER = /\{([^{}]*)\}/g;

function valueOf(placeholder: string, { name, fullName = name, pronouns }: Named): string | undefined {
  const verb = /^([^|]+)\|([^|]+)$/.exec(placeholder);
  if (verb) {
    return pronouns.verbs === "singular" ? verb[1] : verb[2];
  }
  const words: Record<string, string> = {
    name,
    fullName,
    they: pronouns.subject,
    them: pronouns.object,
    their: pronouns.possessive,
  };
  const word = words[placeholder];
  if (word !== undefined) {
    return word;
  }
  const lower = words[placeholder.charAt(0).toLowerCase() + placeholder.slice(1)];
  return lower === undefined || /name$/i.test(placeholder) ? undefined : lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** Fills in every placeholder. Text with a placeholder that does not exist is a mistake in the content, so it throws. */
export function writeAbout(person: Named, text: string): string {
  return text.replace(PLACEHOLDER, (whole, placeholder: string) => {
    const value = valueOf(placeholder, person);
    if (value === undefined) {
      throw new Error(`Unknown placeholder ${whole} in: ${text}`);
    }
    return value;
  });
}

/** Lists the placeholders in a text that do not exist. The content checks use this. */
export function unknownPlaceholders(text: string): string[] {
  const anyone: Named = { name: "x", pronouns: { subject: "x", object: "x", possessive: "x", verbs: "plural" } };
  return [...text.matchAll(PLACEHOLDER)]
    .filter(([, placeholder]) => valueOf(placeholder ?? "", anyone) === undefined)
    .map(([whole]) => whole);
}
