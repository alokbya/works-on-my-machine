// Two surfaces in the same place flicker while the player walks, because the graphics card picks another winner for
// every pixel. The same happens far away, where it cannot tell small steps apart. This looks for such pairs.

import { readFileSync } from "node:fs";
import { type BufferGeometry, Ray, Triangle, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { describe, expect, it } from "vitest";
import { BLOCKS, cubicleOf, EYES, FLOOR, insideCubicle, NEAREST, PLAYER_RADIUS, TOILETS } from "../layout.ts";
import { buildFloor, type Furniture } from "./build-floor.ts";
import { OutsideView } from "./Outside.tsx";
import { Shapes } from "./shapes.ts";

/** The smallest step that the graphics card sees at a distance. It keeps 24 bits for each pixel. */
const stepAt = (meters: number) => meters ** 2 / (NEAREST * 2 ** 24);
/** Colors that differ less than this look the same, so nobody sees them flicker. */
const SAME_COLOR = 0.03;
/** Behind this distance everything has the color of the fog. */
const FOG = 420;
/** So far apart, in meters, that surfaces are never mixed up. */
const APART = 1.5 * stepAt(FOG);

interface Side {
  readonly shape: Triangle;
  readonly colors: readonly [Vector3, Vector3, Vector3];
  readonly normal: Vector3;
  /** Where its plane is, along the normal. */
  readonly level: number;
}

type Three<T> = [T, T, T];

function sidesOf(geometry: BufferGeometry): Side[] {
  const positions = geometry.getAttribute("position");
  const colors = geometry.getAttribute("color");
  const sides: Side[] = [];
  for (let at = 0; at < positions.count; at += 3) {
    const read = (from: typeof positions) => [0, 1, 2].map((corner) => new Vector3().fromBufferAttribute(from, at + corner)) as Three<Vector3>;
    const shape = new Triangle(...read(positions));
    if (shape.getArea() > 1e-9) {
      const normal = shape.getNormal(new Vector3());
      sides.push({ shape, colors: read(colors), normal, level: normal.dot(shape.a) });
    }
  }
  return sides;
}

/** A point in the middle of what two triangles share, seen along the normal of the second. Null if they share nothing. */
function sharedPoint(one: Side, other: Side): Vector3 | null {
  const { a, b, c } = one.shape;
  let corners = [a, b, c];
  for (const [from, to] of [[other.shape.a, other.shape.b], [other.shape.b, other.shape.c], [other.shape.c, other.shape.a]] as const) {
    const inwards = to.clone().sub(from).cross(other.normal).normalize().negate();
    const depths = corners.map((corner) => corner.clone().sub(from).dot(inwards));
    corners = corners.flatMap((corner, index) => {
      const next = (index + 1) % corners.length;
      const [here, there] = [depths[index]!, depths[next]!];
      const crossing = here * there < 0 ? [corner.clone().lerp(corners[next]!, here / (here - there))] : [];
      return here >= 0 ? [corner, ...crossing] : crossing;
    });
  }
  const area = corners.slice(2).reduce((sum, corner, index) => sum + new Triangle(corners[0], corners[index + 1], corner).getArea(), 0);
  return area > 1e-5 ? corners.reduce((sum, corner) => sum.add(corner), new Vector3()).divideScalar(corners.length) : null;
}

const colorAt = ({ shape, colors }: Side, point: Vector3) => shape.getInterpolation(point, ...colors, new Vector3()) as Vector3;

/** Everywhere the player's eyes can be. */
function allEyes(): Vector3[] {
  const seats = [insideCubicle(cubicleOf("player")).seat, TOILETS[0]!].map(({ x, z }) => new Vector3(x, EYES.sitting, z));
  const eyes: Vector3[] = [];
  for (let x = 0.3; x < FLOOR.width; x += 0.6) {
    for (let z = 0.3; z < FLOOR.depth; z += 0.6) {
      const r = PLAYER_RADIUS;
      if (!BLOCKS.some((block) => x > block.x0 - r && x < block.x1 + r && z > block.z0 - r && z < block.z1 + r)) {
        eyes.push(new Vector3(x, EYES.standing, z));
      }
    }
  }
  return [...seats, ...eyes];
}

/** The places where a player would see two surfaces flicker. `solid` is everything that can stand in front of them. */
function flickering(sides: readonly Side[], solid: readonly Side[]): string[] {
  const eyes = allEyes();
  const isHidden = (point: Vector3, eye: Vector3) => {
    const ray = new Ray(point, eye.clone().sub(point).normalize());
    const away = eye.distanceTo(point);
    const target = new Vector3();
    return solid.some(({ shape: { a, b, c } }) => {
      const hit = ray.intersectTriangle(a, b, c, false, target);
      return hit !== null && hit.distanceTo(point) < away;
    });
  };

  const sameDirection = new Map<string, Side[]>();
  for (const side of sides) {
    const name = side.normal.toArray().map((part) => Math.round(part * 1000)).join();
    sameDirection.set(name, [...(sameDirection.get(name) ?? []), side]);
  }
  const found = new Set<string>();
  for (const group of sameDirection.values()) {
    group.sort((one, other) => one.level - other.level);
    for (const [index, below] of group.entries()) {
      for (let next = index + 1; next < group.length && group[next]!.level - below.level < APART; next++) {
        const above = group[next]!;
        const gap = above.level - below.level;
        const farEnough = (eye: Vector3, point: Vector3) => eye.distanceTo(point) < FOG && gap < stepAt(eye.distanceTo(point)) + 1e-6;
        const point = sharedPoint(above, below);
        if (!point || colorAt(above, point).distanceTo(colorAt(below, point)) < SAME_COLOR) {
          continue;
        }
        const place = point.toArray().map((part) => part.toFixed(1)).join(", ");
        const justAbove = point.clone().addScaledVector(above.normal, gap + 0.0005);
        const inFront = eyes.filter((eye) => eye.clone().sub(point).dot(above.normal) > 0.01 && farEnough(eye, point));
        // A few eyes are enough: the farthest ones, and some in between.
        const some = inFront.filter((_, at) => at % Math.ceil(inFront.length / 40) === 0);
        if (!found.has(place) && some.some((eye) => !isHidden(justAbove, eye))) {
          found.add(place);
        }
      }
    }
  }
  return [...found];
}

describe("no two surfaces in the same place (OFF-1)", () => {
  it("finds a door frame that is flush with the end of a wall", () => {
    const wall = sidesOf(new Shapes().block(11.2, 15.2, 0, 2.9, 12, 12.15, "#e4ded0").toGeometry());
    const frame = (x0: number) => sidesOf(new Shapes().block(x0, 11.26, 0, 2.13, 11.97, 12.18, "#2c5a4e").toGeometry());
    const flush = [...wall, ...frame(11.2)];
    expect(flickering(flush, flush)).not.toEqual([]);
    const sticksOut = [...wall, ...frame(11.17)];
    expect(flickering(sticksOut, sticksOut)).toEqual([]);
  });

  it("the floor", async () => {
    const file = readFileSync(new URL("../models/furniture.glb", import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(file).buffer, "");
    const floor = sidesOf(buildFloor(Object.fromEntries(scene.children.map((piece) => [piece.name, piece])) as Furniture));
    expect(flickering(floor, floor)).toEqual([]);
  }, 30_000);

  it("the town outside the windows", () => {
    const town = sidesOf(new OutsideView().town);
    expect(flickering(town, town)).toEqual([]);
  }, 30_000);
});
