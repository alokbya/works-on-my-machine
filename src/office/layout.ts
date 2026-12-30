// The floor plan: where everything stands, in meters. The walls that stop the player, the 3D scene, the paths of the
// coworkers and the tests all read it from here.
//
//        x = 0                                                      x = 24
//   z = 0  ┌──────────────── windows, looking south ────────────────┐
//          │  the window loop runs along the edge                   │
//          │   ┌ Marcus ┬  YOU   ┬ Sam ─┐      ┌ board ┐            │
//          w   └──   ───┴──   ───┴── ───┘       standup             w
//          i    aisle                             area              i
//          n   ┌──   ───┐ printer ┌── ──┐                           n
//          │   └ Gwen ──┘         └Diane┘        sofa               │
//          │  back corridor                                         │
//          ├── kitchen ──────┬─ restroom ─────┬──── elevator ───────┤
//   z = 16 └─────────────────┴────────────────┴─────────────────────┘
//
// Directions are in radians. 0 looks to z = 0, the front windows, and a positive number turns left.

import type { Place } from "../shared/office.ts";
import type { PersonId } from "../shared/people.ts";

export interface Point {
  readonly x: number;
  readonly z: number;
}

/** Where the player is and where they look. `seat` is set while the player sits. */
export interface Pose extends Point {
  readonly yaw: number;
  readonly pitch: number;
  readonly seat: "desk" | "bathroom-stall" | null;
}

export interface Spot extends Point {
  readonly yaw: number;
}

export interface Area {
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
}

export const FLOOR = { width: 24, depth: 16, height: 2.9 } as const;

/**
 * Nothing nearer to the eyes than this is drawn. A smaller number would let distant surfaces flicker. A larger one would
 * open holes in walls: on a very wide screen, the corners of the picture reach 2.4 times as far.
 */
export const NEAREST = 0.07;

/** The player's eyes above the floor. */
export const EYES = { standing: 1.66, sitting: 1.2 } as const;

/** Half the width of the player, for walls and gaps. */
export const PLAYER_RADIUS = 0.25;

export const inside = (area: Area, { x, z }: Point): boolean => x >= area.x0 && x <= area.x1 && z >= area.z0 && z <= area.z1;
export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);
/** The direction in which someone at `from` sees `to`. */
export const direction = (from: Point, to: Point): number => Math.atan2(from.x - to.x, from.z - to.z);
/** The shortest way from one direction to another, between -π and π. */
export const turnBetween = (from: number, to: number): number => {
  const turn = (to - from) % (2 * Math.PI);
  return turn > Math.PI ? turn - 2 * Math.PI : turn < -Math.PI ? turn + 2 * Math.PI : turn;
};

// ---------------------------------------------------------------------------------------------------------------------
// Cubicles

export const PARTITION = { height: 1.28, thickness: 0.08 } as const;
export const CUBICLE = { width: 4, depth: 2.8 } as const;
export const DESK = { width: 1.5, depth: 0.8, height: 0.785 } as const;

export interface Cubicle {
  readonly owner: PersonId | "player";
  /** The middle, from left to right. */
  readonly x: number;
  /** The partition behind the desk, and the opening to the aisle. */
  readonly back: number;
  readonly front: number;
  /** -1: the desk faces the front windows. 1: it faces the back corridor. */
  readonly faces: -1 | 1;
}

const FRONT_ROW = { back: 2.4, front: 5.2, faces: -1 } as const;
const BACK_ROW = { back: 9.9, front: 7.1, faces: 1 } as const;

export const CUBICLES: readonly Cubicle[] = [
  { owner: "marcus", x: 4.6, ...FRONT_ROW },
  { owner: "player", x: 8.6, ...FRONT_ROW },
  { owner: "sam", x: 12.6, ...FRONT_ROW },
  { owner: "gwen", x: 4.6, ...BACK_ROW },
  { owner: "diane", x: 12.6, ...BACK_ROW },
];

export const cubicleOf = (owner: Cubicle["owner"]): Cubicle => CUBICLES.find((cubicle) => cubicle.owner === owner)!;

/** The middle of the desk, the seat, and the opening, for one cubicle. */
export function insideCubicle({ x, back, faces }: Cubicle) {
  const desk = back - faces * (PARTITION.thickness / 2 + 0.02 + DESK.depth / 2);
  return {
    desk: { x, z: desk },
    seat: { x, z: desk - faces * 0.82, yaw: faces === -1 ? 0 : Math.PI },
    opening: { x0: x + 0.3, x1: x + 1.7 },
    drawers: { x: x - 1.68, z: back - faces * 2.0 },
  };
}

