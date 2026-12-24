// Finds this project's folders and reads its content files.

import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ContentFiles } from "../src/shared/formats/mission.ts";

export const projectFolder = resolve(import.meta.dirname, "..");

/** Every file below a folder of the project, by its path from there with forward slashes. */
export function readFolder(folder: string): Record<string, string> {
  const root = join(projectFolder, folder);
  return Object.fromEntries(
    readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .map((path) => [path.slice(root.length + 1).replaceAll("\\", "/"), readFileSync(path, "utf8").replaceAll("\r\n", "\n")]),
  );
}

export const readContent = (): ContentFiles => readFolder("content");

export const WEB_PAGES = "src/invented-web/pages";

export function readWebPages(): Record<string, string> {
  return Object.fromEntries(Object.entries(readFolder(WEB_PAGES)).map(([path, text]) => [`${WEB_PAGES}/${path}`, text]));
}
