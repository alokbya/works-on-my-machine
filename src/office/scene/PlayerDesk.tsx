// What belongs to the player: the monitor, the keyboard, the mouse, the notebook, the rubber duck, the headphones, the
// chair and the cup.

import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, Euler, LatheGeometry, type Material, Matrix4, MeshLambertMaterial, type Object3D, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3 } from "three";
import { bands, shirts } from "../../shared/desk.ts";
import { useGameState } from "../../shared/hooks.ts";
import type { ComputerPhase, GameState } from "../../shared/state.ts";
import { cubicleOf, DESK, DUCK, HEADPHONES, insideCubicle, KITCHEN, STALL } from "../layout.ts";
import { MONITOR } from "../monitor-view.ts";
import type { OfficeState } from "../player.ts";
import type { Furniture } from "./build-floor.ts";
import { PAINT } from "./paint.ts";
import { Shapes } from "./shapes.ts";
import { notebookCover, playersScreen, printOne, stallNotice } from "./signs.ts";

const { desk, seat } = insideCubicle(cubicleOf("player"));
export const NOTEBOOK = { x: desk.x - 0.3, z: desk.z + 0.085, turn: 0.16, width: 0.17, height: 0.022, depth: 0.235 } as const;

function buildMonitor(shape: number, light: string): BufferGeometry {
  const { height, frame } = MONITOR;
  const width = height * shape;
  const shapes = new Shapes();
  const [w, h] = [width / 2, height / 2];
  shapes.block(-w - frame, w + frame, h, h + frame, -0.03, 0.006, PAINT.screenOff);
  shapes.block(-w - frame, w + frame, -h - frame, -h, -0.03, 0.006, PAINT.screenOff);
  shapes.block(-w - frame, -w, -h, h, -0.03, 0.006, PAINT.screenOff);
  shapes.block(w, w + frame, -h, h, -0.03, 0.006, PAINT.screenOff);
  shapes.block(-w - frame, w + frame, -h - frame, h + frame, -0.05, -0.012, PAINT.screenOff);
  shapes.block(-0.1, 0.1, -h * 0.6, h * 0.5, -0.075, -0.05, PAINT.screenOff);
  shapes.block(w - 0.03, w - 0.018, -h - frame * 0.65, -h - frame * 0.4, 0.006, 0.0075, light);
  return shapes.toGeometry();
}

/** A keyboard with single keys, because it lies right in front of the player all day. `back` is its far edge. */
function keyboard(shapes: Shapes, x: number, back: number): void {
  const key = 0.0186;
  const rows = 6;
  const slope = (row: number) => DESK.height + 0.017 - row * 0.0016;
  const width = key * 19 + 0.02;
  shapes.box({ x, y: DESK.height, z: back + (rows * key) / 2 + 0.008 }, width, 0.012, rows * key + 0.018, "#2c3237");
  for (let row = 0; row < rows; row++) {
    const z = back + 0.012 + (row + 0.5) * key;
    for (let column = 0; column < 19; column++) {
      const gap = column === 15;
      const space = row === 5 && column > 3 && column < 11;
      if (gap || (space && column !== 7)) {
        continue;
      }
      const paint = column > 15 || column === 0 || column === 14 || row === 0 || row === 5 ? "#59636a" : "#788289";
      shapes.box({ x: x - width / 2 + 0.01 + (column + 0.5) * key, y: slope(row) - 0.006, z }, space ? key * 7 - 0.003 : key - 0.003, 0.007, key - 0.003, paint);
    }
  }
}

