import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { projectFolder } from "../../checks/files.ts";
import { findSong, formatLength, licenseAddress, licenseName, songAfter, SONGS, volumeFor } from "./songs.ts";

const folder = join(projectFolder, "src/music/songs");

/** The length that the file itself states, in seconds. */
function lengthInFile(file: Buffer): number {
  const header = file.indexOf("mvhd") + 4;
  return file.readUInt32BE(header + 16) / file.readUInt32BE(header + 12);
}

it("has one file for each song, and each file is as long as the list says", () => {
  expect(SONGS.map(({ id }) => `${id}.m4a`).sort()).toEqual(readdirSync(folder).sort());
  for (const { id, file, seconds } of SONGS) {
    expect(file, id).toContain(`/songs/${id}.m4a`);
    expect(Math.abs(lengthInFile(readFileSync(join(folder, `${id}.m4a`))) - seconds), id).toBeLessThan(1);
  }
});

it("starts each song at once, because its table of contents comes before the sound", () => {
  for (const { id } of SONGS) {
    const file = readFileSync(join(folder, `${id}.m4a`));
    expect(file.indexOf("moov"), id).toBeLessThan(file.indexOf("mdat"));
  }
});

it("fills an hour", () => {
  expect(SONGS.reduce((sum, { seconds }) => sum + seconds, 0)).toBeGreaterThan(60 * 60);
});

it("has only songs from before 2023, the year in which programs that write songs became common", () => {
  expect(SONGS.filter(({ year }) => year >= 2023)).toEqual([]);
});

it("names every song, its musician and its license in CREDITS.md", () => {
  const credits = readFileSync(join(projectFolder, "CREDITS.md"), "utf8").split("\n");
  for (const song of SONGS) {
    const line = credits.find((one) => one.includes(`\`${song.id}.m4a\``));
    for (const part of [song.title, song.musician, String(song.year), song.page, licenseName(song), licenseAddress(song)]) {
      expect(line, song.id).toContain(part);
    }
  }
});

it("goes around the list in both directions, also from a song that is gone", () => {
  const [first, second] = [SONGS[0]!, SONGS[1]!];
  const last = SONGS.at(-1)!;
  expect([songAfter(first.id, 1), songAfter(last.id, 1), songAfter(first.id, -1)]).toEqual([second, first, last]);
  expect([findSong("gone"), songAfter("gone", 1)]).toEqual([first, second]);
});

it("turns loud songs down, so that all are about equally loud", () => {
  const heard = SONGS.map((song) => song.loudness + 20 * Math.log10(volumeFor(song, 1)));
  expect(Math.max(...heard) - Math.min(...heard)).toBeLessThan(0.5);
  expect([volumeFor(SONGS[0]!, 0), volumeFor({ ...SONGS[0]!, loudness: -40 }, 1)]).toEqual([0, 1]);
});

it("writes lengths like a clock", () => {
  expect([0, 9.7, 60, 283].map(formatLength)).toEqual(["0:00", "0:09", "1:00", "4:43"]);
});
