import { useEffect, useMemo, type Ref } from "react";
import type { Material, Object3D } from "three";
import { useGame, useGameState, useWork } from "../../shared/hooks.ts";
import { type Decor, type DeskState, bands } from "../../shared/desk.ts";
import { subject } from "../../shared/state.ts";
import { cardStatus } from "../../shared/work.ts";
import { BOARD, cubicleOf, DESK, insideCubicle, KITCHEN, PARTITION, PRINTER, RESERVED_ON_DESK } from "../layout.ts";
import { Shapes } from "./shapes.ts";
import { board, noticeBoard, printOne } from "./signs.ts";

const cubicle = cubicleOf("player");
const { desk } = insideCubicle(cubicle);
const { x, z } = desk;
const y = DESK.height;
const gwen = insideCubicle(cubicleOf("gwen")).desk;

function objects(d: Decor, lost: DeskState["lost"], empty: boolean, unpacked: boolean, pinned: boolean, tray: boolean) {
  const shapes = new Shapes();
  const lamp = { x: x - 0.62, z: z - 0.13 };
  shapes.box({ ...lamp, y }, 0.18, 0.022, 0.15, "#254d40");
  shapes.box({ ...lamp, y: y + 0.022 }, 0.024, 0.26, 0.024, "#49554e");
  shapes.box({ ...lamp, y: y + 0.28 }, 0.1, 0.045, 0.1, "#31564e");
  shapes.box({ ...lamp, y: y + 0.23 }, 0.17, 0.063, 0.16, "#34705d");
  shapes.box({ ...lamp, y: y + 0.216 }, 0.14, 0.014, 0.14, d.lamp ? "#fff2ab" : "#a09f8a");
  if (!unpacked) {
    shapes.box({ x: x - 0.58, z: z + 0.1 }, 0.35, 0.27, 0.34, "#ba8c62");
    shapes.box({ x: x - 0.58, z: z + 0.276, y: 0.095 }, 0.16, 0.088, 0.004, "#e8dabb");
    shapes.box({ x: x - 0.58, z: z + 0.1, y: 0.27 }, 0.32, 0.003, 0.3, "#674e3b");
  }
  if (d.plant) {
    const a = x + RESERVED_ON_DESK.plant.x,
      b = z + RESERVED_ON_DESK.plant.z;
    const pot = { x: a, y, z: b };
    shapes.band(pot, [0.055, 0], [0.074, 0.1], "#c66841");
    shapes.band(pot, [0.079, 0.1], [0.079, 0.132], "#e58b59");
    shapes.band(pot, [0.079, 0.132], [0.068, 0.132], "#f6ad72");
    shapes.band(pot, [0.068, 0.131], [0, 0.131], "#4a3026");
    for (let i = 0; i < 9; i++) {
      shapes.box(
        { x: a, y: y + 0.136, z: b, turn: i * 2.4 + (d.turned ? 1.65 : 0), tilt: 0.23 + i * 0.123 },
        0.05,
        0.24 - i * 0.011,
        0.017,
        ["#507745", "#81a64e", "#385d42"][i % 3]!,
      );
    }
  }
  if (d.photo) {
    const a = x + RESERVED_ON_DESK.photo.x,
      b = z + RESERVED_ON_DESK.photo.z;
    shapes.box({ x: a, y, z: b }, 0.152, 0.143, 0.022, "#653f2a");
    shapes.box({ x: a, y: y + 0.009, z: b + 0.013 }, 0.132, 0.122, 0.006, "#f2e5ce");
    shapes.box({ x: a, y: y + 0.018, z: b + 0.017 }, 0.117, 0.102, 0.004, "#93b5be");
    const bill = d.photo === 3,
      pet = d.photo === 2;
    shapes.box({ x: a, y: y + 0.021, z: b + 0.02 }, 0.096, 0.057, 0.004, bill ? "#253949" : pet ? "#cd8c4f" : "#537863");
    shapes.box({ x: a + 0.01, y: y + 0.061, z: b + 0.023 }, 0.053, 0.047, 0.005, bill ? "#ffcd42" : pet ? "#e2a460" : "#fae0a1");
    if (pet || bill) {
      shapes.box({ x: a, y: y + 0.087, z: b + 0.027 }, 0.008, 0.009, 0.006, "#233139");
      shapes.box({ x: a - 0.015, y: y + 0.069, z: b + 0.027 }, 0.03, 0.009, 0.006, bill ? "#d66a24" : "#523426");
    }
  }
  if (pinned) shapes.box({ x: x + 0.37, y: y + 0.07, z: z - 0.267 }, 0.108, 0.097, 0.008, "#f9d367");
  shapes.box({ x: x + 0.54, y: y + 0.002, z: z + 0.19, turn: -0.15 }, 0.142, 0.004, 0.165, "#f0e9cf");
  for (let line = 0; line < 5; line++) {
    shapes.box({ x: x + 0.545 - line * 0.003, y: y + 0.006, z: z + 0.145 + line * 0.021, turn: -0.15 },
      line === 4 ? 0.067 : 0.101, 0.001, line === 0 ? 0.011 : 0.004, line === 0 ? "#386659" : "#9e9a88");
  }
  if (tray) shapes.box({ x: PRINTER.x + 0.42, y: 0.777, z: PRINTER.z, turn: 0.1 }, 0.187, 0.003, 0.045, "#fff6d9");
  function mug(a: number, b: number, h: number, color: string) {
    const base = { x: a, y: h, z: b };
    shapes.band(base, [0.037, 0], [0.043, 0.094], color);
    shapes.band(base, [0.043, 0.094], [0.036, 0.094], "#f9f0db");
    shapes.band(base, [0.036, 0.094], [0.034, 0.07], "#c7caba");
    shapes.band(base, [0.034, 0.07], [0, 0.07], "#69716a");
    if (color !== "#4278b8") {
      shapes.band(base, [0.042, 0.062], [0.043, 0.073], "#f8ddb0");
      shapes.box({ x: a - 0.017, y: h + 0.026, z: b + 0.038, turn: -0.42 }, 0.023, 0.014, 0.004, "#ecb854");
    }
    for (const height of [0.02, 0.066]) shapes.box({ x: a + 0.053, y: h + height, z: b }, 0.033, 0.012, 0.014, color);
    shapes.box({ x: a + 0.069, y: h + 0.024, z: b }, 0.012, 0.049, 0.014, color);
  }
  if (empty && d.mug) mug(x + 0.48, z - 0.16, y, bands[d.mug]!);
  if (lost === "gwen") mug(gwen.x + 0.45, gwen.z + 0.02, y, "#4278b8");
  else if (lost === "counter") mug(KITCHEN.machine.x + 0.38, 15.17, 0.94, "#4278b8");
  else mug(PRINTER.x + 0.22, PRINTER.z - 0.24, 1.05, "#4278b8");
  return shapes.toGeometry();
}

