// A search in Lookabout, the search engine of the invented web. Other programs can start one, too.

import type { Game } from "./parts.ts";
import { BROWSER_HOME } from "./state.ts";

export const SEARCH = `${BROWSER_HOME}/search`;

/** A search is an address, too: lookabout.example/search?q=nullable+date&page=2 */
export function searchAddress(query: string, page = 1): string {
  const words = encodeURIComponent(query.trim()).replaceAll("%20", "+");
  return `${SEARCH}?q=${words}${page > 1 ? `&page=${page}` : ""}`;
}

const LONGEST_SEARCH = 200;

/** Opens the Browser window with the results. The text can come from anywhere, so it becomes one line of a sane length. */
export function searchTheWeb(game: Game, text: string): void {
  game.send({ type: "computer/tool-opened", tool: "browser" });
  game.send({ type: "browser/navigated", address: searchAddress(text.replace(/\s+/g, " ").trim().slice(0, LONGEST_SEARCH)) });
}
