// The story's clock. DAY-6: the day runs from 9 am to 5 pm, and one game hour lasts about 10 real minutes.

export type Day = "tuesday" | "wednesday";

/** Minutes since midnight in the story. 9:00 am is 540. The value can hold a fraction of a minute. */
export type StoryMinutes = number;

export const WORKDAY_START: StoryMinutes = 9 * 60;
export const WORKDAY_END: StoryMinutes = 17 * 60;

/** The clock stops here if the player stays late, so that the story never passes midnight. */
export const LATEST: StoryMinutes = 23 * 60 + 59;

/** Tune this after playtesting (DAY-6). */
export const REAL_MS_PER_STORY_MINUTE = 10_000;

/** BRK-4: while a coffee helps, the clock runs at this share of its normal speed. */
export const COFFEE_PACE = 0.75;

/** BRK-4: for how many story minutes the first cup of the day helps, and the second. Later cups do not help at all. */
export const COFFEE_HELPS: readonly StoryMinutes[] = [30, 15];

/** Writes 545 as "9:05 am". */
export function formatTime(minutes: StoryMinutes): string {
  const whole = Math.floor(minutes);
  const hour = Math.floor(whole / 60);
  const minute = String(whole % 60).padStart(2, "0");
  return `${hour % 12 === 0 ? 12 : hour % 12}:${minute} ${hour < 12 ? "am" : "pm"}`;
}