export function Belongings({ material, empty, objectRef }: { material: Material; empty: boolean; objectRef: Ref<Object3D> }) {
  const game = useGame();
  const { decor, lost, unpacked, strip, crossed, pins } = useGameState((s) => s.desk);
  const current = useGameState(subject);
  const name = useGameState((s) => s.player.name);
  const nextDay = useGameState((s) => s.clock.day === "wednesday");
  const missions = useGameState((s) => s.missions);
  const today = useGameState((s) => s.today);
  const work = useWork();
  const pin = !!(current && pins[current]);
  const things = useMemo(() => objects(decor, lost, empty, unpacked, pin, strip === "tray"), [decor, lost, empty, unpacked, pin, strip]);
  const lines = today
    .filter((id) => missions[id].status !== "waiting")
    .map((id) => (game.missions[id]?.ticket.number ?? "") + " · " + cardStatus(id, missions[id], work))
    .join("\n");
  const boardMap = useMemo(
    () =>
      printOne(1152, 384, (ctx, w, h) => {
        board(ctx, w, h);
        if (!lines) return;
        const positions = [0, 0, 0];
        for (const label of lines.split("\n")) {
          const column = label.endsWith("· Open") ? 0 : /· (Done|Closed)/.test(label) ? 2 : 1;
          const offset = positions[column]!;
          positions[column] = offset + 1;
          const left = (column * w) / 3 + 20,
            top = 193 + offset * 53;
          ctx.fillStyle = column === 2 ? "#c6e4b5" : "#ffdf82";
          ctx.fillRect(left, top, 336, 46);
          ctx.fillStyle = "#203e38";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.font = "bold 22px sans-serif";
          ctx.fillText(label, left + 9, top + 24, 312);
        }
      }),
    [lines],
  );
  const resolved = lost === "gwen";
  const notice = useMemo(() => printOne(630, 345, noticeBoard(resolved)), [resolved]);
  const plate = useMemo(
    () =>
      printOne(560, 155, (ctx, w, h) => {
        const paper = !nextDay && strip === "mounted";
        ctx.fillStyle = paper ? "#fff8db" : "#214d3f";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = paper ? "#243035" : "#fff9ed";
        ctx.font = "bold 54px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(paper || nextDay ? name : "New developer", w / 2, 69, w - 36);
        ctx.font = "34px sans-serif";
        ctx.fillStyle = paper ? "#353935" : "#edd896";
        ctx.fillText(nextDay ? "Developer" : paper ? "New developer" : "name plate on order", w / 2, 123, w - 26);
        if (crossed && paper) {
          ctx.fillStyle = "#a34e38";
          ctx.fillRect(159, 110, 76, 4);
        }
      }),
    [strip, crossed, name, nextDay],
  );
  useEffect(() => () => things.dispose(), [things]);
  useEffect(() => () => notice.dispose(), [notice]);
  useEffect(() => () => plate.dispose(), [plate]);
  useEffect(() => () => boardMap.dispose(), [boardMap]);
  return (
    <>
      <group ref={objectRef as Ref<import("three").Group>}>
        <mesh geometry={things} material={material} castShadow />
      </group>
      {decor.lamp && (
        <mesh position={[x - 0.62, y + 0.004, z - 0.12]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.127, 14]} />
          <meshBasicMaterial color="#ffe38b" opacity={0.38} transparent depthWrite={false} />
        </mesh>
      )}
      <mesh position={[cubicle.x - 1, PARTITION.height - 0.2, cubicle.front + PARTITION.thickness / 2 + 0.012]}>
        <planeGeometry args={[0.62, 0.17]} />
        <meshLambertMaterial map={plate} />
      </mesh>
      <mesh position={[13.2, 1.55, 11.985]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2.1, 1.15]} />
        <meshLambertMaterial map={notice} />
      </mesh>
      <mesh position={[BOARD.x, 1.38, BOARD.z + 0.034]}>
        <planeGeometry args={[BOARD.width - 0.1, 1.1]} />
        <meshLambertMaterial map={boardMap} />
      </mesh>
    </>
  );
}
