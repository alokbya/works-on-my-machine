import { expect, it } from "vitest";
import { HE, type Pronouns, SHE, THEY } from "./people.ts";
import { unknownPlaceholders, writeAbout } from "./player-text.ts";
import { formatTime } from "./time.ts";

const about = (pronouns: Pronouns) =>
  writeAbout({ name: "Alex", pronouns }, "{name} is here. {They} {is|are} new, and {their} chair squeaks. Help {them}.");

it("uses the player's pronouns with the right verb (DAY-4)", () => {
  expect(about(HE)).toBe("Alex is here. He is new, and his chair squeaks. Help him.");
  expect(about(SHE)).toBe("Alex is here. She is new, and her chair squeaks. Help her.");
  expect(about(THEY)).toBe("Alex is here. They are new, and their chair squeaks. Help them.");
});

it("accepts custom pronouns", () => {
  const custom: Pronouns = { subject: "ze", object: "zir", possessive: "zir", verbs: "singular" };
  expect(about(custom)).toBe("Alex is here. Ze is new, and zir chair squeaks. Help zir.");
});

it("knows what coworkers say and what a form writes", () => {
  const text = "Dear {fullName}, hi {name}";
  expect(writeAbout({ name: "Alex", fullName: "Alexandra Rivera", pronouns: THEY }, text)).toBe("Dear Alexandra Rivera, hi Alex");
  expect(writeAbout({ name: "Alex", pronouns: THEY }, text)).toBe("Dear Alex, hi Alex");
  expect(unknownPlaceholders("{Name} {FullName}")).toEqual(["{Name}", "{FullName}"]);
});

it("finds placeholders that do not exist", () => {
  expect(unknownPlaceholders("{They} {is|are} {nice} {}")).toEqual(["{nice}", "{}"]);
  expect(() => writeAbout({ name: "Alex", pronouns: THEY }, "{nmae}")).toThrow("{nmae}");
});

it("writes the time as people say it", () => {
  expect([540, 545.9, 720, 1020].map(formatTime)).toEqual(["9:00 am", "9:05 am", "12:00 pm", "5:00 pm"]);
});
