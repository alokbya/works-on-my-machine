// What the windows show: the sky, the sun, and a small prairie town four floors below, whose lights come on at dusk.

import { useMemo } from "react";
import { BackSide, BufferAttribute, BufferGeometry, Color, Fog, MeshBasicMaterial, ShaderMaterial, Vector3 } from "three";
import type { Light } from "../daylight.ts";
import { FLOOR } from "../layout.ts";
import { Shapes } from "./shapes.ts";

/** The street, seen from the fourth floor. */
const GROUND = -13;
/**
 * How far the grass and the fields lie below the street, and how far the line lies above it. With smaller steps, the
 * graphics card could not tell at this distance what is on top, and it would flicker. Nobody sees the steps, because the
 * ground is made of flat sheets without sides.
 */
const [GRASS, FIELD, LINE] = [-0.5, -0.25, 0.25];

const sky = {
  vertexShader: /* glsl */ `
    varying vec3 vDirection;
    void main() {
      vDirection = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 top;
    uniform vec3 low;
    uniform vec3 sun;
    uniform vec3 sunColor;
    uniform float glow;
    varying vec3 vDirection;
    void main() {
      vec3 direction = normalize(vDirection);
      float height = clamp(direction.y * 1.7 + 0.03, 0.0, 1.0);
      vec3 color = mix(low, top, pow(height, 0.6));
      float near = max(dot(direction, sun), 0.0);
      color += sunColor * glow * (pow(near, 14.0) * 0.28 + pow(near, 180.0) * 0.5 + smoothstep(0.99945, 0.9996, near) * 1.5);
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }`,
} as const;

function random(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** The town, and the windows in it that light up in the evening. */
function buildTown(): { readonly town: BufferGeometry; readonly lights: BufferGeometry } {
  const shapes = new Shapes();
  const next = random(1911);
  const lights: number[] = [];
  const middle = { x: FLOOR.width / 2, z: FLOOR.depth / 2 };
  /** The faces of a box look alike without light, so each house gets a darker box behind its front. */
  const house = (x: number, z: number, width: number, height: number, depth: number, paint: string, roof: string) => {
    shapes.block(x - width / 2, x + width / 2, GROUND + GRASS, GROUND + height, z - depth / 2, z + depth / 2, paint);
    shapes.block(x - width / 2 - 0.3, x + width / 2 + 0.3, GROUND + height, GROUND + height + 0.7, z - depth / 2 - 0.3, z + depth / 2 + 0.3, roof);
    const front = z < middle.z ? z + depth / 2 + 0.1 : z - depth / 2 - 0.1;
    for (let y = GROUND + 1.6; y < GROUND + height - 1; y += 2.9) {
      for (let along = x - width / 2 + 1.3; along < x + width / 2 - 1; along += 2.6) {
        const lit = next() < 0.5;
        shapes.block(along - 0.55, along + 0.55, y, y + 1.3, front - 0.06, front + 0.06, "#5b6b74");
        if (lit) {
          lights.push(along, y + 0.65, front + (z < middle.z ? 0.17 : -0.17));
        }
      }
    }
  };
  const walls = ["#b98d6e", "#a87a63", "#c7b494", "#9aa0a0", "#b5a48a", "#8f7f74"];
  const roofs = ["#6f6a68", "#7d6a5c", "#59605f"];
  const pick = (list: readonly string[]) => list[Math.floor(next() * list.length)]!;

  const sheet = (x0: number, x1: number, z0: number, z1: number, above: number, paint: string) =>
    shapes.block(x0, x1, GROUND + above, GROUND + above, z0, z1, paint);
  sheet(-600, 624, -600, 200, GRASS, "#a39a72");
  for (const [x0, x1, z0, z1, above, paint] of [
    [-600, 624, -29, -17, 0, "#74777a"], [-600, 624, -23.2, -22.8, LINE, "#d9d3bd"], [44, 56, -600, 200, 0, "#74777a"], [-42, -30, -600, 200, 0, "#74777a"], [-300, 330, -98, -88, 0, "#74777a"],
    [-16, 40, -15, 40, 0, "#8b8d8a"], [-280, -120, -420, -200, FIELD, "#b9a45f"], [80, 330, -420, -180, FIELD, "#c2ad69"], [-60, 60, -430, -240, FIELD, "#8f9468"],
  ] as const) {
    sheet(x0, x1, z0, z1, above, paint);
  }
  for (let along = -150; along < 175; along += 17 + next() * 6) {
    if (Math.abs(along - 50) > 13 && Math.abs(along + 36) > 13) {
      house(along, -41 - next() * 4, 11 + next() * 4, 4.5 + next() * 6.5, 12, pick(walls), pick(roofs));
      house(along + 4, -72 - next() * 6, 10 + next() * 5, 4.5 + next() * 8, 11, pick(walls), pick(roofs));
    }
  }
  for (let along = -230; along < 250; along += 24 + next() * 16) {
    house(along, -118 - next() * 60, 9 + next() * 8, 4 + next() * 4.5, 10, pick(walls), pick(roofs));
  }
  for (let along = -80; along < 40; along += 18 + next() * 6) {
    house(-62 - next() * 8, along, 13, 4.5 + next() * 7, 11, pick(walls), pick(roofs));
    house(76 + next() * 8, along, 13, 4.5 + next() * 7, 11, pick(walls), pick(roofs));
  }
  // The grain elevator and the water tower: every town like this has both.
  for (let silo = 0; silo < 5; silo++) {
    shapes.box({ x: 78 + silo * 7, y: GROUND, z: -165 }, 6.6, 27, 6.6, silo % 2 ? "#d6d1c3" : "#cbc6b8");
  }
  shapes.box({ x: 92, y: GROUND + 27, z: -165 }, 22, 6, 5, "#bdb8aa");
  for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]] as const) {
    shapes.box({ x: -64 + dx, y: GROUND, z: -130 + dz }, 0.7, 22, 0.7, "#8c9695");
  }
  for (const [y, width] of [[22, 7], [23.5, 10], [28, 7]] as const) {
    shapes.box({ x: -64, y: GROUND + y, z: -130 }, width, y === 23.5 ? 4.5 : 1.5, width, "#dfe3df");
  }
  // Bare trees in November
  for (let tree = 0; tree < 90; tree++) {
    const x = -140 + next() * 300;
    const z = tree % 3 === 0 ? -14.5 - next() * 1.5 : -31 - next() * 100;
    const height = 3 + next() * 4;
    if (Math.abs(x - 50) > 9 && Math.abs(x + 36) > 9) {
      shapes.box({ x, y: GROUND, z }, 0.3, height * 0.6, 0.3, "#6a5646");
      shapes.box({ x, y: GROUND + height * 0.45, z, turn: next() * 3 }, height * 0.42, height * 0.55, height * 0.42, tree % 4 === 0 ? "#8a5f38" : "#7d6a4d");
    }
  }
  // Parked cars
  for (let car = 0; car < 14; car++) {
    const x = -14 + (car % 7) * 7.4;
    const z = -12.4 + Math.floor(car / 7) * 1.2 - 16 * Math.floor(car / 7);
    shapes.box({ x, y: GROUND + 0.3, z }, 4.2, 0.8, 1.8, pick(["#8d3b33", "#33414d", "#c9ccca", "#5f6f77", "#2f3335"]));
    shapes.box({ x: x - 0.2, y: GROUND + 1.1, z }, 2.3, 0.65, 1.6, "#2d3439");
  }

  const streetLamps = Array.from({ length: 17 }, (_, lamp) => -120 + lamp * 16);
  for (const along of streetLamps) {
    shapes.box({ x: along, y: GROUND, z: -29.8 }, 0.18, 5.9, 0.18, "#4d5357");
    shapes.box({ x: along, y: GROUND + 5.9, z: -29.6 }, 0.9, 0.18, 0.7, "#4d5357");
  }

  const corners: number[] = [];
  for (let at = 0; at < lights.length; at += 3) {
    const [x, y, z] = [lights[at]!, lights[at + 1]!, lights[at + 2]!];
    for (const [right, up] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) {
      corners.push(x + right * 0.55, y + up * 0.65, z);
    }
  }
  for (const along of streetLamps) {
    for (const [right, up] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) {
      corners.push(along + right * 0.35, GROUND + 5.5 + up * 0.35, -29.6);
    }
  }
  const lightGeometry = new BufferGeometry();
  lightGeometry.setAttribute("position", new BufferAttribute(new Float32Array(corners), 3));
  return { town: shapes.toGeometry(), lights: lightGeometry };
}

