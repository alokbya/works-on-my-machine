// Websites that the bank's network blocks. The start menu links to them (PC-7), and the Browser window says why they stay
// closed. A site that gets real pages one day leaves this list.

export interface BlockedSite {
  readonly name: string;
  /** What the IT department calls it. */
  readonly category: string;
}

export const BLOCKED_SITES = {
  "plainsdispatch.example": { name: "Plains Dispatch", category: "News and current events" },
  "starsandsuch.example": { name: "Stars and Such", category: "Fortune telling" },
  "closingbell.example": { name: "Closing Bell", category: "Money and finance" },
} as const satisfies Readonly<Record<string, BlockedSite>>;

export type BlockedHost = keyof typeof BLOCKED_SITES;
export const blockedSite = (host: string): BlockedSite | undefined => (BLOCKED_SITES as Readonly<Record<string, BlockedSite>>)[host];
