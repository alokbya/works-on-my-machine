// The four coworkers, and the player's name and pronouns (DAY-3, DAY-4).

export const PERSON_IDS = ["diane", "marcus", "gwen", "sam"] as const;
export type PersonId = (typeof PERSON_IDS)[number];

/** Enough to write any sentence about someone. `verbs` decides between "he is" and "they are". */
export interface Pronouns {
  readonly subject: string;
  readonly object: string;
  readonly possessive: string;
  readonly verbs: "singular" | "plural";
}

export interface Named {
  readonly name: string;
  readonly pronouns: Pronouns;
}

export const THEY: Pronouns = { subject: "they", object: "them", possessive: "their", verbs: "plural" };
export const SHE: Pronouns = { subject: "she", object: "her", possessive: "her", verbs: "singular" };
export const HE: Pronouns = { subject: "he", object: "him", possessive: "his", verbs: "singular" };

/** The sets that the signature form offers, next to a custom entry. A blank entry means THEY. */
export const COMMON_PRONOUNS: readonly Pronouns[] = [SHE, HE, THEY];

export interface Person extends Named {
  readonly role: string;
}

export const PEOPLE: Readonly<Record<PersonId, Person>> = {
  diane: { name: "Diane Kowalski", pronouns: SHE, role: "Manager" },
  marcus: { name: "Marcus Obi", pronouns: HE, role: "Senior developer" },
  gwen: { name: "Gwen Larkin", pronouns: SHE, role: "Tester" },
  sam: { name: "Sam Whitfield", pronouns: THEY, role: "Developer" },
};
