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
  /** For the player: what coworkers say. */
  readonly name: string;
  /** For the player: the name on the signature, commits and tickets. Left out when there is only one name. */
  readonly fullName?: string;
  readonly pronouns: Pronouns;
}

/** What coworkers call someone who left the preferred name blank: the first of their names. */
export const shortName = (fullName: string): string => fullName.trim().split(/\s+/)[0]!;

export const THEY: Pronouns = { subject: "they", object: "them", possessive: "their", verbs: "plural" };
export const SHE: Pronouns = { subject: "she", object: "her", possessive: "her", verbs: "singular" };
export const HE: Pronouns = { subject: "he", object: "him", possessive: "his", verbs: "singular" };

/** The sets that the signature form offers, next to a custom entry. A blank entry means THEY. */
export const COMMON_PRONOUNS: readonly Pronouns[] = [SHE, HE, THEY];

export interface Person extends Named {
  readonly role: string;
}

/** PC-11: who may approve a pull request, except for whoever wrote it. */
export const DEVELOPERS = ["marcus", "sam"] as const satisfies readonly PersonId[];
export type Developer = (typeof DEVELOPERS)[number];

export const PEOPLE: Readonly<Record<PersonId, Person>> = {
  diane: { name: "Diane Kowalski", pronouns: SHE, role: "Manager" },
  marcus: { name: "Marcus Obi", pronouns: HE, role: "Senior developer" },
  gwen: { name: "Gwen Larkin", pronouns: SHE, role: "Tester" },
  sam: { name: "Sam Whitfield", pronouns: THEY, role: "Developer" },
};
