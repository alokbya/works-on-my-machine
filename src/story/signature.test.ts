import { expect, it } from "vitest";
import { HE, SHE, THEY } from "../shared/people.ts";
import { nameFrom, preferredFrom, pronounsFrom, signatureFrom } from "./signature.ts";
import { newStoryState, type SignatureDraft } from "./state.ts";

const blank = newStoryState().signature;
const custom = (subject: string, object: string, possessive: string): SignatureDraft =>
  ({ name: "Alex", choice: "custom", custom: { subject, object, possessive, verbs: "singular" } });

it("uses they/them when the pronouns are left blank (DAY-4)", () => {
  expect(pronounsFrom(blank)).toEqual(THEY);
  expect(pronounsFrom(custom("", " ", ""))).toEqual(THEY);
});

it("knows the common sets", () => {
  expect((["she", "he", "they"] as const).map((choice) => pronounsFrom({ ...blank, choice }))).toEqual([SHE, HE, THEY]);
});

it("takes a custom set only when it is complete", () => {
  expect(pronounsFrom(custom(" ze ", "zir", "zir"))).toEqual({ subject: "ze", object: "zir", possessive: "zir", verbs: "singular" });
  expect(pronounsFrom(custom("ze", "", "zir"))).toBeNull();
});

it("signs with the full name, and coworkers use the preferred one", () => {
  const draft = { ...blank, name: " Alexandra  Rivera " };
  expect([nameFrom(draft), preferredFrom(draft)]).toEqual(["Alexandra Rivera", "Alexandra"]);
  expect(preferredFrom({ ...draft, preferred: "  Alex  R. " })).toBe("Alex R.");
  expect(signatureFrom({ ...draft, preferred: "Alex" })[0]).toBe("Alexandra Rivera");
  expect(preferredFrom(blank)).toBe("");
});

it("shows only what the player filled in", () => {
  expect(signatureFrom({ ...blank, name: "  Alex   Rivera " })[0]).toBe("Alex Rivera");
  expect(signatureFrom({ ...blank, name: "Alex", choice: "they" })[0]).toBe("Alex (they/them)");
  expect(signatureFrom(custom("ze", "zir", "zir"))[0]).toBe("Alex (ze/zir)");
  expect(signatureFrom(custom("ze", "", ""))[0]).toBe("Alex");
  expect(nameFrom(blank)).toBe("");
});
