// Reads and writes the addresses that the Browser window shows. A search is an address too:
// lookabout.example/search?q=nullable+date&page=2

import { BROWSER_HOME } from "../shared/state.ts";

const SEARCH = `${BROWSER_HOME}/search`;

/** What the player may have typed, in the form that pages use: no "http://", small letters, no slash at the end. */
export function tidyAddress(typed: string): string {
  const [path = "", query] = typed.trim().replace(/^https?:\/\//i, "").split(/\?(.*)/s);
  const tidy = path.replace(/#.*$/, "").replace(/^www\./i, "").replace(/\/+$/, "").toLowerCase();
  return query === undefined ? tidy : `${tidy}?${query}`;
}

export function searchAddress(query: string, page = 1): string {
  const words = encodeURIComponent(query.trim()).replaceAll("%20", "+");
  return `${SEARCH}?q=${words}${page > 1 ? `&page=${page}` : ""}`;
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

/** False for something like "null date c#", typed where an address belongs. */
export const looksLikeAddress = (text: string): boolean => /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/.test(text);
