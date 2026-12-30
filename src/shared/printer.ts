import type { Job } from "./desk.ts";

// The tray is recomputed from the sequence, including after undo and restore.
export function trays(jobs: readonly Job[]) {
  const sam = jobs.filter((job, index) => job.file !== jobs[index - 1]?.file);
  const expected = jobs.filter((job, index) => jobs.findIndex((other) => other.id === job.id) === index);
  const seen = new Set<number>();
  const revised = jobs.filter((job) => {
    if (seen.has(job.id)) return false;
    seen.add(job.id);
    return true;
  });
  const mismatch = jobs.findIndex(
    (job, index) => (job.file !== jobs[index - 1]?.file) !== !jobs.slice(0, index).some((other) => other.id === job.id),
  );
  return { sam, expected, revised, mismatch };
}
export const validSequence = (jobs: readonly Job[]) =>
  jobs.length <= 30 &&
  jobs.every(
    ({ id, file }, i) =>
      Number.isSafeInteger(id) &&
      id > 0 &&
      file.trim() &&
      file.length <= 36 &&
      jobs.slice(0, i).every((other) => other.id !== id || other.file === file),
  );