/** Darkens the sides of a box that face away from the sky, because nothing outside has real light. */
function shadeSides(geometry: BufferGeometry): BufferGeometry {
  geometry.computeVertexNormals();
  const normal = geometry.getAttribute("normal");
  const color = geometry.getAttribute("color");
  for (let at = 0; at < normal.count; at++) {
    const shade = 0.72 + 0.28 * Math.max(0, normal.getY(at)) + 0.1 * normal.getX(at);
    color.setXYZ(at, color.getX(at) * shade, color.getY(at) * shade, color.getZ(at) * shade);
  }
  geometry.deleteAttribute("normal");
  return geometry;
}

export class OutsideView {
  readonly town: BufferGeometry;
  readonly lights: BufferGeometry;
  readonly fog = new Fog("#fff", 90, 420);
  readonly townMaterial = new MeshBasicMaterial({ vertexColors: true, fog: true });
  readonly lightMaterial = new MeshBasicMaterial({ color: "#ffd98a", transparent: true, fog: false });
  readonly skyMaterial = new ShaderMaterial({
    ...sky,
    side: BackSide,
    depthWrite: false,
    uniforms: { top: { value: new Color() }, low: { value: new Color() }, sun: { value: new Vector3() }, sunColor: { value: new Color() }, glow: { value: 1 } },
  });

  constructor() {
    const { town, lights } = buildTown();
    this.town = shadeSides(town);
    this.lights = lights;
  }

  show(light: Light): void {
    const { top, low, sun, sunColor, glow } = this.skyMaterial.uniforms;
    const color = (target: Color, [r, g, b]: Light["skyTop"]) => target.setRGB(r, g, b, "srgb");
    color(top!.value as Color, light.skyTop);
    color(low!.value as Color, light.skyLow);
    color(sunColor!.value as Color, light.sunColor);
    (sun!.value as Vector3).set(...light.sun);
    glow!.value = light.sunStrength;
    color(this.fog.color, light.skyLow);
    // At night the town keeps a little blue light, so that its shapes stay visible.
    this.townMaterial.color.setRGB(0.08 + 0.92 * light.day, 0.09 + 0.89 * light.day, 0.13 + 0.83 * light.day);
    this.lightMaterial.opacity = light.town;
  }
}

export function Outside({ view }: { readonly view: OutsideView }) {
  const middle = useMemo(() => [FLOOR.width / 2, 0, FLOOR.depth / 2] as const, []);
  return (
    <>
      <mesh material={view.skyMaterial} position={middle} renderOrder={-1} frustumCulled={false}>
        <sphereGeometry args={[480, 32, 16]} />
      </mesh>
      <mesh geometry={view.town} material={view.townMaterial} />
      <mesh geometry={view.lights} material={view.lightMaterial} />
    </>
  );
}
