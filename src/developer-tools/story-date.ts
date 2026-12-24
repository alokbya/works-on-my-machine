// Dates for commits and builds. The bank is in a place six hours behind UTC.

import { type Named, PEOPLE, type PersonId } from "../shared/people.ts";
import type { GameState } from "../shared/state.ts";
import { formatTime } from "../shared/time.ts";
import type { Author } from "./git/objects.ts";

const BEHIND_UTC_HOURS = 6;

/** Seconds since 1970 for a day in November 2015, or another month from 1 to 12. */
export function storySeconds(day: number, minutes: number, month = 11): number {
  return Date.UTC(2015, month - 1, day, BEHIND_UTC_HOURS) / 1000 + Math.floor(minutes * 60);
}

export const secondsNow = ({ clock }: GameState): number => storySeconds(clock.day === "tuesday" ? 17 : 18, clock.minutes);

export function authorOf({ name }: Pick<Named, "name">, timestamp: number): Author {
  const email = `${name.toLowerCase().split(/\s+/).join(".").replace(/[^\p{L}\p{N}.-]/gu, "") || "new.developer"}@thirdprairie.example`;
  return { name: name || "New Developer", email, timestamp, timezoneOffset: BEHIND_UTC_HOURS * 60 };
}

export const coworker = (id: PersonId, timestamp: number): Author => authorOf(PEOPLE[id], timestamp);

/** "Tue 10:42 am" */
export function describeSeconds(seconds: number): string {
  const date = new Date((seconds - BEHIND_UTC_HOURS * 3600) * 1000);
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][date.getUTCDay()]!;
  const thisWeek = date.getTime() >= Date.UTC(2015, 10, 15);
  const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][date.getUTCMonth()]!;
  return `${thisWeek ? day : `${month} ${date.getUTCDate()},`} ${formatTime(date.getUTCHours() * 60 + date.getUTCMinutes())}`;
}
