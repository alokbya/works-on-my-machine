// Reads the addresses that the Browser window shows. A search is an address too: src/shared/web-search.ts writes it.

import { SEARCH } from "../shared/web-search.ts";

/** What the player may have typed, in the form that pages use: no "http://", small letters, no slash at the end. */
export function tidyAddress(typed: string): string {
  const [path = "", query] = typed.trim().replace(/^https?:\/\//i, "").split(/\?(.*)/s);
  const tidy = path.replace(/#.*$/, "").replace(/^www\./i, "").replace(/\/+$/, "").toLowerCase();
  return query === undefined ? tidy : `${tidy}?${query}`;
}

export interface Search {
  readonly query: string;
  readonly page: number;
}

/** The search that an address of Lookabout stands for, or null for any other address. */
export function readSearch(address: string): Search | null {
  const [path, parameters] = address.split(/\?(.*)/s);
  if (path !== SEARCH) {
    return null;
  }
  const values = new URLSearchParams(parameters);
  return { query: (values.get("q") ?? "").trim(), page: Math.max(1, Math.floor(Number(values.get("page"))) || 1) };
}

export const hostOf = (address: string): string => address.split("/")[0]!;

/** False for something like "null date c#", typed where an address belongs. What comes after a "?" can be anything. */
export const isAddress = (typed: string): boolean => /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/[^\s?]*)?(\?.*)?$/is.test(typed.trim());
