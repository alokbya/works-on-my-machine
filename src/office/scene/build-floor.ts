// Builds the parts of the floor that never move: walls, windows, cubicles and furniture.

import type { BufferGeometry, Object3D } from "three";
import { BASINS, BLOCKS, BOARD, type Cubicle, CUBICLES, DESK, DOORWAY, ELEVATOR, FLOOR, insideCubicle, KITCHEN, PARTITION, PLANTS, PRINTER, SHELF, SOFA, STALL, TOILETS } from "../layout.ts";
import { NOTES, PAINT } from "./paint.ts";
import { Shapes } from "./shapes.ts";

/** The pieces in models/furniture.glb, by name. */
export type Furniture = Readonly<Record<string, Object3D>>;

const WINDOW = { sill: 0.62, top: 2.55, thickness: 0.22 } as const;
/** Every 2 meters a thin bar, and every 6 meters a pillar. */
const BAR_EVERY = 2;

function windowWalls(shapes: Shapes): void {
  const { width, depth, height } = FLOOR;
  const t = WINDOW.thickness;
  /** One wall with windows, from `from` to `to`. `place` turns a stretch along the wall into a stretch on the floor. */
  const wall = (from: number, to: number, place: (a: number, b: number, inner: number, outer: number) => readonly [number, number, number, number]) => {
    const part = (a: number, b: number, y0: number, y1: number, inner: number, outer: number, paint: string) => {
      const [x0, x1, z0, z1] = place(a, b, inner, outer);
      shapes.block(x0, x1, y0, y1, z0, z1, paint);
    };
    part(from, to, 0, WINDOW.sill, 0, t, PAINT.wall);
    part(from, to, WINDOW.sill, WINDOW.sill + 0.05, -0.08, t, PAINT.sill);
    part(from, to, WINDOW.top, height, 0, t, PAINT.wall);
    part(from, to, 0, 0.09, -0.015, 0, PAINT.trim);
    for (let at = from; at <= to + 0.01; at += BAR_EVERY) {
      const pillar = Math.round((at - from) / BAR_EVERY) % 3 === 0;
      const half = pillar ? 0.2 : 0.035;
      part(Math.max(from, at - half), Math.min(to, at + half), pillar ? 0 : WINDOW.sill, pillar ? height : WINDOW.top, pillar ? -0.06 : 0.06, t, pillar ? PAINT.wall : PAINT.frame);
    }
    part(from, to, 1.95, 1.99, 0.07, 0.15, PAINT.frame);
  };
  wall(0, width, (a, b, inner, outer) => [a, b, -outer, -inner]);
  wall(0, 12, (a, b, inner, outer) => [-outer, -inner, a, b]);
  wall(0, 12, (a, b, inner, outer) => [width + inner, width + outer, a, b]);
  // The back of the floor has no windows. Its outside also keeps the sun out.
  shapes.block(-t, width + t, 0, height, depth, depth + t, PAINT.wall);
  shapes.block(-t, 0, 0, height, 12, depth, PAINT.wall);
  shapes.block(width, width + t, 0, height, 12, depth, PAINT.wall);
}

/** Paper notes on something that stands upright. */
function notes(shapes: Shapes, count: number, x: number, y: number, z: number, side: 1 | -1, seed: number): void {
  for (let index = 0; index < count; index++) {
    const shift = ((index * 37 + seed * 53) % 17) / 17;
    shapes.box({ x: x + (index % 4) * 0.13, y: y - Math.floor(index / 4) * 0.13 + shift * 0.03, z: z + side * 0.006 }, 0.085, 0.085, 0.008, NOTES[(index + seed) % NOTES.length]!);
  }
}

