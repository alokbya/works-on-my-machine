import { pages } from "../pages.ts";
import { createSearch } from "../search.ts";

/** Lookabout's search over every page. Building the index takes a few milliseconds, once. */
export const search = createSearch(pages);
export const RESULTS_PER_PAGE = 8;

/** On the start page. Each one finds something. */
export const POPULAR_SEARCHES = [
  "does the close door button work",
  "slow cooker chili",
  "works on my machine",
  "is my office plant dead",
  "c# question mark after type",
  "pigeon racing results",
  "senior developer says interesting",
];
