// The player's files: the same ones for Files and Blotter, which use the disk, and for Rash.

import { beforeEach, describe, expect, it } from "vitest";
import type { GameEvent } from "../shared/events.ts";
import { type Disk, listFolder, problemWithName, programFor } from "../shared/disk.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import { createDisk, DISK_FULL } from "./disk.ts";
import { type DeveloperState, newDeveloperState } from "./state.ts";
import { createShell, type ShellTools } from "./terminal/shell.ts";

const CODE = { "README.md": "Read me", "src/Bank/Money.cs": "class Money {}", "src/Bank/Month.cs": "class Month {}" };
const DLL = "src/Bank/bin/Debug/Bank.dll";

let state: DeveloperState;
let disk: Disk;
let events: GameEvent[];
let rash: (line: string) => Promise<string>;

function newRash(): typeof rash {
  const game = {
    getState: () => ({ player: { fullName: "Alex Doe" }, clock: { day: "tuesday", minutes: 9 * 60 + 41 } }),
    send: (event: GameEvent) => events.push(event),
  } as unknown as Game;
  const shell = createShell(game, { whenReady: async () => {} } as unknown as ShellTools, () => state, (change) => { state = { ...state, ...change }; });
  return async (line) => (await shell.run(line)).text;
}

beforeEach(() => {
  state = { ...newDeveloperState(), files: CODE, committed: CODE, outputs: { [DLL]: "1" } };
  disk = createDisk({ getState: () => state, setState: (next: DeveloperState) => { state = next; }, subscribe: () => () => {} } as unknown as OwnData<DeveloperState>);
  events = [];
  rash = newRash();
});

describe("the disk", () => {
  it("has the bank's code, the player's folders and the built programs", () => {
    expect(listFolder(disk.contents(), "")).toEqual({ folders: ["customer-lookup", "Desktop", "Documents"], files: [] });
    expect(listFolder(disk.contents(), "customer-lookup/src/Bank")).toEqual({
      folders: ["customer-lookup/src/Bank/bin"], files: ["customer-lookup/src/Bank/Money.cs", "customer-lookup/src/Bank/Month.cs"],
    });
    expect(disk.contents().files[`customer-lookup/${DLL}`]).toBeNull();
    expect(disk.contents()).toBe(disk.contents());
  });

  it("keeps a note out of the code, and lets the code be the same object, so that nothing compiles again", () => {
    expect(disk.write("Documents/notes.txt", "Ask Gwen")).toBeNull();
    expect(state.files).toBe(CODE);
    expect(state.home).toEqual({ "Documents/notes.txt": "Ask Gwen" });
    expect(disk.write("customer-lookup/notes.txt", "Ask Sam")).toBeNull();
    expect(state.files).toEqual({ ...CODE, "notes.txt": "Ask Sam" });
  });

  it("says why something is not possible, and changes nothing then", () => {
    const before = state;
    for (const problem of [
      disk.write("Documents", "x"), disk.write("Pictures/x.txt", "x"), disk.write("Documents/", "x"), disk.write(`customer-lookup/${DLL}`, "x"),
      disk.makeFolder("Documents"), disk.makeFolder("customer-lookup/README.md"), disk.rename("Desktop", "Documents"), disk.rename("Desktop", "a/b"),
      disk.rename("customer-lookup", "old"), disk.remove("customer-lookup"), disk.remove(""),
    ]) {
      expect(problem).toMatch(/\.$/);
    }
    expect(state).toBe(before);
  });

  it("renames a folder with everything in it, and Studio's open files go with it", () => {
    state = { ...state, studio: { ...state.studio, tabs: ["src/Bank/Money.cs", "README.md"], active: "src/Bank/Money.cs" } };
    expect(disk.rename("customer-lookup/src/Bank", "Money")).toBeNull();
    expect(Object.keys(state.files)).toEqual(["README.md", "src/Money/Money.cs", "src/Money/Month.cs"]);
    expect(state.studio).toMatchObject({ tabs: ["src/Money/Money.cs", "README.md"], active: "src/Money/Money.cs" });
    expect(state.outputs).toEqual({});
  });

  it("keeps a folder when its last file is gone, and a new empty one", () => {
    disk.write("Documents/notes.txt", "x");
    disk.remove("Documents/notes.txt");
    disk.makeFolder("Documents/Ideas");
    disk.remove("customer-lookup/src/Bank");
    expect(disk.contents().folders).toEqual(["Desktop", "Documents", "Documents/Ideas", "customer-lookup", "customer-lookup/src"]);
    disk.remove("Documents");
    expect(disk.contents().folders).toEqual(["Desktop", "customer-lookup", "customer-lookup/src"]);
  });

  it("is full at some point, but the bank's code always fits", () => {
    const long = "x".repeat(600_000);
    expect(disk.write("Documents/1.txt", long)).toBeNull();
    expect(disk.write("Documents/2.txt", long)).toBe(DISK_FULL);
    expect(disk.write("customer-lookup/2.txt", long)).toBeNull();
    expect(Object.keys(state.home!)).toEqual(["Documents/1.txt"]);
  });

  it("knows which program opens a file", () => {
    disk.write("customer-lookup/notes.txt", "");
    disk.write("Documents/Idea.cs", "");
    const program = (path: string) => programFor(disk.contents(), path);
    expect(["", "Documents", "customer-lookup/README.md", "customer-lookup/notes.txt", "Documents/Idea.cs", `customer-lookup/${DLL}`].map(program))
      .toEqual(["files", "files", "studio", "notepad", "notepad", null]);
  });

  it.each(["", "  ", ".", "..", "a/b", "a\\b", "a\nb", "x".repeat(81)])("does not take the name %j", (name) => {
    expect(problemWithName(name)).not.toBeNull();
  });

  it("takes names that JavaScript uses for something else", () => {
    expect(disk.write("Documents/constructor", "x")).toBeNull();
    expect(disk.makeFolder("toString")).toBeNull();
    expect(programFor(disk.contents(), "toString")).toBe("files");
  });
});