const player = insideCubicle(cubicleOf("player"));

/**
 * Two spots on the player's desk stay empty for later decorations (OFF-3). Nothing else may stand there.
 * Measured from the middle of the desk's surface.
 */
export const RESERVED_ON_DESK = {
  plant: { x: 0.64, z: -0.27 },
  photo: { x: -0.38, z: -0.24 },
} as const;

/**
 * The rubber duck (OFF-8) stands right beside the monitor, so that the player sees it all day and can click on it.
 * It looks at the player's chair.
 */
const duck: Point = { x: player.desk.x + 0.352, z: player.desk.z - 0.09 };
export const DUCK: Spot = { ...duck, yaw: direction(duck, player.seat) };

/** OFF-9: the headphones hang on a small stand on the left, where neither the photo nor the notebook needs the space. */
export const HEADPHONES: Spot = { x: player.desk.x - 0.61, z: player.desk.z - 0.1, yaw: 0.95 };

// ---------------------------------------------------------------------------------------------------------------------
// Everything that stops the player

export interface Block extends Area {
  readonly height: number;
  /** What it is, for the 3D scene. "hidden": the scene draws something else there. */
  readonly look: "wall" | "partition" | "stall" | "hidden";
}

const block = (look: Block["look"], x0: number, x1: number, z0: number, z1: number, height: number = FLOOR.height): Block => ({ look, x0, x1, z0, z1, height });
const hidden = (x0: number, x1: number, z0: number, z1: number, height = 1): Block => block("hidden", x0, x1, z0, z1, height);

function cubicleBlocks(cubicle: Cubicle): Block[] {
  const { x, back, front, faces } = cubicle;
  const { desk, seat, opening, drawers } = insideCubicle(cubicle);
  const half = CUBICLE.width / 2;
  const t = PARTITION.thickness / 2;
  const partition = (x0: number, x1: number, z0: number, z1: number) => block("partition", x0, x1, z0, z1, PARTITION.height);
  const [near, far] = faces === -1 ? [back, front] : [front, back];
  return [
    partition(x - half - t, x + half + t, back - t, back + t),
    partition(x - half - t, x - half + t, near, far),
    partition(x + half - t, x + half + t, near, far),
    partition(x - half, opening.x0, front - t, front + t),
    partition(opening.x1, x + half, front - t, front + t),
    hidden(x - DESK.width / 2, x + DESK.width / 2, desk.z - DESK.depth / 2, desk.z + DESK.depth / 2),
    hidden(x - 0.3, x + 0.3, seat.z - 0.28, seat.z + 0.32),
    hidden(drawers.x - 0.24, drawers.x + 0.24, drawers.z - 0.48, drawers.z + 0.48),
  ];
}

export const DOORWAY = { x0: 10, x1: 11.2 } as const;
export const STALL = { x0: 11.2, width: 1.15, front: 14.1, back: 15.9, height: 2.05, doorWidth: 0.8 } as const;
export const ELEVATOR = { x: 18.4, z: 12, width: 1.9, height: 2.2 } as const;
export const KITCHEN = { x0: 1.6, x1: 8.4, counter: { x0: 2.7, x1: 6.3, z0: 14.95 }, fridge: { x: 2.2, z: 15.55 }, machine: { x: 4.95, z: 15.4 }, table: { x: 7.0, z: 13.35 }, cooler: { x: 7.7, z: 15.55 } } as const;
export const BOARD = { x: 18.4, z: 2.8, width: 3.4 } as const;
export const SOFA = { x: 18.4, z: 9.35 } as const;
export const PRINTER = { x: 7.15, z: 8.5 } as const;
export const SHELF = { x: 10.32, z: 8.5 } as const;
export const PLANTS: readonly Point[] = [{ x: 15.1, z: 2.75 }, { x: 21.15, z: 2.75 }, { x: 15.1, z: 9.6 }, { x: 0.45, z: 11.55 }, { x: 23.55, z: 11.55 }];
export const TOILETS = [0, 1, 2].map((stall) => ({ x: STALL.x0 + STALL.width * (stall + 0.5), z: 15.48 }));
export const BASINS: readonly Point[] = [{ x: 8.83, z: 13.7 }, { x: 8.83, z: 14.9 }];

