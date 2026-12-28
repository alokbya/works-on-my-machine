// The steam over the player's cup. It is there for as long as the coffee helps (BRK-4), and nothing else says so.

import { type Camera, Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Texture, type Vector3 } from "three";

const PUFFS = 7;
/** Seconds from the coffee until a puff is gone, and how far it gets in that time. */
const LIFE = 3.6;
const RISES = 0.15;
/** Its width at the start and at the end, in meters. */
const WIDTH = [0.032, 0.085] as const;
const STRONGEST = 0.6;

export class Steam extends Group {
  readonly #puffs: readonly Mesh<PlaneGeometry, MeshBasicMaterial>[];
  /** Not zero, so that the first picture already shows a whole column of steam. */
  #seconds = LIFE;

  constructor(picture: Texture) {
    super();
    const shape = new PlaneGeometry(1, 1);
    this.#puffs = Array.from({ length: PUFFS }, () =>
      new Mesh(shape, new MeshBasicMaterial({ map: picture, transparent: true, depthWrite: false })));
    this.add(...this.#puffs);
    this.visible = false;
  }

  /** Moves the steam forward. `strength` goes from 0 to 1. */
  show(strength: number, coffee: Vector3, camera: Camera, seconds: number): void {
    this.visible = strength > 0;
    if (!this.visible) {
      return;
    }
    this.#seconds += seconds;
    this.position.copy(coffee);
    this.#puffs.forEach((puff, index) => {
      const turns = this.#seconds / LIFE + index / PUFFS;
      const age = turns % 1;
      // Each puff takes a slightly different way up, and another one each time.
      const way = index * 2.4 + Math.floor(turns) * 1.7;
      const drift = 0.004 + 0.014 * age;
      puff.position.set(Math.sin(way + age * 4) * drift, age * RISES, Math.cos(way) * drift * 0.5);
      puff.quaternion.copy(camera.quaternion);
      puff.scale.setScalar(WIDTH[0] + (WIDTH[1] - WIDTH[0]) * age);
      puff.material.opacity = strength * STRONGEST * Math.min(1, age * 5) * (1 - age) ** 1.3;
    });
  }
}
