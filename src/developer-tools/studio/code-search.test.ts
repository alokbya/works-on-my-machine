import { expect, it } from "vitest";
import { type FoundList, resultOf, titleOf } from "./code-search.ts";

const files = { "src/IShop.cs": "interface IShop\n{\n    void Open();\n}", "src/Shop.cs": "class Shop : IShop\n{\n    public void Open() { }\n}" };
const contract = { file: "src/IShop.cs", line: 3, column: 10, endColumn: 14, isDefinition: true };
const method = { file: "src/Shop.cs", line: 3, column: 17, endColumn: 21, isDefinition: true };
const call = { ...method, line: 1, column: 7, endColumn: 11, isDefinition: false };
const here = { file: "src/IShop.cs", line: 3 };
const found = (...places: (typeof method)[]) => ({ name: "Open", places, elsewhere: null });
const listed = (result: ReturnType<typeof resultOf>): FoundList => {
  expect(result).toHaveProperty("list");
  return (result as { list: FoundList }).list;
};

it("lists references with their lines, and counts only the uses", () => {
  const list = listed(resultOf("references", found(contract, method, call), files, here));
  expect(list.places.map(({ text }) => text)).toEqual([["void ", "Open", "();"], ["public void ", "Open", "() { }"], ["class ", "Shop", " : IShop"]]);
  expect(titleOf(list)).toBe("1 reference to Open");
  expect(titleOf(listed(resultOf("references", found(contract), files, here)))).toBe("No references to Open");
});

it("goes to the only implementation or base at once, and lists several", () => {
  expect(resultOf("implementations", found(method), files, here)).toMatchObject({ goTo: { file: "src/Shop.cs", line: 3, column: 17 } });
  expect(resultOf("implementations", found(method), files, method)).toEqual({ say: "This is the only implementation of 'Open'" });
  expect(titleOf(listed(resultOf("implementations", found(method, call), files, here)))).toBe("2 implementations of Open");
  expect(titleOf(listed(resultOf("bases", found(method, contract), files, here)))).toBe("2 base classes and interfaces of Open");
});

it("says why there is nothing to show", () => {
  expect(resultOf("references", { name: null }, files, here)).toEqual({ say: "There is no C# name here" });
  expect(resultOf("implementations", found(), files, here)).toEqual({ say: "No implementation of 'Open' found in the bank's code" });
  expect(resultOf("bases", found(), files, here)).toEqual({ say: "No base class or interface found for 'Open'" });
  expect(resultOf("bases", { ...found(), elsewhere: "Controller" }, files, here)).toEqual({ say: "'Open' is based on 'Controller', which is not in the bank's code" });
});

it("lists at most 200 places, and still says how many there are", () => {
  const list = listed(resultOf("references", found(...Array.from({ length: 300 }, () => call)), files, here));
  expect([list.count, list.places.length]).toEqual([300, 200]);
});
