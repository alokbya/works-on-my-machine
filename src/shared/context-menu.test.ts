import { expect, test } from "vitest";
import { type MenuItem, tidyItems } from "./context-menu.ts";

const entry = (label: string): MenuItem => ({ label, run: () => {} });
const shown = (...items: MenuItem[]) => tidyItems(items).map((item) => item === "line" ? "—" : item.label);

test("entries that do not fit are left out, and no line stands alone", () => {
  expect(shown("line", entry("Open"), false, "line", null, "line", entry("Close"), "line", undefined)).toEqual(["Open", "—", "Close"]);
  expect(shown("line", false, "line")).toEqual([]);
  expect(shown()).toEqual([]);
});
