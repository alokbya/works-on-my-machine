import { describe, expect, it } from "vitest";
import { placeMenu, visiblePart } from "./place-menu.ts";
import { shortened } from "./text-items.ts";

describe("the place of a menu", () => {
  const room = { left: 100, top: 50, right: 900, bottom: 650 };
  const menu = { width: 200, height: 300 };

  it.each([
    ["in the middle, right and down from the click", { x: 400, y: 200 }, { left: 400, top: 200 }],
    ["at the right edge, to the left", { x: 850, y: 200 }, { left: 650, top: 200 }],
    ["at the bottom, up", { x: 400, y: 640 }, { left: 400, top: 340 }],
    ["in the corner, both", { x: 899, y: 649 }, { left: 699, top: 349 }],
    ["with a click outside, still on the monitor", { x: 20, y: 10 }, { left: 100, top: 50 }],
  ])("%s", (_where, click, place) => {
    expect(placeMenu(click, menu, room)).toEqual(place);
  });

  it("starts at the top when the menu is higher than the monitor", () => {
    expect(placeMenu({ x: 400, y: 400 }, { width: 200, height: 900 }, room).top).toBe(50);
  });

  it("only counts the part of the monitor that the browser window shows", () => {
    expect(visiblePart({ left: -40, top: 20, right: 1300, bottom: 900 }, { width: 1200, height: 700 })).toEqual({ left: 0, top: 20, right: 1200, bottom: 700 });
  });
});

it("a long selection is short in the menu, and always one line", () => {
  expect(shortened("  Nullable\n\tobject ")).toBe("Nullable object");
  expect(shortened("Nullable object must have a value.")).toBe("Nullable object must ha…");
  expect(shortened(" \n ")).toBe("");
});