function cubicle(shapes: Shapes, furniture: Furniture, place: Cubicle): void {
  const { faces, owner, back } = place;
  const { desk, seat, drawers } = insideCubicle(place);
  const away = faces === -1 ? 0 : Math.PI; // The front of a desk looks at the person who uses it.
  /** A spot on the desk, seen from the chair: `right` and `far` from its middle. */
  const on = (right: number, far: number, y: number = DESK.height) => ({ x: desk.x - right * faces, z: desk.z + far * faces, y, turn: away });
  shapes.model(furniture["desk"]!, { ...desk, turn: away });
  shapes.model(furniture["drawers"]!, { ...drawers, turn: Math.PI / 2, scale: [1, 0.85, 1] });
  shapes.model(furniture["bin"]!, { x: desk.x + faces * 1.05, z: desk.z, scale: 0.6 });

  const wall = back - faces * (PARTITION.thickness / 2);
  if (owner === "player") {
    // The monitor, the keyboard and everything the player can use is in PlayerDesk.tsx.
    notes(shapes, 3, desk.x + 0.95, 1.05, wall, 1, 2);
    return;
  }

  shapes.model(furniture["screen"]!, { ...on(0, 0.16) });
  shapes.model(furniture["keyboard"]!, { ...on(0, -0.18) });
  shapes.model(furniture["mouse"]!, { ...on(0.32, -0.18) });
  shapes.model(furniture["chair"]!, { x: seat.x, z: seat.z, turn: away });
  const cup = (right: number, far: number, paint: string) => shapes.box({ ...on(right, far) }, 0.08, 0.1, 0.08, paint);
  switch (owner) {
    case "marcus":
      shapes.model(furniture["screen"]!, { ...on(-0.52, 0.1), turn: away - faces * 0.45, scale: 0.9 });
      shapes.model(furniture["books"]!, { ...on(0.55, 0.2) });
      shapes.model(furniture["bookcase"]!, { x: drawers.x - 0.02, z: drawers.z + 0.95 * -faces, turn: Math.PI / 2, scale: [0.9, 0.72, 0.6] });
      cup(0.52, -0.12, PAINT.bank);
      break;
    case "gwen":
      notes(shapes, 14, desk.x - 0.75, 1.13, wall, faces === -1 ? 1 : -1, 1);
      notes(shapes, 7, desk.x + 0.35, 1.1, wall, faces === -1 ? 1 : -1, 5);
      shapes.model(furniture["lamp"]!, { ...on(-0.58, 0.18), scale: 0.95 });
      shapes.model(furniture["smallPlant"]!, { ...on(0.56, 0.2) });
      cup(0.5, -0.15, PAINT.notePink);
      break;
    case "sam":
      shapes.model(furniture["box"]!, { x: drawers.x + 0.05, y: 0.66, z: drawers.z + 0.2, turn: 0.4, scale: 0.8 });
      shapes.model(furniture["box"]!, { x: place.x - 1.55, z: drawers.z + 1.05, turn: -0.2 });
      for (const [right, far, paint] of [[0.5, 0.2, "#4f9d8f"], [0.6, 0.14, "#4f9d8f"], [0.52, 0.06, "#d2603f"]] as const) {
        shapes.box({ ...on(right, far) }, 0.055, 0.13, 0.055, paint);
      }
      shapes.box({ ...on(-0.5, -0.05) }, 0.2, 0.05, 0.17, PAINT.darkMetal);
      break;
    case "diane":
      for (let sheet = 0; sheet < 4; sheet++) {
        shapes.box({ ...on(-0.52, 0.1, DESK.height + sheet * 0.035), turn: sheet * 0.06 }, 0.22, 0.03, 0.3, sheet % 2 ? PAINT.paper : PAINT.wheat);
      }
      shapes.model(furniture["smallPlant"]!, { ...on(0.58, 0.22), scale: 1.2 });
      cup(0.42, -0.1, PAINT.paper);
      shapes.model(furniture["plant"]!, { x: place.x + 1.65, z: seat.z - faces * 0.4, scale: 0.85 });
      break;
  }
}

function kitchen(shapes: Shapes, furniture: Furniture): void {
  const { counter, fridge, machine, table, cooler } = KITCHEN;
  for (let index = 0; index < 4; index++) {
    const at = { x: counter.x0 + 0.45 + index * 0.9, z: 15.44, turn: Math.PI };
    shapes.model(furniture[index === 0 ? "sinkCabinet" : "cabinet"]!, at);
  }
  shapes.block(counter.x0, counter.x1, 1.62, 2.3, 15.62, FLOOR.depth, PAINT.wood);
  for (let door = 1; door < 4; door++) {
    shapes.block(counter.x0 + door * 0.9 - 0.008, counter.x0 + door * 0.9 + 0.008, 1.64, 2.28, 15.61, 15.63, PAINT.woodDark);
  }
  shapes.model(furniture["fridge"]!, { ...fridge, turn: Math.PI });
  shapes.model(furniture["microwave"]!, { x: 6.0, y: 0.94, z: 15.55, turn: Math.PI });
  shapes.model(furniture["roundTable"]!, { ...table, scale: 0.95 });
  shapes.model(furniture["stool"]!, { x: table.x - 0.75, z: table.z + 0.2, turn: 0.5, scale: 0.75 });
  shapes.model(furniture["stool"]!, { x: table.x + 0.6, z: table.z - 0.6, turn: 1.2, scale: 0.75 });
  shapes.model(furniture["bin"]!, { x: 1.95, z: 14.75 });

  // The coffee machine: a big one, because it is the most important machine in the building.
  const { x, z } = machine;
  shapes.block(x - 0.26, x + 0.26, 0.94, 1.0, z - 0.2, z + 0.22, PAINT.darkMetal);
  shapes.block(x - 0.26, x + 0.26, 1.0, 1.5, z + 0.02, z + 0.22, PAINT.bank);
  shapes.block(x - 0.26, x + 0.26, 1.3, 1.52, z - 0.2, z + 0.22, PAINT.bank);
  shapes.block(x - 0.27, x + 0.27, 1.52, 1.55, z - 0.21, z + 0.23, PAINT.darkMetal);
  shapes.block(x - 0.05, x + 0.05, 1.23, 1.3, z - 0.12, z - 0.02, PAINT.metal);
  shapes.block(x + 0.1, x + 0.2, 1.38, 1.44, z - 0.21, z - 0.2, PAINT.wheat);
  for (let row = 0; row < 3; row++) {
    for (let cup = 0; cup < 3; cup++) {
      shapes.box({ x: x + 0.42 + cup * 0.09, y: 0.94 + row * 0.07, z: 15.6 }, 0.075, 0.066, 0.075, PAINT.cup);
    }
  }

  // The water cooler
  shapes.box(cooler, 0.34, 0.95, 0.34, "#d9dcd9");
  shapes.box({ ...cooler, y: 0.95 }, 0.12, 0.06, 0.12, PAINT.metal);
  shapes.box({ ...cooler, y: 1.01 }, 0.27, 0.36, 0.27, "#8fc0da");
  shapes.box({ x: cooler.x, y: 0.72, z: cooler.z - 0.18 }, 0.1, 0.05, 0.04, "#4f86b5");
}

