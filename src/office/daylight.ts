// The light on 17 November (DAY-9): the sun comes up on the left, stays low, and is gone before 5 pm.

import type { StoryMinutes } from "../shared/time.ts";

type Color = readonly [number, number, number];

const SUNRISE: StoryMinutes = 7 * 60 + 5;
const SUNSET: StoryMinutes = 16 * 60 + 40;
/** The sun at noon in November, in degrees above the horizon. */
const HIGHEST = 30;

export interface Light {
  /** Points to the sun. x: right, y: up, z: away from the front windows. */
  readonly sun: readonly [number, number, number];
  readonly sunColor: Color;
  readonly sunStrength: number;
  readonly skyTop: Color;
  readonly skyLow: Color;
  /** How much of the sky's light comes in, from 0 to 1. */
  readonly day: number;
  /** The lamps in the ceiling, from 0 to 1. They are dimmed when the player stays late. */
  readonly lamps: number;
  /** The lights in the town, from 0 to 1. */
  readonly town: number;
}

const mix = (a: number, b: number, part: number): number => a + (b - a) * part;
const mixColor = (a: Color, b: Color, part: number): Color => [mix(a[0], b[0], part), mix(a[1], b[1], part), mix(a[2], b[2], part)];
export const smooth = (from: number, to: number, value: number): number => {
  const part = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return part * part * (3 - 2 * part);
};

const hex = (color: string): Color => [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16) / 255) as unknown as Color;

/** The colors of the sky, from high to low sun. They are ordinary sRGB colors. */
const SKY: readonly { readonly height: number; readonly top: Color; readonly low: Color; readonly sun: Color }[] = [
  { height: -9, top: hex("#070b18"), low: hex("#131a2c"), sun: hex("#ff9a55") },
  { height: -4, top: hex("#101a38"), low: hex("#4a4460"), sun: hex("#ff8a4a") },
  { height: 0, top: hex("#34507f"), low: hex("#f0a06a"), sun: hex("#ff9148") },
  { height: 7, top: hex("#5f8fc4"), low: hex("#f6cf9c"), sun: hex("#ffc07a") },
  { height: 18, top: hex("#6fa3d6"), low: hex("#d8e4ea"), sun: hex("#ffe2b8") },
  { height: 31, top: hex("#6aa2da"), low: hex("#cfe2ef"), sun: hex("#fff1da") },
];

/** Degrees above the horizon. Below 0 it is evening. */
export function sunHeight(minutes: StoryMinutes): number {
  const part = (minutes - SUNRISE) / (SUNSET - SUNRISE);
  return part < 1 ? HIGHEST * Math.sin(Math.PI * part) : Math.max(-30, (SUNSET - minutes) * 0.5);
}

export function lightAt(minutes: StoryMinutes, late: boolean): Light {
  const height = sunHeight(minutes);
  const upper = SKY.findIndex((step) => step.height >= height);
  const to = SKY[upper === -1 ? SKY.length - 1 : upper]!;
  const from = SKY[Math.max(0, (upper === -1 ? SKY.length : upper) - 1)]!;
  const part = to === from ? 0 : Math.min(1, Math.max(0, (height - from.height) / (to.height - from.height)));

  const up = (height * Math.PI) / 180;
  const side = (((minutes - SUNRISE) / (SUNSET - SUNRISE)) * 124 - 62) * (Math.PI / 180);
  return {
    sun: [Math.sin(side) * Math.cos(up), Math.sin(up), -Math.cos(side) * Math.cos(up)],
    sunColor: mixColor(from.sun, to.sun, part),
    sunStrength: smooth(-1, 9, height),
    skyTop: mixColor(from.top, to.top, part),
    skyLow: mixColor(from.low, to.low, part),
    day: smooth(-7, 12, height),
    lamps: late ? 0.3 : 1,
    town: 1 - smooth(-5, 3, height),
  };
}
