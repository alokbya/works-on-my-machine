// Where the 3D monitor stands, and where the camera has to be so that its screen covers exactly the monitor's page.

import { cubicleOf, DESK, insideCubicle } from "./layout.ts";
import { type Box, monitorBox } from "./monitor-box.ts";

const { desk } = insideCubicle(cubicleOf("player"));

/** The screen leans back a little, as most monitors do. The camera looks down by the same angle, so it sees a rectangle. */
const LEAN = 0.17;
const SCREEN_HEIGHT = 0.33;
const DISTANCE = 1.15;

export const MONITOR = {
  lean: LEAN,
  height: SCREEN_HEIGHT,
  frame: 0.0095,
  x: desk.x,
  /** The middle of the screen. */
  y: DESK.height + 0.026 + (SCREEN_HEIGHT / 2) * Math.cos(LEAN),
  z: desk.z - 0.12,
} as const;

export interface View {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
  /** The height of the picture in degrees. */
  readonly fov: number;
}

export const screenShape = ({ width, height }: Box): number => width / height;

export function monitorView(viewWidth: number, viewHeight: number): View {
  const box = monitorBox(viewWidth, viewHeight);
  const metersPerPixel = MONITOR.height / box.height;
  // The box is not in the middle of the view, so the camera moves sideways and up, parallel to the screen.
  const right = (viewWidth / 2 - (box.left + box.width / 2)) * metersPerPixel;
  const up = (box.top + box.height / 2 - viewHeight / 2) * metersPerPixel;
  return {
    x: MONITOR.x + right,
    y: MONITOR.y + Math.sin(LEAN) * DISTANCE + Math.cos(LEAN) * up,
    z: MONITOR.z + Math.cos(LEAN) * DISTANCE - Math.sin(LEAN) * up,
    yaw: 0,
    pitch: -LEAN,
    fov: (2 * Math.atan((viewHeight * metersPerPixel) / 2 / DISTANCE) * 180) / Math.PI,
  };
}
