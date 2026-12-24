// Rules for every text that the player can read.

import { unknownPlaceholders } from "../src/shared/player-text.ts";

// Firm rule 4: no real company branding. This catches the likely slips. It cannot know every brand.
// Capital letters count, because "oracle" and "eclipse" are also ordinary words.
const BRANDS = [
  "Amazon", "Android", "Atlassian", "Azure", "Bitbucket", "Chrome", "Eclipse", "Facebook", "Firefox", "[Ff]lappy",
  "GitHub", "GitLab", "[Gg]oogle", "iPhone", "JetBrains", "Jenkins", "Jira", "LinkedIn", "Microsoft", "MSDN", "Oracle",
  "Reddit", "ReSharper", "Safari", "Stack ?Exchange", "Stack ?Overflow", "TeamCity", "Twitter", "Visual Studio",
  "Wikipedia", "Windows (?:XP|Vista|7|8|10|Server)", "YouTube",
];
const BRAND = new RegExp(`(?<![\\w])(?:${BRANDS.join("|")})(?![\\w])`, "g");

export function findBrands(text: string): string[] {
  return [...new Set([...text.matchAll(BRAND)].map(([brand]) => brand))];
}

export function textProblems(text: string): string[] {
  return [
    ...findBrands(text).map((brand) => `names the real brand "${brand}" (firm rule 4)`),
    ...unknownPlaceholders(text).map((placeholder) => `has the unknown placeholder ${placeholder}`),
  ];
}
