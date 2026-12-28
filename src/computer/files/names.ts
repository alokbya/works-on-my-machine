import { type DiskContents, exists, pathIn } from "../../shared/disk.ts";

/** "New folder", or "New folder 2" if there is already one. */
export function freeName(disk: DiskContents, folder: string, name: string): string {
  let next = name;
  for (let number = 2; exists(disk, pathIn(folder, next)); number++) {
    next = `${name} ${number}`;
  }
  return next;
}