function buildDeskThings(furniture: Furniture): BufferGeometry {
  const shapes = new Shapes();
  shapes.box({ x: MONITOR.x, y: DESK.height, z: MONITOR.z - 0.05 }, 0.24, 0.012, 0.17, PAINT.screenOff);
  shapes.box({ x: MONITOR.x, y: DESK.height, z: MONITOR.z - 0.075 }, 0.06, 0.2, 0.03, PAINT.screenOff);
  keyboard(shapes, MONITOR.x, MONITOR.z + 0.05);
  shapes.box({ x: MONITOR.x + 0.28, y: DESK.height, z: MONITOR.z + 0.13 }, 0.15, 0.004, 0.17, "#46565d");
  const stand = { x: HEADPHONES.x, z: HEADPHONES.z, turn: HEADPHONES.yaw };
  shapes.box({ ...stand, y: DESK.height }, STAND.base, 0.012, STAND.base * 0.8, PAINT.wood);
  shapes.box({ ...stand, y: DESK.height + 0.01 }, 0.016, STAND.height - 0.03, 0.016, PAINT.woodDark);
  shapes.box({ ...stand, y: DESK.height + STAND.height - 0.02 }, 0.034, 0.012, 0.03, PAINT.woodDark);
  shapes.model(furniture["mouse"]!, { x: MONITOR.x + 0.265, y: DESK.height + 0.004, z: MONITOR.z + 0.115, turn: -0.12, scale: [1, 0.6, 1] });
  return shapes.toGeometry();
}

/** As seen from the player's eyes. */
const CUP_IN_HAND = { x: 0.2, y: -0.27, z: -0.42 } as const;
const COFFEE_HEIGHT = 0.086;
/** Where the coffee is when the cup is on the desk: right beside the monitor, so that its steam is in view there. */
export const coffeeOnDesk = (shape: number): Vector3 =>
  new Vector3(MONITOR.x + (MONITOR.height * shape) / 2 + 0.058, DESK.height + COFFEE_HEIGHT, desk.z - 0.2);
export const COFFEE_IN_HAND = new Vector3(CUP_IN_HAND.x, CUP_IN_HAND.y + COFFEE_HEIGHT, CUP_IN_HAND.z);

/** A paper cup with the bank's green band. */
function buildCup(band: string): BufferGeometry {
  const profile = [[0, 0.004, PAINT.cup], [0.027, 0.004, PAINT.cup], [0.03, 0.034, PAINT.cup], [0.03, 0.034, band], [0.0345, 0.07, band], [0.0345, 0.07, PAINT.cup], [0.037, 0.095, PAINT.cup], [0.039, 0.097, PAINT.cup], [0.036, 0.097, PAINT.cup], [0.035, COFFEE_HEIGHT, PAINT.cup], [0.035, COFFEE_HEIGHT, PAINT.coffee], [0, COFFEE_HEIGHT, PAINT.coffee]] as const;
  const geometry = new LatheGeometry(profile.map(([radius, height]) => new Vector2(radius, height)), 14);
  // The corners come in columns, one for each step around the cup.
  const colors = new Float32Array(geometry.getAttribute("position").count * 3);
  for (let corner = 0; corner * 3 < colors.length; corner++) {
    new Color(profile[corner % profile.length]![2]).toArray(colors, corner * 3);
  }
  return geometry.setAttribute("color", new BufferAttribute(colors, 3));
}

/** The stand for the headphones stays on the desk while the player wears them. */
const STAND = { height: 0.178, base: 0.1 } as const;
/** How much higher than wide the band of the headphones is. */
const STRETCH = 1.2;

interface PaintedShape {
  readonly shape: BufferGeometry;
  readonly place: Matrix4;
  readonly paint: string;
}

/** Many shapes as one, with their colors in the corners. */
function joinShapes(shapes: readonly PaintedShape[]): BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  for (const { shape, place, paint } of shapes) {
    const corner = shape.toNonIndexed().applyMatrix4(place).getAttribute("position");
    const color = new Color(paint).toArray();
    for (let index = 0; index < corner.count; index++) {
      positions.push(corner.getX(index), corner.getY(index), corner.getZ(index));
      colors.push(...color);
    }
  }
  return new BufferGeometry()
    .setAttribute("position", new BufferAttribute(new Float32Array(positions), 3))
    .setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
}

