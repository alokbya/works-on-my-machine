import { expect, test } from "vitest";
import { keepNewest } from "./scrollback.ts";

const entry = (line: string, text: string) => ({ prompt: { path: "~", branch: null }, line, text });

test("everything stays while there is room", () => {
  const entries = [entry("ls", "a\nb\n"), entry("pwd", "/home/dev\n")];
  expect(keepNewest(entries)).toEqual(entries);
});

test("the oldest text goes first, also in the middle of a long answer", () => {
  expect(keepNewest([entry("one", "1111"), entry("two", "2222"), entry("six", "6666")], 10)).toEqual([entry("two", "222"), entry("six", "6666")]);
  expect(keepNewest([entry("ls", "a"), entry("cat", "0123456789")], 4)).toEqual([entry("cat", "6789")]);
});