describe("Rash on the same disk", () => {
  it("sees what Blotter saved, and the other way round", async () => {
    disk.write("Documents/notes.txt", "Ask Gwen\n");
    expect(await rash("cat ~/Documents/notes.txt && ls ~")).toBe("Ask Gwen\nDesktop\nDocuments\ncustomer-lookup\n");
    await rash("echo 'and Sam' >> ~/Documents/notes.txt; mkdir -p ~/Documents/old/2014; touch ~/Desktop/todo.txt");
    expect(state.home).toEqual({ "Documents/notes.txt": "Ask Gwen\nand Sam\n", "Desktop/todo.txt": "" });
    expect(disk.contents().folders).toContain("Documents/old/2014");
    expect(state.files).toBe(CODE);
  });

  it("follows what Files does between two commands", async () => {
    await rash("echo one > ~/Documents/1.txt; mkdir ~/Documents/old; cd ~/Documents/old");
    disk.rename("Documents/1.txt", "2.txt");
    disk.remove("Documents/old");
    expect(await rash("pwd; ls ~/Documents")).toBe("/home/dev/customer-lookup\n2.txt\n");
  });

  it("moves files between the repository and the rest, and they are still there after a reload", async () => {
    await rash("mv README.md ~/Desktop/ && cp ~/Desktop/README.md ~/Documents/copy.md && rm src/Bank/Month.cs");
    expect(Object.keys(state.files)).toEqual(["src/Bank/Money.cs"]);
    expect(await newRash()("cat ~/Documents/copy.md; ls ~/Desktop")).toBe("Read meREADME.md\n");
  });

  it("removes a built program from the disk", async () => {
    await rash(`rm ${DLL}`);
    expect(state.outputs).toEqual({});
    expect(disk.contents().folders).toContain("customer-lookup/src/Bank/bin/Debug");
  });

  it("gives every file the time of the story", async () => {
    await rash("echo x > ~/Documents/x.txt");
    expect(await rash("ls -l ~/Documents ~/customer-lookup")).not.toMatch(/202\d/);
    expect(await rash("ls -l ~/Documents")).toMatch(/Nov 17/);
  });

  it("says when the disk is full, and forgets what did not fit", async () => {
    disk.write("Documents/1.txt", "x".repeat(900_000));
    expect(await rash("cat ~/Documents/1.txt ~/Documents/1.txt > ~/Documents/2.txt")).toContain("rash: The disk is full.");
    expect(await rash("ls ~/Documents")).toBe("1.txt\n");
    expect(Object.keys(state.home!)).toEqual(["Documents/1.txt"]);
  });

  it("opens files, folders and addresses in the right program", async () => {
    await rash("echo x > ~/Documents/x.txt");
    await rash("open ~/Documents/x.txt; open .; open ~; open lookabout.example");
    expect(events).toEqual([
      { type: "disk/opened", path: "Documents/x.txt" }, { type: "disk/opened", path: "customer-lookup" }, { type: "disk/opened", path: "" },
      { type: "computer/tool-opened", tool: "browser" }, { type: "browser/navigated", address: "lookabout.example" },
    ]);
    expect(await rash(`open ${DLL}`)).toContain("compiled program");
    expect(await rash("echo x > /tmp/x; open /tmp/x")).toContain("only files in /home/dev");
  });
});
