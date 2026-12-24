// The player's body among the walls. Rapier, the physics library, lets the player slide along a wall instead of
// stopping at it.

import type { RapierContext } from "@react-three/rapier";
import { BLOCKS, FLOOR, inside, PLAYER_RADIUS, type Point, START } from "./layout.ts";

type Rapier = RapierContext["rapier"];
type World = RapierContext["world"];

export interface Walker {
  /** Moves by up to `x` and `z` meters and returns where the player ends. */
  move(from: Point, x: number, z: number): Point;
  dispose(): void;
}

const HALF_HEIGHT = 0.6;
const CENTER = HALF_HEIGHT + PLAYER_RADIUS + 0.05;
/** The longest step at once. A slow computer draws few pictures per second, so one step could otherwise be far. */
const LONGEST_STEP = 0.2;

export function createWalker(rapier: Rapier, world: World): Walker {
  const walls = world.createRigidBody(rapier.RigidBodyDesc.fixed());
  for (const { x0, x1, z0, z1 } of BLOCKS) {
    // Every obstacle is as high as the player: nobody climbs on a desk here.
    const shape = rapier.ColliderDesc.cuboid((x1 - x0) / 2, 1.5, (z1 - z0) / 2).setTranslation((x0 + x1) / 2, 1.5, (z0 + z1) / 2);
    world.createCollider(shape, walls);
  }
  const body = world.createCollider(rapier.ColliderDesc.capsule(HALF_HEIGHT, PLAYER_RADIUS));
  const controller = world.createCharacterController(0.015);
  controller.setSlideEnabled(true);
  world.step(); // Rapier finds new walls only after a step. Nothing moves by itself, so one is enough.

  function step(from: Point, x: number, z: number): Point {
    body.setTranslation({ x: from.x, y: CENTER, z: from.z });
    controller.computeColliderMovement(body, { x, y: 0, z }, undefined, undefined, (other) => other.handle !== body.handle);
    const moved = controller.computedMovement();
    const next = { x: from.x + moved.x, z: from.z + moved.z };
    return Number.isFinite(next.x) && Number.isFinite(next.z) ? next : from;
  }

  return {
    move(from, x, z) {
      let at = inside({ x0: 0, x1: FLOOR.width, z0: 0, z1: FLOOR.depth }, from) ? from : START.walking;
      const steps = Math.max(1, Math.ceil(Math.hypot(x, z) / LONGEST_STEP));
      for (let count = 0; count < steps; count++) {
        at = step(at, x / steps, z / steps);
      }
      return at;
    },
    dispose() {
      world.removeCharacterController(controller);
      world.removeCollider(body, false);
      world.removeRigidBody(walls);
    },
  };
}
