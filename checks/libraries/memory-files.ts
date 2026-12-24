// The smallest file system that isomorphic-git accepts. The Developer tools folder decides on the real one.

interface FileStat {
  readonly type: "file" | "dir";
  readonly mode: number;
  readonly size: number;
  readonly ino: number;
  readonly mtimeMs: number;
  readonly ctimeMs: number;
  isFile(): boolean;
  isDirectory(): boolean;
  isSymbolicLink(): boolean;
}

export function createMemoryFileSystem() {
  const files = new Map<string, Uint8Array | null>([["/", null]]); // null marks a folder
  const clean = (path: string) => path.replace(/\/+/g, "/").replace(/(?<=.)\/$/, "").replace(/\/\.$/, "") || "/";
  const find = (path: string) => {
    const entry = files.get(clean(path));
    if (entry === undefined) {
      throw Object.assign(new Error(`ENOENT: ${path}`), { code: "ENOENT" });
    }
    return entry;
  };
  const stat = async (path: string): Promise<FileStat> => {
    const entry = find(path);
    return {
      type: entry ? "file" : "dir", mode: entry ? 0o100644 : 0o040000, size: entry?.length ?? 0, ino: 0,
      mtimeMs: 0, ctimeMs: 0, isFile: () => entry !== null, isDirectory: () => entry === null, isSymbolicLink: () => false,
    };
  };
  const promises = {
    readFile: async (path: string, options?: string | { encoding?: string }) => {
      const bytes = find(path) ?? new Uint8Array();
      return (typeof options === "string" ? options : options?.encoding) ? new TextDecoder().decode(bytes) : bytes;
    },
    writeFile: async (path: string, data: string | Uint8Array) => {
      files.set(clean(path), typeof data === "string" ? new TextEncoder().encode(data) : data);
    },
    unlink: async (path: string) => { files.delete(clean(path)); },
    readdir: async (path: string) => {
      const folder = clean(path) === "/" ? "/" : `${clean(path)}/`;
      return [...files.keys()].filter((name) => name !== "/" && name.startsWith(folder) && !name.slice(folder.length).includes("/"))
        .map((name) => name.slice(folder.length));
    },
    mkdir: async (path: string) => { files.set(clean(path), null); },
    rmdir: async (path: string) => { files.delete(clean(path)); },
    stat,
    lstat: stat,
    readlink: async () => { throw new Error("There are no links here."); },
    symlink: async () => { throw new Error("There are no links here."); },
  };
  return { promises };
}