/** One rounded part of the duck: its middle, its half width, height and length, how it leans, and its color. */
type DuckPart = readonly [middle: readonly [number, number, number], size: readonly [number, number, number], lean: number, paint: string, corners: number];
const DUCK_PARTS: readonly DuckPart[] = [
  [[0, 0.023, 0], [0.029, 0.024, 0.036], 0, PAINT.duck, 12],
  [[0, 0.036, -0.032], [0.013, 0.008, 0.017], 0.75, PAINT.duck, 8],
  [[-0.026, 0.028, -0.004], [0.0065, 0.013, 0.021], 0.2, PAINT.duck, 8],
  [[0.026, 0.028, -0.004], [0.0065, 0.013, 0.021], 0.2, PAINT.duck, 8],
  [[0, 0.06, 0.013], [0.0205, 0.0205, 0.0205], 0, PAINT.duck, 12],
  [[0, 0.056, 0.034], [0.0105, 0.0035, 0.011], 0.12, PAINT.beak, 8],
  [[-0.0105, 0.0655, 0.0285], [0.0032, 0.0038, 0.0032], 0, PAINT.screenOff, 6],
  [[0.0105, 0.0655, 0.0285], [0.0032, 0.0038, 0.0032], 0, PAINT.screenOff, 6],
];

/** The rubber duck (OFF-8). It looks to +z and stands on 0. */
function buildDuck(): BufferGeometry {
  return joinShapes(DUCK_PARTS.map(([middle, size, lean, paint, corners]) => ({
    shape: new SphereGeometry(1, corners, Math.round(corners * 0.7)),
    place: new Matrix4().compose(new Vector3(...middle), new Quaternion().setFromEuler(new Euler(lean, 0, 0)), new Vector3(...size)),
    paint,
  })));
}

/** The headphones (OFF-9), as they hang on their stand. */
function buildHeadphones(): BufferGeometry {
  const half = 0.074;
  const middle = STAND.height - half * STRETCH;
  const at = (x: number, y: number, turn: Euler, size = new Vector3(1, 1, 1)) =>
    new Matrix4().compose(new Vector3(x, y, 0), new Quaternion().setFromEuler(turn), size);
  const cup = (radius: number, thick: number, x: number, paint: string): PaintedShape[] => [-1, 1].map((side) => ({
    shape: new CylinderGeometry(radius, radius, thick, 18), place: at(side * x, middle, new Euler(0, 0, Math.PI / 2)), paint,
  }));
  return joinShapes([
    { shape: new TorusGeometry(half, 0.0075, 7, 22, Math.PI), place: at(0, middle, new Euler(), new Vector3(1, STRETCH, 1.7)), paint: PAINT.headphones },
    ...cup(0.038, 0.02, half + 0.004, PAINT.headphones),
    ...cup(0.024, 0.005, half + 0.0155, PAINT.wheat),
    ...cup(0.034, 0.018, half - 0.0145, PAINT.cushion),
  ]);
}

/** The door of the first stall. It closes when the player sits down. */
function StallDoor({ closed, material }: { readonly closed: boolean; readonly material: Material }) {
  const geometry = useMemo(() => {
    const shapes = new Shapes();
    shapes.block(0, STALL.doorWidth, 0.18, STALL.height, -0.02, 0.02, PAINT.stallDoor);
    shapes.block(STALL.doorWidth - 0.13, STALL.doorWidth - 0.05, 1.02, 1.06, -0.05, 0.05, PAINT.metal);
    return shapes.toGeometry();
  }, []);
  const notice = useMemo(() => new MeshLambertMaterial({ map: printOne(512, 360, stallNotice) }), []);
  return (
    <group position={[STALL.x0 + (STALL.width - STALL.doorWidth) / 2, 0, STALL.front]} rotation={[0, closed ? 0 : -Math.PI / 2 + 0.06, 0]}>
      <mesh geometry={geometry} material={material} />
      <mesh material={notice} position={[STALL.doorWidth / 2, 1.3, 0.022]}><planeGeometry args={[0.4, 0.28]} /></mesh>
    </group>
  );
}

interface PlayerDeskProps {
  readonly player: GameState["player"];
  readonly own: OfficeState;
  readonly furniture: Furniture;
  readonly material: Material;
  /** PC-6, PC-9: what the monitor shows. */
  readonly computer: ComputerPhase | undefined;
  readonly restarted: number;
  /** Width divided by height of the monitor's page. */
  readonly shape: number;
  readonly notebook: React.RefObject<Object3D | null>;
  readonly duck: React.RefObject<Object3D | null>;
  readonly headphones: React.RefObject<Object3D | null>;
  readonly hand: React.RefObject<Object3D | null>;
}