const WALL = 0.15;
const stallEnd = STALL.x0 + 3 * STALL.width;
const stallDoor = { x0: STALL.x0 + (STALL.width - STALL.doorWidth) / 2, x1: STALL.x0 + (STALL.width + STALL.doorWidth) / 2 };

export const BLOCKS: readonly Block[] = [
  // Outside walls. They are thick, so that nobody can slip through at high speed.
  hidden(-2, 0, -2, 18, 3),
  hidden(FLOOR.width, FLOOR.width + 2, -2, 18, 3),
  hidden(-2, FLOOR.width + 2, -2, 0, 3),
  hidden(-2, FLOOR.width + 2, FLOOR.depth, 18, 3),

  ...CUBICLES.flatMap(cubicleBlocks),

  // Between the cubicles of the back row: the printer and a shelf, with a way through.
  hidden(PRINTER.x - 0.4, PRINTER.x + 0.4, PRINTER.z - 0.5, PRINTER.z + 0.5),
  hidden(SHELF.x - 0.25, SHELF.x + 0.22, SHELF.z - 0.45, SHELF.z + 0.45),

  // Standup area
  hidden(BOARD.x - BOARD.width / 2, BOARD.x + BOARD.width / 2, BOARD.z - 0.15, BOARD.z + 0.15),
  hidden(SOFA.x - 0.95, SOFA.x + 0.95, SOFA.z - 0.4, SOFA.z + 0.4),

  // Kitchen
  block("wall", 0, KITCHEN.x0, 12, FLOOR.depth),
  hidden(1.65, 2.7, 15.1, FLOOR.depth),
  hidden(KITCHEN.counter.x0, KITCHEN.counter.x1, KITCHEN.counter.z0, FLOOR.depth),
  hidden(KITCHEN.table.x - 0.5, KITCHEN.table.x + 0.5, KITCHEN.table.z - 0.5, KITCHEN.table.z + 0.5),
  hidden(KITCHEN.cooler.x - 0.2, KITCHEN.cooler.x + 0.2, KITCHEN.cooler.z - 0.2, FLOOR.depth),

  // Restroom
  block("wall", KITCHEN.x1, KITCHEN.x1 + WALL, 12, FLOOR.depth),
  block("wall", KITCHEN.x1 + WALL, DOORWAY.x0, 12, 12 + WALL),
  block("wall", DOORWAY.x1, 15.2, 12, 12 + WALL),
  hidden(KITCHEN.x1 + WALL, 9.15, 13.35, 15.25),
  block("stall", STALL.x0 - 0.03, STALL.x0 + 0.03, STALL.front, STALL.back, STALL.height),
  block("stall", STALL.x0 + STALL.width - 0.03, STALL.x0 + STALL.width + 0.03, STALL.front, STALL.back, STALL.height),
  block("stall", STALL.x0 + 2 * STALL.width - 0.03, STALL.x0 + 2 * STALL.width + 0.03, STALL.front, STALL.back, STALL.height),
  block("stall", stallEnd - 0.03, stallEnd + 0.03, STALL.front, STALL.back, STALL.height),
  // The first stall has an open door. The other two are closed.
  block("stall", STALL.x0, stallDoor.x0, STALL.front - 0.025, STALL.front + 0.025, STALL.height),
  block("stall", stallDoor.x1, STALL.x0 + STALL.width, STALL.front - 0.025, STALL.front + 0.025, STALL.height),
  hidden(STALL.x0 + STALL.width, 15.2, STALL.front - 0.03, FLOOR.depth, STALL.height),
  ...TOILETS.slice(0, 1).map(({ x, z }) => hidden(x - 0.27, x + 0.27, z - 0.42, FLOOR.depth)),

  // The elevator's wall. There is nothing to walk on behind it.
  block("wall", 15.2, FLOOR.width, 12, FLOOR.depth),

  ...PLANTS.map(({ x, z }) => hidden(x - 0.2, x + 0.2, z - 0.2, z + 0.2)),
];

// ---------------------------------------------------------------------------------------------------------------------
// Places

const COFFEE_AREA: Area = { x0: KITCHEN.machine.x - 1.05, x1: KITCHEN.machine.x + 1.05, z0: 13.2, z1: 15 };
const STANDUP_AREA: Area = { x0: 15.6, x1: 21.3, z0: 3, z1: 8.9 };
/** The strips along the three rows of windows. */
const WINDOW_AREAS: readonly Area[] = [
  { x0: 0, x1: FLOOR.width, z0: 0, z1: 2.4 },
  { x0: 0, x1: 2.5, z0: 0, z1: 9.9 },
  { x0: 21.6, x1: FLOOR.width, z0: 0, z1: 9.9 },
];

