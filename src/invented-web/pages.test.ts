// Counts what WEB-1, WEB-2, WEB-3 and WEB-6 ask for. checks/content.ts checks the form of each page and its links.

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MISSION_IDS } from "../shared/missions.ts";
import { searchAddress } from "../shared/web-search.ts";
import { isAddress, readSearch, tidyAddress } from "./addresses.ts";
import { type WebPage, pageAt, pages } from "./pages.ts";

const files = readdirSync(join(import.meta.dirname, "pages")).filter((name) => name !== "example-greeting.md");
const named = (group: string) => files.filter((name) => name.startsWith(`${group}-`));

/** Everything on a page that leads to an answer of a mission. */
const linksOf = (page: WebPage, mission: string) =>
  [page, ...page.answers].flatMap(({ leadsTo = [], body }) => leadsTo.filter((link) => link.mission === mission).map((link) => ({ ...link, body })));

it("WEB-6: has about eight pages for each mission, about ten about the tools, and others", () => {
  expect(files).toHaveLength(pages.length);
  for (const mission of MISSION_IDS) {
    expect(named(mission), mission).toHaveLength(8);
  }
  expect(named("tools")).toHaveLength(13);
  expect(named("other")).toHaveLength(12);
  expect(pages).toHaveLength(8 * 7 + 13 + 12);
});

it("WEB-1: mixes helpful, outdated, wrong and unrelated pages, with one duplicate", () => {
  const count = (usefulness: WebPage["usefulness"]) => pages.filter((page) => page.usefulness === usefulness).length;
  expect(count("duplicate")).toBe(1);
  expect(count("outdated")).toBeGreaterThanOrEqual(3);
  expect(count("wrong")).toBeGreaterThanOrEqual(3);
  expect(count("unrelated")).toBeGreaterThanOrEqual(10);
  expect(count("helpful")).toBeGreaterThanOrEqual(20);
  const duplicate = pages.find(({ usefulness }) => usefulness === "duplicate")!;
  expect(duplicate.answers).toEqual([]);
  expect(pageAt(duplicate.duplicateOf!)?.kind).toBe("question");
});

describe.each(MISSION_IDS)("%s", (mission) => {
  it("WEB-2: has at least two pages that lead to the correct fix", () => {
    expect(pages.filter((page) => linksOf(page, mission).some(({ answer }) => answer === "fix")).length).toBeGreaterThanOrEqual(2);
  });

  it("WEB-1: also has a page that leads to a wrong answer", () => {
    expect(pages.filter((page) => linksOf(page, mission).some(({ answer }) => answer !== "fix")).length).toBeGreaterThanOrEqual(2);
  });

  it("WEB-3: has code that works after the reader changes something", () => {
    const pasted = { "mission-1": "pasted-na", "mission-2": "pasted-unrenamed", "mission-3": "pasted-without-type",
      "mission-4": "pasted-fraction", "mission-5": "pasted-fixed-dates", "mission-6": "pasted-without-cast", "mission-7": "pasted-postage" }[mission];
    const page = pages.find((candidate) => linksOf(candidate, mission).some(({ answer }) => answer === pasted))!;
    const [asItIs, edited] = [pasted, "fix"].map((answer) => linksOf(page, mission).find((link) => link.answer === answer)!);
    expect(asItIs!.edit).toBeUndefined();
    expect(edited!.edit).toBeTruthy();
    expect(edited!.body).toBe(asItIs!.body);
    expect(edited!.body).toMatch(/^```(csharp|jsx|sql)$/m);
  });
});

it("reads and writes addresses", () => {
  expect(tidyAddress(" HTTPS://www.Heapunderflow.example/questions/1042/ ")).toBe("heapunderflow.example/questions/1042");
  const query = "c# ?? operator & 100% \"null\" + more";
  expect(readSearch(tidyAddress(searchAddress(query, 2)))).toEqual({ query, page: 2 });
  expect(readSearch("lookabout.example/search?q=a+b")).toEqual({ query: "a b", page: 1 });
  expect(readSearch("lookabout.example/search?q=%E0%A4%A&page=-3")?.page).toBe(1);
  expect(readSearch("lookabout.example")).toBeNull();
});

it("knows an address from a search that was typed in the wrong place", () => {
  for (const typed of ["google.com", " HTTPS://www.Google.com/ ", "google.com?q=null date", "maps.somewhere.org:8080/find?q=lunch near me"]) {
    expect(isAddress(typed), typed).toBe(true);
  }
  for (const typed of ["null date c#", "google", "how to use google.com", "system.nullreferenceexception: object reference", "?"]) {
    expect(isAddress(typed), typed).toBe(false);
  }
});
