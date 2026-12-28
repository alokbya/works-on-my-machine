// What the start menu knows about the day: a news story, a horoscope and stock prices (PC-7). All of it is invented, and
// all of it leads to websites that the bank blocks.

import type { BlockedHost } from "../../shared/blocked-sites.ts";
import type { StoryMinutes } from "../../shared/time.ts";

type Address = `${BlockedHost}/${string}`;

export const NEWS: { readonly address: Address; readonly headline: string; readonly text: string } = {
  address: "plainsdispatch.example/2015/11/17/water-tower",
  headline: "County votes to paint water tower the same beige again",
  text: "The vote was close. Two members had asked for a different beige.",
};

export const HOROSCOPE: { readonly address: Address; readonly sign: string; readonly text: string } = {
  address: "starsandsuch.example/today/scorpio",
  sign: "Scorpio",
  text: "Someone will ask you how long it will take. Do not answer with a number.",
};

export interface Stock {
  /** Six letters, because real ones have five at most. */
  readonly symbol: string;
  readonly company: string;
  readonly yesterday: number;
  /** Per hour. */
  readonly trend: number;
  /** How far the price wanders around the trend. */
  readonly swing: number;
}

export const STOCKS: readonly Stock[] = [
  { symbol: "LANTRN", company: "Lanternworks", yesterday: 61.2, trend: 0.18, swing: 0.7 },
  { symbol: "LOOKAB", company: "Lookabout", yesterday: 480.1, trend: -0.4, swing: 5.2 },
  { symbol: "BLDMUL", company: "Build Mule", yesterday: 12.04, trend: 0.02, swing: 0.31 },
  { symbol: "CYNTNR", company: "Cyan Toner Holdings", yesterday: 3.02, trend: -0.09, swing: 0 },
];

export const stockAddress = ({ symbol }: Stock): Address => `closingbell.example/stocks/${symbol.toLowerCase() as "symbol"}`;

const OPENS: StoryMinutes = 9 * 60 + 30;
const CLOSES: StoryMinutes = 16 * 60;

/** The price at this time of the day, and how far it is from yesterday's. The same moment always has the same price. */
export function quote({ yesterday, trend, swing }: Stock, minutes: StoryMinutes): { readonly price: number; readonly change: number } {
  const hours = (Math.min(CLOSES, Math.max(OPENS, Math.floor(minutes))) - OPENS) / 60;
  const change = Math.round((trend * hours + swing * Math.sin(hours * 2.3 + yesterday)) * 100) / 100;
  return { price: yesterday + change, change };
}
