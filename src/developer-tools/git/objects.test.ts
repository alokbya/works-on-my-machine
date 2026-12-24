import { expect, it } from "vitest";
import { createGitObjects } from "./objects.ts";

const author = { name: "Sam Whitfield", email: "sam@thirdprairie.example", timestamp: 1447776000, timezoneOffset: 360 };

function openRepository(files = new Map<string, Uint8Array>()) {
  return {
    files,
    git: createGitObjects({
      names: () => [...files.keys()],
      read: (name) => files.get(name),
      write: (name, bytes) => void files.set(name, bytes),
      remove: (name) => void files.delete(name),
    }),
  };
}

const table = (...columns: string[]) => `<table>\n${columns.map((column) => `  <th>${column}</th>\n`).join("")}</table>\n`;

it("commits files in folders and reads them again after a reload", async () => {
  const { files, git } = openRepository();
  const source = { "List.tsx": table("Name"), "tests/ListTests.cs": "class ListTests { }\n" };
  const first = await git.commit(source, [], "First", author);
  const second = await git.commit({ ...source, "New.cs": "" }, [first], "Second", author);

  const reopened = openRepository(files).git;
  expect(await reopened.filesAt(first)).toEqual(source);
  expect((await reopened.log(second)).map(({ message }) => message)).toEqual(["Second", "First"]);
  expect([await reopened.contains(second, first), await reopened.contains(first, second)]).toEqual([true, false]);
});

it("merges changes in different files", async () => {
  const { git } = openRepository();
  const base = await git.commit({ "a.cs": "a\n", "tests/b.cs": "b\n" }, [], "Base", author);
  const ours = await git.commit({ "a.cs": "ours\n", "tests/b.cs": "b\n" }, [base], "Ours", author);
  const theirs = await git.commit({ "a.cs": "a\n", "tests/b.cs": "theirs\n", "c.cs": "new\n" }, [base], "Theirs", author);
  expect(await git.merge(ours, theirs, author)).toEqual({ kind: "merged", files: { "a.cs": "ours\n", "tests/b.cs": "theirs\n", "c.cs": "new\n" } });
});

it("marks the lines where two people changed the same place", async () => {
  const { git } = openRepository();
  const other = { "tests/b.cs": "b\n" };
  const base = await git.commit({ "List.tsx": table("Name"), ...other }, [], "Base", author);
  const ours = await git.commit({ "List.tsx": table("Name", "Last contacted"), ...other }, [base], "Ours", author);
  const theirs = await git.commit({ "List.tsx": table("Name", "Branch"), ...other, "c.cs": "new\n" }, [base], "Theirs", author);
  const result = await git.merge(ours, theirs, author);
  expect(result).toMatchObject({ kind: "conflicts", conflicts: ["List.tsx"] });
  expect(result.files).toEqual({
    ...other,
    "c.cs": "new\n",
    "List.tsx": "<table>\n  <th>Name</th>\n<<<<<<< master\n  <th>Last contacted</th>\n=======\n  <th>Branch</th>\n>>>>>>> origin/master\n</table>\n",
  });
});