/** The place for a spot on the floor where the player stands or walks. */
export function placeAt(point: Point): Place {
  if (inside(COFFEE_AREA, point)) {
    return "coffee-machine";
  }
  if (inside(STANDUP_AREA, point)) {
    return "standup-area";
  }
  return WINDOW_AREAS.some((area) => inside(area, point)) ? "window-loop" : "walking";
}

export const placeOf = (pose: Pose): Place => pose.seat ?? placeAt(pose);

const standing = (x: number, z: number, yaw: number, pitch = 0): Pose => ({ x, z, yaw, pitch, seat: null });

/** Where the player is when an event from elsewhere, or a new stage of the day, brings them to a place. */
export const START: Readonly<Record<Exclude<Place, "outside">, Pose>> = {
  "desk": { x: player.seat.x, z: player.seat.z, yaw: 0, pitch: -0.28, seat: "desk" },
  "walking": standing(9.6, 6.15, 0),
  "standup-area": standing(BOARD.x, 7.5, 0, -0.05),
  "coffee-machine": standing(KITCHEN.machine.x, 13.95, Math.PI, -0.2),
  "window-loop": standing(8.6, 1.3, 0),
  "bathroom-stall": { x: TOILETS[0]!.x, z: 15.2, yaw: 0, pitch: -0.05, seat: "bathroom-stall" },
};

/** Where the player's feet land after getting up from a seat. */
export const STAND_UP: Readonly<Record<NonNullable<Pose["seat"]>, Point>> = {
  "desk": { x: player.seat.x + 0.75, z: player.seat.z + 0.5 },
  "bathroom-stall": { x: TOILETS[0]!.x, z: 13.6 },
};

/**
 * The window loop: around the block of cubicles and the standup area. The player has finished the loop after passing
 * all of these, in any order and in either direction.
 */
export const LOOP: readonly Point[] = [
  { x: 1.2, z: 1.2 },
  { x: 6.6, z: 1.2 },
  { x: 12, z: 1.2 },
  { x: 17.4, z: 1.2 },
  { x: 22.8, z: 1.2 },
  { x: 22.8, z: 6 },
  { x: 22.8, z: 10.9 },
  { x: 15.6, z: 10.9 },
  { x: 8.4, z: 10.9 },
  { x: 1.2, z: 10.9 },
  { x: 1.2, z: 6 },
];
export const LOOP_REACH = 1.75;

// ---------------------------------------------------------------------------------------------------------------------
// Coworkers

const standupSpot = (angle: number): Spot => {
  const { x, z } = START["standup-area"];
  const spot = { x: x + Math.sin(angle) * 2.75, z: z - Math.cos(angle) * 2.75 };
  return { ...spot, yaw: direction(spot, { x, z: z - 0.6 }) };
};

const facing = (x: number, z: number, target: Point): Spot => ({ x, z, yaw: direction({ x, z }, target) });

export const COWORKER_SPOTS: Readonly<Record<PersonId, Readonly<Record<"own-desk" | "standup-area" | "coffee-machine", Spot>>>> = {
  diane: {
    "own-desk": insideCubicle(cubicleOf("diane")).seat,
    "standup-area": standupSpot(-0.22),
    "coffee-machine": facing(3.3, 14.45, { x: 4.9, z: 13.6 }),
  },
  marcus: {
    "own-desk": insideCubicle(cubicleOf("marcus")).seat,
    "standup-area": standupSpot(-0.62),
    "coffee-machine": facing(6.45, 14.45, { x: 5, z: 13.6 }),
  },
  gwen: {
    "own-desk": insideCubicle(cubicleOf("gwen")).seat,
    "standup-area": standupSpot(0.22),
    "coffee-machine": facing(3.5, 13.1, { x: 5, z: 14 }),
  },
  sam: {
    "own-desk": insideCubicle(cubicleOf("sam")).seat,
    "standup-area": standupSpot(0.62),
    "coffee-machine": facing(5.6, 12.9, { x: 4.6, z: 14 }),
  },
};

/** Where a visitor stands: inside the cubicle, to the right of the player's chair. */
export const VISITOR: Spot = facing(player.seat.x + 1.45, player.seat.z + 0.2, player.seat);
/** In front of the elevator. Someone who goes home disappears here. */
export const WAY_OUT: Spot = { x: ELEVATOR.x, z: 11.5, yaw: Math.PI };
