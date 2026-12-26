import { expect, it } from "vitest";
import { fileName, foldersAbove, search, treeOf } from "./paths.ts";

const files = {
  "Bank.sln": "",
  "src/Server/Program.cs": "using System;\n\n    Console.WriteLine(\"Listening\");\n",
  "src/Server/Models/Row.cs": "class Row { }\n",
  "src/Core/Account.cs": "class Account { }\n",
  "Loose.cs": "class Loose { }\n",
};

it("puts files into their folders, by name", () => {
  expect(treeOf(Object.keys(files))).toEqual({
    path: "",
    folders: [{
      path: "src",
      folders: [
        { path: "src/Core", folders: [], files: ["src/Core/Account.cs"] },
        { path: "src/Server", folders: [{ path: "src/Server/Models", folders: [], files: ["src/Server/Models/Row.cs"] }], files: ["src/Server/Program.cs"] },
      ],
      files: [],
    }],
    files: ["Bank.sln", "Loose.cs"],
  });
});

it("knows a file's name and the folders above it", () => {
  expect(fileName("src/Server/Program.cs")).toBe("Program.cs");
  expect(fileName("Loose.cs")).toBe("Loose.cs");
  expect(foldersAbove("src/Server/Program.cs")).toEqual(["src", "src/Server"]);
  expect(foldersAbove("Loose.cs")).toEqual([]);
});

it("searches names and lines, and capital letters do not matter", () => {
  expect(search(files, "console.")).toEqual({
    files: [], more: false,
    matches: [{ file: "src/Server/Program.cs", line: 3, column: 5, text: ["", "Console.", "WriteLine(\"Listening\");"] }],
  });
  const row = search(files, " ROW ");
  expect(row.files).toEqual(["src/Server/Models/Row.cs"]);
  expect(row.matches).toHaveLength(1);
  expect(search(files, "  ").matches).toEqual([]);
  expect(search({ "a.cs": "x\n".repeat(300) }, "x")).toMatchObject({ more: true });
});