function restroom(shapes: Shapes, furniture: Furniture): void {
  for (const { x, z } of TOILETS) {
    shapes.model(furniture["toilet"]!, { x, z, turn: Math.PI });
  }
  for (const { x, z } of BASINS) {
    shapes.model(furniture["washbasin"]!, { x: x + 0.02, z, turn: Math.PI / 2 });
    shapes.block(8.55, 8.58, 1.2, 1.95, z - 0.36, z + 0.36, PAINT.metal);
    shapes.block(8.58, 8.585, 1.23, 1.92, z - 0.33, z + 0.33, "#c3d6db");
  }
  shapes.block(9.2, 9.5, 1.1, 1.4, 15.78, 15.9, PAINT.metal);
  shapes.model(furniture["bin"]!, { x: 9.4, z: 15.55, scale: 0.8 });
  // The closed doors of the second and the third stall, and someone's shoes under the third.
  for (const stall of [1, 2]) {
    const x0 = STALL.x0 + STALL.width * stall;
    shapes.block(x0 + 0.03, x0 + STALL.width - 0.03, 0.22, STALL.height, STALL.front - 0.025, STALL.front + 0.025, PAINT.stallDoor);
    shapes.block(x0 + 0.12, x0 + 0.2, 1.02, 1.06, STALL.front - 0.06, STALL.front - 0.025, PAINT.metal);
  }
  const occupied = TOILETS[2]!;
  for (const foot of [-0.14, 0.12]) {
    shapes.box({ x: occupied.x + foot, z: 14.75, turn: foot * 0.8 }, 0.1, 0.09, 0.28, "#3a2b24");
  }
  shapes.block(STALL.x0 + 3 * STALL.width + 0.03, 15.2, 0, FLOOR.height, STALL.front, FLOOR.depth, PAINT.wall);
  // Paper in the first stall
  const own = TOILETS[0]!;
  shapes.box({ x: own.x - STALL.width / 2 + 0.09, y: 0.72, z: 15.05 }, 0.1, 0.11, 0.13, PAINT.paper);
}

/** How far a baseboard sticks out. Two surfaces in the same place would flicker. */
const BASEBOARD = 0.015;

function walls(shapes: Shapes): void {
  for (const { look, x0, x1, z0, z1, height } of BLOCKS) {
    switch (look) {
      case "wall":
        shapes.block(x0, x1, 0, height, z0, z1, PAINT.wall);
        shapes.block(x0 - BASEBOARD, x1 + BASEBOARD, 0, 0.09, z0 - BASEBOARD, z1 + BASEBOARD, PAINT.trim);
        break;
      case "partition":
        shapes.block(x0, x1, 0.06, height - 0.04, z0, z1, PAINT.partition);
        shapes.block(x0 - 0.008, x1 + 0.008, height - 0.04, height, z0 - 0.008, z1 + 0.008, PAINT.partitionTop);
        shapes.block(x0, x1, 0, 0.06, z0 + 0.02, z1 - 0.02, PAINT.partitionTop);
        break;
      case "stall":
        shapes.block(x0, x1, 0.18, height, z0, z1, PAINT.stall);
        break;
      case "hidden":
        break;
    }
  }
  // Above the openings to the kitchen and the restroom
  shapes.block(KITCHEN.x0, KITCHEN.x1, 2.4, FLOOR.height, 12, 12.15, PAINT.bank);
  shapes.block(DOORWAY.x0, DOORWAY.x1, 2.15, FLOOR.height, 12, 12.15, PAINT.wall);
  // The door frame stands a little inside the opening, so that it covers the ends of the walls.
  for (const side of [DOORWAY.x0 - 0.015, DOORWAY.x1 + 0.015]) {
    shapes.block(side - 0.045, side + 0.045, 0, 2.13, 11.97, 12.18, PAINT.bank);
  }
  shapes.block(DOORWAY.x0 - 0.06, DOORWAY.x1 + 0.06, 2.13, 2.21, 11.97, 12.18, PAINT.bank);
}

