import { expect, test } from "vitest";
import { REPO_FOLDER } from "../../shared/disk.ts";
import { deletionQuestion } from "./changes.ts";

test("the question before deleting says what else goes, and who still has a copy", () => {
  const contents = {
    files: { "Documents/a.txt": "A", "Documents/Old/b.txt": "B", "one/c.txt": "C", [`${REPO_FOLDER}/README.md`]: "" },
    folders: ["Documents", "Documents/Old", "one", "empty", REPO_FOLDER],
  };
  expect(deletionQuestion(contents, "Documents/a.txt")).toMatch(/^Delete a\.txt\? Nobody has a copy\./);
  expect(deletionQuestion(contents, "Documents")).toMatch(/^Delete Documents and the 2 files in it\?/);
  expect(deletionQuestion(contents, "one")).toMatch(/^Delete one and the file in it\?/);
  expect(deletionQuestion(contents, "empty")).toMatch(/^Delete empty\?/);
  expect(deletionQuestion(contents, `${REPO_FOLDER}/README.md`)).toBe("Delete README.md? Git only has what you committed.");
});
