// The player's files, as Files, Blotter and Rash see them: the bank's code and everything else in the home folder (PC-8).
// Every path starts below the home folder: "customer-lookup/README.md" or "Documents/notes.txt". The home folder is "".

/** Where Rash shows the home folder. */
export const HOME = "/home/dev";
/** The folder with the bank's code. Studio, Git and Build Mule only know what is in it. */
export const REPO_FOLDER = "customer-lookup";
export const DOCUMENTS = "Documents";
/** What is in this folder is on the desktop, too. */
export const DESKTOP = "Desktop";

/** Everything on the disk at one moment. */
export interface DiskContents {
  /** The text of each file. Null for a program that the player built, because nobody can read it. */
  readonly files: Readonly<Record<string, string | null>>;
  /** Every folder except the home folder, also the empty ones. */
  readonly folders: readonly string[];
}

/** Provided by Developer tools. Each change gives back null, or in plain words why it is not possible. */
export interface Disk {
  /** The same object until something changes. */
  contents(): DiskContents;
  subscribe(onChange: () => void): () => void;
  /** Creates or replaces a file. Its folder has to exist. */
  write(path: string, text: string): string | null;
  makeFolder(path: string): string | null;
  rename(path: string, name: string): string | null;
  /** Removes a file, or a folder with everything in it. */
  remove(path: string): string | null;
}

/** "notes.txt" for "Documents/notes.txt". */
export const nameOf = (path: string): string => path.slice(path.lastIndexOf("/") + 1);
/** "Documents" for "Documents/notes.txt", and "" for "Documents". */
export const parentOf = (path: string): string => path.slice(0, Math.max(0, path.lastIndexOf("/")));
export const pathIn = (folder: string, name: string): string => folder === "" ? name : `${folder}/${name}`;
export const isInside = (path: string, folder: string): boolean => folder === "" || path === folder || path.startsWith(`${folder}/`);

/** "a" and "a/b" for "a/b/c.txt". */
export function foldersAbove(path: string): string[] {
  const names = path.split("/").slice(0, -1);
  return names.map((_name, index) => names.slice(0, index + 1).join("/"));
}

export const isFolder = ({ folders }: DiskContents, path: string): boolean => path === "" || folders.includes(path);
export const exists = (disk: DiskContents, path: string): boolean => Object.hasOwn(disk.files, path) || isFolder(disk, path);

/** The folder itself, or the nearest one above it that still exists. */
export const nearestFolder = (disk: DiskContents, folder: string): string => isFolder(disk, folder) ? folder : nearestFolder(disk, parentOf(folder));

const byName = (one: string, other: string) => nameOf(one).localeCompare(nameOf(other), "en");

/** What is directly in a folder, as paths from A to Z. */
export function listFolder({ files, folders }: DiskContents, folder: string): { readonly folders: readonly string[]; readonly files: readonly string[] } {
  const here = (paths: readonly string[]) => paths.filter((path) => parentOf(path) === folder && path !== "").sort(byName);
  return { folders: here(folders), files: here(Object.keys(files)) };
}

const LONGEST_NAME = 80;

/** What is wrong with a name for a file or a folder, or null. */
export function problemWithName(name: string): string | null {
  if (!name.trim()) {
    return "It needs a name.";
  }
  if (name === "." || name === "..") {
    return `Every folder already has a "${name}".`;
  }
  if (/[/\\\p{Cc}]/u.test(name)) {
    return "A name cannot have a slash in it.";
  }
  return name.length > LONGEST_NAME ? `A name has ${LONGEST_NAME} letters at most.` : null;
}

/** The program that opens a file or a folder. Null for a program that the player built: nothing on this computer reads it. */
export function programFor({ files }: DiskContents, path: string): "files" | "studio" | "notepad" | null {
  if (!Object.hasOwn(files, path)) {
    return "files";
  }
  if (files[path] === null) {
    return null;
  }
  // Studio only knows the bank's code, and a note in that folder is still a note.
  return isInside(path, REPO_FOLDER) && !/\.(txt|log)$/i.test(path) ? "studio" : "notepad";
}