export function PlayerDesk({ player, own, furniture, material, computer, restarted, shape, notebook, duck, headphones, hand }: PlayerDeskProps) {
  const light = computer === "asleep" ? "#d9a441" : computer === "off" ? "#39424a" : "#7fd08a";
  const monitor = useMemo(() => buildMonitor(shape, light), [shape, light]);
  const things = useMemo(() => buildDeskThings(furniture), [furniture]);
  const mug = useGameState(s=>s.desk.decor.mug);
  const shirt = useGameState(s=>s.desk.look.shirt);
  const cup = useMemo(()=>buildCup(mug ? bands[mug]! : PAINT.bank), [mug]);
  useEffect(()=>()=>cup.dispose(),[cup]);
  const onDesk = useMemo(() => coffeeOnDesk(shape), [shape]);
  const duckShape = useMemo(buildDuck, []);
  const headphonesShape = useMemo(buildHeadphones, []);
  const map = useMemo(() => printOne(1024, 576, playersScreen(computer, restarted)), [computer, restarted]);
  useEffect(() => () => map.dispose(), [map]);
  const cover = useMemo(() => {
    const plain = new MeshLambertMaterial({ color: "#efe7d6" });
    const print = new MeshLambertMaterial({ map: printOne(384, 512, notebookCover) });
    return [plain, plain, print, plain, plain, plain];
  }, []);
  const seated = player.place === "desk";
  const brewing = own.coffeeReadyAt !== null;
  return (
    <>
      <group position={[MONITOR.x, MONITOR.y, MONITOR.z]} rotation={[-MONITOR.lean, 0, 0]}>
        <mesh geometry={monitor} material={material} />
        <mesh scale={[MONITOR.height * shape, MONITOR.height, 1]}><planeGeometry /><meshBasicMaterial map={map} /></mesh>
      </group>
      <mesh geometry={things} material={material} castShadow />
      <mesh
        ref={notebook as React.Ref<never>}
        visible={player.holding !== "notebook"}
        position={[NOTEBOOK.x, DESK.height + NOTEBOOK.height / 2 + 0.001, NOTEBOOK.z]}
        rotation={[0, NOTEBOOK.turn, 0]}
        material={cover}
      >
        <boxGeometry args={[NOTEBOOK.width, NOTEBOOK.height, NOTEBOOK.depth]} />
      </mesh>
      <mesh ref={duck as React.Ref<never>} geometry={duckShape} material={material} position={[DUCK.x, DESK.height, DUCK.z]} rotation={[0, DUCK.yaw + Math.PI, 0]} castShadow />
      <mesh ref={headphones as React.Ref<never>} visible={!player.headphones} geometry={headphonesShape} material={material} position={[HEADPHONES.x, DESK.height, HEADPHONES.z]} rotation={[0, HEADPHONES.yaw, 0]} castShadow />
      {!seated && (
        <mesh geometry={(furniture["chair"] as unknown as { geometry: BufferGeometry }).geometry} material={material} position={[seat.x, 0, seat.z]} rotation={[0, -0.4, 0]} />
      )}
      {own.cup === "desk" && <mesh geometry={cup} material={material} position={[onDesk.x, DESK.height, onDesk.z]} rotation={[0, 0.5, 0]} />}
      {brewing && <mesh geometry={cup} material={material} position={[KITCHEN.machine.x, 1.0, KITCHEN.machine.z - 0.07]} rotation={[0, 2.2, 0]} />}
      <StallDoor closed={player.place === "bathroom-stall"} material={material} />
      <group ref={hand as React.Ref<never>} visible={own.cup === "hand" && !seated}>
        <mesh position={[CUP_IN_HAND.x+.025,CUP_IN_HAND.y-.05,CUP_IN_HAND.z+.085]} rotation={[.4,.2,.07]}>
          <boxGeometry args={[.104,.095,.23]}/><meshLambertMaterial color={shirts[shirt]}/>
        </mesh>
        <mesh geometry={cup} material={material} position={[CUP_IN_HAND.x, CUP_IN_HAND.y, CUP_IN_HAND.z]} rotation={[0.12, 0, -0.04]} frustumCulled={false} />
      </group>
    </>
  );
}
