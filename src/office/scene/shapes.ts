// Collects many boxes and models into one mesh with colors in its corners. The whole floor is then one draw call.

import { BufferAttribute, BufferGeometry, Color, Euler, type Mesh, type Object3D, Quaternion, Vector3 } from "three";

const color = new Color();
const point = new Vector3();
const spin = new Quaternion();
const angles = new Euler();

/** The six sides of a box, each as four corners. Every corner says which end of the box it takes for x, y and z. */
const SIDES = [
  [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
  [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
  [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
  [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
  [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
] as const;

export interface Placement {
  readonly x: number;
  readonly z: number;
  readonly y?: number;
  /** In radians. 0 leaves the front at +z. */
  readonly turn?: number;
  /** Leans back, around the x axis. */
  readonly tilt?: number;
  readonly scale?: number | readonly [number, number, number];
}

export class Shapes {
  readonly #positions: number[] = [];
  readonly #colors: number[] = [];

  /** A box that stands on `y`, with its middle at `x` and `z`. Corners near the floor are darker, like in a real room. */
  box(at: Placement, width: number, height: number, depth: number, paint: string): this {
    const { x, z, y = 0, turn = 0, tilt = 0 } = at;
    spin.setFromEuler(angles.set(tilt, turn, 0, "YXZ"));
    color.set(paint);
    for (const side of SIDES) {
      for (const corner of [0, 1, 2, 0, 2, 3]) {
        const [right, up, front] = side[corner]!;
        point.set((right - 0.5) * width, up * height, (front - 0.5) * depth).applyQuaternion(spin);
        this.#corner(point.x + x, point.y + y, point.z + z);
      }
    }
    return this;
  }

  /** A short band of a pot or cup, including the rim when the two heights agree. */
  band(at: Placement, from: readonly [number, number], to: readonly [number, number], paint: string): this {
    color.set(paint);
    const sides = 14;
    for (let i = 0; i < sides; i++) {
      const edge = (step: number, [radius, height]: readonly [number, number]) => {
        const angle = step * Math.PI * 2 / sides;
        this.#corner(at.x + radius * Math.sin(angle), (at.y ?? 0) + height, at.z + radius * Math.cos(angle));
      };
      edge(i, from);
      edge(i + 1, from);
      edge(i, to);
      edge(i, to);
      edge(i + 1, from);
      edge(i + 1, to);
    }
    return this;
  }

  /** A box between two corners, for walls. */
  block(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, paint: string): this {
    return this.box({ x: (x0 + x1) / 2, y: y0, z: (z0 + z1) / 2 }, x1 - x0, y1 - y0, z1 - z0, paint);
  }

  /** A copy of a model, with its feet at the given spot. */
  model(source: Object3D, { x, z, y = 0, turn = 0, tilt = 0, scale = 1 }: Placement): this {
    const { geometry } = source as Mesh;
    const corners = geometry.getAttribute("position");
    const colors = geometry.getAttribute("color");
    const order = geometry.getIndex()!;
    const [sx, sy, sz] = typeof scale === "number" ? [scale, scale, scale] : scale;
    spin.setFromEuler(angles.set(tilt, turn, 0, "YXZ"));
    for (let index = 0; index < order.count; index++) {
      const at = order.getX(index);
      point.set(corners.getX(at) * sx, corners.getY(at) * sy, corners.getZ(at) * sz).applyQuaternion(spin);
      color.setRGB(colors.getX(at), colors.getY(at), colors.getZ(at));
      this.#corner(point.x + x, point.y + y, point.z + z);
    }
    return this;
  }

  #corner(x: number, y: number, z: number): void {
    const shade = y > -0.01 ? 0.74 + 0.26 * Math.min(1, y / 0.5) : 1;
    this.#positions.push(x, y, z);
    this.#colors.push(color.r * shade, color.g * shade, color.b * shade);
  }

  toGeometry(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(this.#positions), 3));
    geometry.setAttribute("color", new BufferAttribute(new Float32Array(this.#colors), 3));
    return geometry;
  }
}
