import { expect, it } from "vitest";
import { MISSION_IDS } from "../shared/missions.ts";
import { hostOf } from "./addresses.ts";
import { POPULAR_SEARCHES, RESULTS_PER_PAGE, search } from "./lookabout/engine.ts";
import { pages } from "./pages.ts";
import { createSearch } from "./search.ts";
import { SITE_NAMES } from "./site-names.ts";
import { siteDesigns } from "./sites/index.ts";

const firstPage = (query: string) => search(query).results.slice(0, RESULTS_PER_PAGE).map(({ page }) => page);
const leadsToFix = (mission: string) => pages.filter((page) =>
  [page, ...page.answers].some(({ leadsTo }) => leadsTo?.some((link) => link.mission === mission && link.answer === "fix")));

it.each(pages.flatMap((page) => page.foundBy.map((query) => [query, page] as const)))("WEB-5: “%s” finds its page", (query, page) => {
  expect(firstPage(query).map(({ address }) => address)).toContain(page.address);
});

// What a player who has only read the ticket may type.
it.each([
  ["mission-1", ["page crashes for open account", "c# date is null show open", "show open instead of closed date", "Nullable object must have a value.", "c# empty date", "closed date null crash", "datetime null c#"]],
  ["mission-2", ["last day of the month missing", "transactions on the last day are missing", "c# date range last day not included", "october 31 missing from statement", "c# end of day", "c# list where date between", "sum of a list between two dates"]],
  ["mission-3", ["react add a column to a table", "show never when there is no date", "typescript null", "Property 'lastContacted' does not exist on type 'Customer'.", "Parameter 'text' implicitly has an 'any' type.", "Argument of type 'string | null' is not assignable to parameter of type 'string'.", "'customer.lastContacted' is possibly 'null'.", "git merge conflict", "<<<<<<< master"]],
  ["mission-4", ["percentage is 0", "c# percent always 0", "every share shows 0%", "c# calculate percentage", "c# int division", "5 / 12 is 0", "c# percent of the total", "Expected: \"42%\"  But was: \"0%\""]],
  ["mission-5", ["customers missing from list", "sql customers without transactions", "sql join leaves out customers", "left join where date", "show 0 when there are no transactions", "sum is null", "Column 'total_cents' is NULL in this row.", "sql all customers for a month"]],
  ["mission-6", ["c# rounding one cent off", "interest is off by a few cents", "c# round half a cent up", "Math.Round wrong", "MidpointRounding.AwayFromZero", "double or decimal", "Operator '*' cannot be applied to operands of type 'decimal' and 'double'", "total does not match the rows"]],
  ["mission-7", ["rungs", "rungs 2.1.0", "rungs version 2", "UpTo is obsolete", "Otherwise goes away in version 3", "tests fail after package update", "exactly on the limit wrong value", "end a price list", "OffTheLadderException", "how to test a limit", "Ladder Find"]],
] as const)("finds a way to the fix of %s in a player's own words", (mission, queries) => {
  const good = leadsToFix(mission);
  expect(queries.filter((query) => !firstPage(query).some((page) => good.includes(page)))).toEqual([]);
});

it("WEB-5: shows good and bad pages in no particular order", () => {
  // The search does not know which page is good: other values for the hidden fields change nothing.
  const blind = createSearch(pages.map((page) => ({ ...page, usefulness: "unrelated", foundBy: [], leadsTo: undefined })));
  const queries = pages.flatMap(({ foundBy }) => foundBy);
  for (const query of queries) {
    expect(blind(query).results.map(({ page }) => page.address)).toEqual(search(query).results.map(({ page }) => page.address));
  }
  // And so it happens that a wrong or outdated page stands above a helpful one, and the other way round.
  const misleading = (query: string) => firstPage(query).filter(({ usefulness }) => usefulness !== "unrelated").map(({ usefulness }) => usefulness !== "helpful");
  const mixed = queries.map(misleading).filter((order) => order.includes(true) && order.includes(false));
  expect(mixed.filter((order) => order[0]).length).toBeGreaterThan(10);
  expect(mixed.filter((order) => !order[0]).length).toBeGreaterThan(10);
});

it("corrects typing mistakes, but only when that helps", () => {
  expect(search("nullabel object").didYouMean).toBe("nullable object");
  expect(search("git conflct").didYouMean).toBe("git conflict");
  expect(search("nullable object").didYouMean).toBeNull();
  expect(search("xylophone repair")).toEqual({ results: [], didYouMean: null });
});

it("finds nothing for what nobody has written about", () => {
  for (const query of ["", "   ", "!!!", "asdf", "CS9999", "what is a tuple", "xylophone repair"]) {
    expect(search(query).results).toEqual([]);
  }
});

it("shows a part of the page that has the words", () => {
  const [result] = search("Nullable object must have a value").results;
  expect(result!.snippet.filter(({ match }) => match).map(({ text }) => text).join(" ")).toMatch(/nullable object must/i);
  for (const page of pages) {
    const text = search(page.title).results.find((found) => found.page === page)?.snippet.map((part) => part.text).join(" ") ?? "";
    expect(text, page.address).not.toBe("");
    expect(text, page.address).not.toMatch(/```|\*\*|\]\(/);
  }
});

it("keeps the promises of the start page", () => {
  expect(POPULAR_SEARCHES.filter((query) => search(query).results.length === 0)).toEqual([]);
});

it("has a name and a design for every website, and at least one page on each", () => {
  const hosts = [...new Set(pages.map(({ address }) => hostOf(address)))].sort();
  expect(Object.keys(SITE_NAMES).sort()).toEqual(hosts);
  expect(Object.keys(siteDesigns).sort()).toEqual(hosts);
  expect(new Set(Object.values(siteDesigns)).size).toBe(hosts.length);
  expect(MISSION_IDS).toHaveLength(7);
});
