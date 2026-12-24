// The file system that isomorphic-git works on. Git's objects (every version of every file, and every commit) are saved
// with the game. Everything else that isomorphic-git writes is only needed for a moment, and stays in memory.
//
// Where each branch is belongs to the folder's own state (see tools.ts), not to a file. That way, a commit and the
// player's files always change in one step, and a reload never finds them halfway.

import type { OwnFiles } from "../../shared/parts.ts";

const OBJECTS = "/git/objects/";

export function createGitFiles(own: Pick<OwnFiles, "names" | "read" | "write" | "remove">) {
  /** null marks a folder. */
  const memory = new Map<string, Uint8Array | null>([["/", null]]);

  const clean = (path: string) => `/${path.split("/").filter((part) => part && part !== ".").join("/")}`;
  const isSaved = (path: string) => path.startsWith(OBJECTS) && /\/[0-9a-f]{2}\/[0-9a-f]{38}$/.test(path);
  const savedName = (path: string) => path.slice(1);
  const names = () => [...memory.keys(), ...own.names().filter((name) => name.startsWith("git/")).map((name) => `/${name}`)];

  /** The file's bytes, or null for a folder. */
  function find(path: string): Uint8Array | null {
    const name = clean(path);
    const entry = isSaved(name) ? own.read(savedName(name)) : memory.get(name);
    if (entry !== undefined) {
      return entry;
    }
    if (names().some((other) => other.startsWith(`${name}/`))) {
      return null;
    }
    throw Object.assign(new Error(`ENOENT: no such file or directory: ${path}`), { code: "ENOENT" });
  }

  async function stat(path: string) {
    const entry = find(path);
    return {
      type: entry ? "file" : "dir", mode: entry ? 0o100644 : 0o040000, size: entry?.length ?? 0, ino: 0,
      mtimeMs: 0, ctimeMs: 0, isFile: () => entry !== null, isDirectory: () => entry === null, isSymbolicLink: () => false,
    };
  }

  const noLinks = async () => { throw new Error("There are no links here."); };
  return {
    promises: {
      async readFile(path: string, options?: string | { encoding?: string }): Promise<string | Uint8Array> {
        const bytes = find(path) ?? new Uint8Array();
        return (typeof options === "string" ? options : options?.encoding) ? new TextDecoder().decode(bytes) : bytes;
      },
      async writeFile(path: string, data: string | Uint8Array) {
        const name = clean(path);
        // A copy, because isomorphic-git may hand over a small piece of a large buffer.
        const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
        if (isSaved(name)) {
          own.write(savedName(name), bytes);
        } else {
          memory.set(name, bytes);
        }
      },
      async unlink(path: string) {
        memory.delete(clean(path));
      },
      async readdir(path: string) {
        find(path);
        const folder = clean(path) === "/" ? "/" : `${clean(path)}/`;
        const below = names().filter((name) => name !== "/" && name.startsWith(folder));
        return [...new Set(below.map((name) => name.slice(folder.length).split("/")[0]!))];
      },
      async mkdir(path: string) {
        memory.set(clean(path), null);
      },
      async rmdir(path: string) {
        memory.delete(clean(path));
      },
      stat,
      lstat: stat,
      readlink: noLinks,
      symlink: noLinks,
    },
  };
}