function standupArea(shapes: Shapes, furniture: Furniture): void {
  const { x, z, width } = BOARD;
  shapes.block(x - width / 2, x + width / 2, 0.78, 1.98, z - 0.03, z + 0.03, PAINT.darkMetal);
  for (const side of [-1, 1]) {
    shapes.block(x + side * (width / 2 - 0.1) - 0.03, x + side * (width / 2 - 0.1) + 0.03, 0, 0.8, z - 0.03, z + 0.03, PAINT.darkMetal);
    shapes.block(x + side * (width / 2 - 0.1) - 0.04, x + side * (width / 2 - 0.1) + 0.04, 0, 0.05, z - 0.28, z + 0.28, PAINT.darkMetal);
  }
  shapes.model(furniture["sofa"]!, { ...SOFA, turn: Math.PI });
}

function elevator(shapes: Shapes): void {
  const { x, z, width, height } = ELEVATOR;
  shapes.block(15.2, FLOOR.width, 0, FLOOR.height, z - 0.03, z, PAINT.bank);
  shapes.block(15.2 - BASEBOARD, FLOOR.width, 0, 0.1, z - 0.03 - BASEBOARD, z, PAINT.trim);
  shapes.block(x - width / 2 - 0.12, x + width / 2 + 0.12, 0, height + 0.12, z - 0.07, z, PAINT.trim);
  for (const side of [-1, 1]) {
    const middle = x + (side * width) / 4;
    shapes.block(middle - width / 4 + 0.006, middle + width / 4 - 0.006, 0.02, height, z - 0.085, z, PAINT.metal);
  }
  shapes.block(x + width / 2 + 0.28, x + width / 2 + 0.4, 1.0, 1.2, z - 0.05, z, PAINT.metal);
  shapes.block(x + width / 2 + 0.32, x + width / 2 + 0.36, 1.1, 1.14, z - 0.06, z, PAINT.wheat);
}

export function buildFloor(furniture: Furniture): BufferGeometry {
  const shapes = new Shapes();
  windowWalls(shapes);
  walls(shapes);
  CUBICLES.forEach((place) => cubicle(shapes, furniture, place));
  kitchen(shapes, furniture);
  restroom(shapes, furniture);
  standupArea(shapes, furniture);
  elevator(shapes);
  for (const plant of PLANTS) {
    shapes.model(furniture["plant"]!, { ...plant, turn: plant.x });
  }

  // The printer, and a shelf with paper
  shapes.box({ x: PRINTER.x, z: PRINTER.z }, 0.72, 0.72, 0.9, "#c9c7bd");
  shapes.box({ x: PRINTER.x, y: 0.72, z: PRINTER.z }, 0.68, 0.28, 0.82, "#dedcd2");
  shapes.box({ x: PRINTER.x + 0.02, y: 1.0, z: PRINTER.z }, 0.6, 0.05, 0.74, PAINT.darkMetal);
  shapes.box({ x: PRINTER.x + 0.42, y: 0.74, z: PRINTER.z }, 0.24, 0.02, 0.4, PAINT.darkMetal);
  shapes.box({ x: PRINTER.x + 0.42, y: 0.76, z: PRINTER.z + 0.02, turn: 0.1 }, 0.2, 0.015, 0.29, PAINT.paper);
  shapes.model(furniture["bookcase"]!, { ...SHELF, turn: -Math.PI / 2, scale: [1, 0.8, 0.85] });
  for (const [z, y] of [[8.3, 0.18], [8.7, 0.18], [8.45, 0.56], [8.75, 0.94]] as const) {
    shapes.box({ x: SHELF.x, y, z }, 0.24, 0.14, 0.3, z > 8.6 ? PAINT.paper : PAINT.wheat);
  }
  shapes.model(furniture["coatRack"]!, { x: 16.1, z: 11.75, turn: 0.3 });
  return shapes.toGeometry();
}
