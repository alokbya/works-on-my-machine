import { expect, it } from "vitest";
import { NO_VISITS, step, visit, type Visit, type Visits } from "./visits.ts";

const everything = () => true;
const at = (file: string, line: number): Visit => ({ file, line, column: 1 });
/** Goes to places one after the other. The player leaves each file at line 7. */
const walk = (...places: Visit[]): Visits => places.reduce<Visits>((visits, place, index) => {
  const before = places[index - 1];
  return visit(visits, before ? at(before.file, 7) : null, place);
}, NO_VISITS);

it("goes back to where the player left a file, and forward again", () => {
  const visits = walk({ file: "a" }, at("b", 20), { file: "c" });
  const back = step(visits, -1, at("c", 3), everything)!;
  expect(back.to).toEqual(at("b", 7));
  const first = step(back.visits, -1, at("b", 8), everything)!;
  expect(first.to).toEqual(at("a", 7));
  expect(step(first.visits, -1, at("a", 7), everything)).toBeNull();
  const forward = step(first.visits, 1, at("a", 9), everything)!;
  expect(forward.to).toEqual(at("b", 8));
  expect(step(forward.visits, 1, at("b", 8), everything)!.to).toEqual(at("c", 3));
  expect(step(forward.visits, -1, at("b", 8), everything)!.to).toEqual(at("a", 9));
});

it("knows two places in one file, such as a call and the method", () => {
  const visits = visit(walk({ file: "a" }), at("a", 30), at("a", 4));
  expect(step(visits, -1, at("a", 5), everything)!.to).toEqual(at("a", 30));
  expect(visit(visits, at("a", 4), at("a", 4)).places).toHaveLength(2);
});

it("forgets what was in front only when the player goes somewhere else", () => {
  const { visits } = step(walk({ file: "a" }, { file: "b" }), -1, at("b", 1), everything)!;
  expect(step(visit(visits, at("a", 1), { file: "a" }), 1, at("a", 1), everything)!.to.file).toBe("b");
  const elsewhere = visit(visits, at("a", 1), { file: "c" });
  expect(elsewhere.places.map(({ file }) => file)).toEqual(["a", "c"]);
  expect(step(elsewhere, 1, at("c", 1), everything)).toBeNull();
});

it("leaves out files that are gone", () => {
  const visits = walk({ file: "a" }, { file: "gone" }, { file: "c" });
  expect(step(visits, -1, at("c", 1), (file) => file !== "gone")!.to.file).toBe("a");
});

it("returns to the last place when a comparison covers the editor, or when its tab was closed", () => {
  const visits = walk({ file: "a" }, { file: "b" });
  expect(step(visits, -1, null, everything)).toEqual({ visits, to: { file: "b" } });
  expect(step(visits, -1, at("a", 7), everything)!.to.file).toBe("b");
  expect(step(NO_VISITS, -1, null, everything)).toBeNull();
});

it("begins with the open file on a day from before the buttons, and never grows without end", () => {
  expect(visit(NO_VISITS, at("a", 5), { file: "b" }).places).toEqual([at("a", 5), { file: "b" }]);
  const many = walk(...Array.from({ length: 80 }, (_, index) => ({ file: `file-${index}` })));
  expect(many.places).toHaveLength(50);
  expect(step(many, -1, at("file-79", 1), everything)!.to.file).toBe("file-78");
});
