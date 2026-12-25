// What the signature form makes of the player's answers (DAY-3, DAY-4).

import { HE, type Pronouns, SHE, shortName, THEY } from "../shared/people.ts";
import type { PronounChoice, SignatureDraft } from "./state.ts";

export const LONGEST_NAME = 60;
export const LONGEST_PRONOUN = 16;

const COMMON: Readonly<Record<Exclude<PronounChoice, "custom">, Pronouns>> = { she: SHE, he: HE, they: THEY };

const clean = (text: string): string => text.trim().replace(/\s+/g, " ");

/** The pronouns that coworkers will use, or null while a custom entry is half filled in. Blank means they/them. */
export function pronounsFrom({ choice, custom }: SignatureDraft): Pronouns | null {
  if (choice !== "custom") {
    return choice ? COMMON[choice] : THEY;
  }
  const words = [clean(custom.subject), clean(custom.object), clean(custom.possessive)] as const;
  if (words.every((word) => word === "")) {
    return THEY;
  }
  const [subject, object, possessive] = words;
  return words.includes("") ? null : { subject, object, possessive, verbs: custom.verbs };
}

export const nameFrom = ({ name }: SignatureDraft): string => clean(name);

/** What coworkers will call the player. */
export const preferredFrom = ({ name, preferred = "" }: SignatureDraft): string => clean(preferred) || shortName(name);

/** The lines of the signature. Pronouns that the player left blank are left out. */
export function signatureFrom(draft: SignatureDraft): readonly string[] {
  const pronouns = pronounsFrom(draft);
  const isBlank = !draft.choice || (draft.choice === "custom" && clean(draft.custom.subject) === "");
  const shown = pronouns && !isBlank ? ` (${pronouns.subject}/${pronouns.object})` : "";
  return [
    `${nameFrom(draft) || "Your name"}${shown}`,
    "Junior Developer, Internal Applications",
    "Third Prairie Savings Bank",
  ];
}
