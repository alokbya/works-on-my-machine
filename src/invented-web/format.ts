// Small helpers that several designs use.

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

interface DateParts {
  readonly year: string;
  readonly month: string;
  readonly day: number;
}

export function readDate(date: string): DateParts {
  const [year = "", month = "", day = ""] = date.split("-");
  return { year, month: MONTHS[Number(month) - 1]!, day: Number(day) };
}

/** "September 14, 2011" */
export function longDate(date: string): string {
  const { year, month, day } = readDate(date);
  return `${month} ${day}, ${year}`;
}

/** "Sep 14, 2011" */
export function shortDate(date: string): string {
  const { year, month, day } = readDate(date);
  return `${month.slice(0, 3)} ${day}, ${year}`;
}

/** A number that is always the same for the same text, for details that nobody has to write, such as a member's picture. */
export function numberFrom(text: string): number {
  let number = 7;
  for (const character of text) {
    number = (number * 31 + character.codePointAt(0)!) % 1_000_003;
  }
  return number;
}

export const count = (number: number, one: string, many = `${one}s`): string => `${number.toLocaleString("en-US")} ${number === 1 ? one : many}`;
