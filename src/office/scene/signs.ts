// Everything with writing on it. Static signs share one picture. Belongings updates the player’s sign and both boards.

import { BufferAttribute, BufferGeometry, CanvasTexture, SRGBColorSpace } from "three";
import { PEOPLE, type PersonId } from "../../shared/people.ts";
import type { ComputerPhase } from "../../shared/state.ts";
import { CUBICLES, ELEVATOR, KITCHEN, PARTITION, PRINTER, STALL } from "../layout.ts";
import { NOTES, PAINT } from "./paint.ts";

type Draw = (context: CanvasRenderingContext2D, width: number, height: number) => void;

interface Sign {
  /** The middle of the sign, in meters. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly width: number;
  readonly height: number;
  /** 0 faces the back of the floor (+z). */
  readonly turn?: number;
  /** Lies down by this many radians. */
  readonly tilt?: number;
  readonly pixels?: number;
  readonly draw: Draw;
}

const FONT = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
const HAND = "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive";

interface Line {
  readonly text: string;
  /** Size and position as parts of the sign's height. */
  readonly size: number;
  readonly at: number;
  readonly weight?: number;
  readonly color?: string;
  readonly font?: string;
}

function lettering(paper: string, ink: string, lines: readonly Line[], border?: string): Draw {
  return (context, width, height) => {
    context.fillStyle = paper;
    context.fillRect(0, 0, width, height);
    if (border) {
      context.strokeStyle = border;
      context.lineWidth = height * 0.05;
      context.strokeRect(height * 0.06, height * 0.06, width - height * 0.12, height * 0.88);
    }
    context.textAlign = "center";
    context.textBaseline = "middle";
    for (const { text, size, at, weight = 600, color = ink, font = FONT } of lines) {
      context.fillStyle = color;
      context.font = `${weight} ${size * height}px ${font}`;
      context.fillText(text, width / 2, at * height, width * 0.92);
    }
  };
}

const plate = (owner: PersonId | "player"): Draw => {
  const [name, role] = owner === "player" ? ["New developer", "name plate on order"] : [PEOPLE[owner].name, PEOPLE[owner].role];
  return lettering(PAINT.bank, "#f4efe0", [
    { text: name, size: 0.38, at: 0.38 },
    { text: role, size: 0.23, at: 0.73, weight: 400, color: "#d8c79a" },
  ]);
};

/** The team's board: three columns of paper notes. */
export const board: Draw = (context, width, height) => {
  context.fillStyle = "#f3f2ec";
  context.fillRect(0, 0, width, height);
  const columns = [["To do", 7], ["Doing", 4], ["Done", 3]] as const;
  context.strokeStyle = "#b9bab4";
  context.lineWidth = 3;
  columns.forEach(([title, count], column) => {
    const left = (width / 3) * column;
    if (column > 0) {
      context.beginPath();
      context.moveTo(left, height * 0.05);
      context.lineTo(left, height * 0.95);
      context.stroke();
    }
    context.fillStyle = "#33424a";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = `600 ${height * 0.11}px ${HAND}`;
    context.fillText(title, left + width / 6, height * 0.11);
    for (let note = 0; note < count; note++) {
      const size = height * 0.19;
      const x = left + width * 0.035 + (note % 4) * size * 1.18;
      const y = height * 0.24 + Math.floor(note / 4) * size * 1.25 + ((note * 7 + column * 3) % 5) * 1.6;
      context.fillStyle = NOTES[(note * 3 + column) % NOTES.length]!;
      context.fillRect(x, y, size, size);
      context.fillStyle = "rgba(40, 45, 50, 0.55)";
      for (let line = 0; line < 3; line++) {
        context.fillRect(x + size * 0.13, y + size * (0.22 + line * 0.22), size * (0.74 - ((note + line) % 3) * 0.16), size * 0.07);
      }
    }
  });
  context.fillStyle = "#a4503c";
  context.textAlign = "left";
  context.font = `600 ${height * 0.07}px ${HAND}`;
  context.fillText("9:00 = nine o'clock", width * 0.7, height * 0.9);
};

/** What a monitor shows from across the room: a few windows without readable text. */
const desktop = (dark: boolean): Draw => (context, width, height) => {
  context.fillStyle = dark ? "#26313a" : "#3f6f78";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#20282e";
  context.fillRect(0, height * 0.93, width, height * 0.07);
  context.fillStyle = dark ? "#1d252c" : "#f2f1ec";
  context.fillRect(width * 0.06, height * 0.08, width * 0.58, height * 0.74);
  context.fillStyle = dark ? "#34424d" : "#c9ccc8";
  context.fillRect(width * 0.06, height * 0.08, width * 0.58, height * 0.06);
  for (let line = 0; line < 12; line++) {
    context.fillStyle = dark ? ["#7fb1c9", "#c9b37f", "#8fb98a", "#8a97a1"][line % 4]! : "#9aa3a6";
    context.fillRect(width * (0.09 + (line % 3) * 0.025 * Number(dark)), height * (0.19 + line * 0.05), width * (0.18 + ((line * 5) % 7) * 0.045), height * 0.018);
  }
  context.fillStyle = "#faf9f5";
  context.fillRect(width * 0.68, height * 0.2, width * 0.27, height * 0.5);
  context.fillStyle = PAINT.bank;
  context.fillRect(width * 0.68, height * 0.2, width * 0.27, height * 0.06);
};

/** Papers on cork, next to the restroom. */
export const noticeBoard = (resolved: boolean): Draw => (context, width, height) => {
  context.fillStyle = PAINT.woodDark;
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#c9a878";
  context.fillRect(height * 0.035, height * 0.035, width - height * 0.07, height * 0.93);
  const papers: readonly (readonly [left: number, top: number, wide: number, high: number, lean: number, paper: string, lines: readonly Line[]])[] = [
    [0.05, 0.1, 0.27, 0.42, -0.02, PAINT.paper, [{ text: "Fire drill", size: 0.19, at: 0.25 }, { text: "The date is a surprise.", size: 0.12, at: 0.52, weight: 400 }, { text: "It is Thursday.", size: 0.12, at: 0.73, weight: 400 }]],
    [0.37, 0.08, 0.26, 0.36, 0.03, PAINT.noteYellow, resolved ? [
      { text: "Resolved.", size: 0.2, at: 0.26, font: HAND },
      { text: "Please stop bringing me", size: 0.13, at: 0.56, font: HAND },
      { text: "blue mugs.", size: 0.13, at: 0.78, font: HAND },
    ] : [{ text: "LOST: a blue mug", size: 0.17, at: 0.28, font: HAND }, { text: "FOUND: a blue mug", size: 0.17, at: 0.54, font: HAND }, { text: "Please talk to each other.", size: 0.12, at: 0.8, font: HAND, weight: 400 }]],
    [0.68, 0.12, 0.27, 0.48, 0.01, PAINT.paper, [{ text: "Potluck", size: 0.19, at: 0.2, font: HAND, color: "#2c5a4e" }, { text: "Label your dish with a name,", size: 0.095, at: 0.42, weight: 400 }, { text: "a date, and what it is.", size: 0.095, at: 0.56, weight: 400 }, { text: "We are not doing that again.", size: 0.095, at: 0.8, weight: 400 }]],
    [0.09, 0.59, 0.25, 0.32, 0.03, PAINT.noteGreen, [{ text: "Chess club, 12:15", size: 0.17, at: 0.36, font: HAND }, { text: "Looking for a second member.", size: 0.12, at: 0.68, font: HAND, weight: 400 }]],
    [0.4, 0.52, 0.23, 0.38, -0.03, PAINT.paper, [{ text: "Password tip", size: 0.15, at: 0.26 }, { text: "Do not write it", size: 0.13, at: 0.52, weight: 400 }, { text: "on this board.", size: 0.13, at: 0.72, weight: 400 }]],
    [0.7, 0.67, 0.22, 0.25, -0.02, PAINT.notePink, [{ text: "Whoever took the pins:", size: 0.17, at: 0.36, font: HAND, weight: 400 }, { text: "we noticed.", size: 0.17, at: 0.68, font: HAND, weight: 400 }]],
  ];
  for (const [left, top, wide, high, lean, paper, lines] of papers) {
    context.save();
    context.translate(left * width, top * height);
    context.rotate(lean);
    lettering(paper, "#39424a", lines)(context, wide * width, high * height);
    context.fillStyle = "#a4402f";
    context.beginPath();
    context.arc((wide * width) / 2, high * height * 0.07, height * 0.014, 0, 7);
    context.fill();
    context.restore();
  }
};

const plateSigns: Sign[] = CUBICLES.filter(c=>c.owner!=="player").map(({ owner, x, front, faces }) => ({
  x: x - 1.0, y: PARTITION.height - 0.2, z: front - faces * (PARTITION.thickness / 2 + 0.012), width: 0.62, height: 0.17, turn: faces === -1 ? 0 : Math.PI, pixels: 420, draw: plate(owner),
}));

const restroomDoor = 10.6;

const SIGNS: readonly Sign[] = [
  ...plateSigns,

  { x: 5, y: 2.65, z: 11.99, width: 1.6, height: 0.3, turn: Math.PI, draw: lettering(PAINT.bank, "#f4efe0", [{ text: "Coffee", size: 0.66, at: 0.52 }]) },
  { x: restroomDoor, y: 2.45, z: 11.99, width: 1.1, height: 0.24, turn: Math.PI, draw: lettering(PAINT.bank, "#f4efe0", [{ text: "Restroom", size: 0.62, at: 0.52 }]) },
  // The notice by the restroom changes when Gwen finds her mug. Belongings draws it.
  { x: ELEVATOR.x, y: 2.55, z: ELEVATOR.z - 0.05, width: 0.42, height: 0.26, turn: Math.PI, draw: lettering("#1d2226", "#f0b25a", [{ text: "4", size: 0.75, at: 0.54 }]) },
  {
    x: 22.0, y: 1.72, z: ELEVATOR.z - 0.045, width: 2.4, height: 0.75, turn: Math.PI,
    draw: lettering(PAINT.bank, "#f4efe0", [{ text: "Third Prairie", size: 0.36, at: 0.27, color: PAINT.wheat }, { text: "Savings Bank", size: 0.25, at: 0.58 }, { text: "Steady since 1911", size: 0.13, at: 0.85, weight: 400 }]),
  },
  {
    x: KITCHEN.machine.x - 0.72, y: 1.38, z: 15.88, width: 0.42, height: 0.32, turn: Math.PI, pixels: 420,
    draw: lettering(PAINT.paper, "#39424a", [{ text: "One scoop per pot.", size: 0.16, at: 0.3, font: HAND }, { text: "Not three. We found", size: 0.13, at: 0.54, font: HAND }, { text: "out why it was three.", size: 0.13, at: 0.74, font: HAND }]),
  },
  {
    x: KITCHEN.fridge.x + 0.02, y: 1.42, z: 15.215, width: 0.3, height: 0.24, turn: Math.PI, pixels: 520,
    draw: lettering(PAINT.noteYellow, "#39424a", [{ text: "Emptied every Friday.", size: 0.15, at: 0.34, font: HAND }, { text: "Yes, this Friday.", size: 0.17, at: 0.64, font: HAND }]),
  },
  {
    x: STALL.x0 + STALL.width * 1.5, y: 1.42, z: STALL.front - 0.032, width: 0.46, height: 0.3, turn: Math.PI, pixels: 420,
    draw: lettering(PAINT.paper, "#a4402f", [{ text: "OUT OF ORDER", size: 0.22, at: 0.36 }, { text: "since October. Ticket is open.", size: 0.12, at: 0.68, weight: 400, color: "#39424a" }]),
  },
  {
    x: PRINTER.x - 0.02, y: 1.056, z: PRINTER.z + 0.05, width: 0.34, height: 0.24, turn: Math.PI / 2, tilt: Math.PI / 2, pixels: 420,
    draw: lettering(PAINT.noteBlue, "#26343c", [{ text: "It is not broken.", size: 0.17, at: 0.36, font: HAND }, { text: "It is out of cyan.", size: 0.17, at: 0.66, font: HAND }]),
  },
];

/** The coworkers' screens glow by themselves, so they are a separate mesh. */
const SCREENS: readonly Sign[] = CUBICLES.filter(({ owner }) => owner !== "player").flatMap(({ owner, x, back, faces }) => {
  const turn = faces === -1 ? 0 : Math.PI;
  const z = back - faces * (PARTITION.thickness / 2 + 0.02 + 0.4 - 0.16);
  return [{ x, y: 1.038, z: z - faces * 0.006, width: 0.55, height: 0.335, turn, tilt: 0.14, pixels: 300, draw: desktop(owner === "marcus" || owner === "sam") }];
});

export interface Printed {
  readonly geometry: BufferGeometry;
  readonly texture: CanvasTexture;
}

const SHEET_WIDTH = 2048;
/** Pixels around each sign. They repeat its edge, because small pictures of the sheet mix neighbors. */
const GAP = 8;

function print(signs: readonly Sign[]): Printed {
  // Puts the signs next to each other, in rows.
  let left = GAP;
  let top = GAP;
  let row = 0;
  const places = signs.map(({ width, height, pixels = 256 }) => {
    const size = { width: Math.ceil(width * pixels), height: Math.ceil(height * pixels) };
    if (left + size.width + GAP > SHEET_WIDTH) {
      left = GAP;
      top += row + 2 * GAP;
      row = 0;
    }
    const place = { left, top, ...size };
    left += size.width + 2 * GAP;
    row = Math.max(row, size.height);
    return place;
  });
  const canvas = document.createElement("canvas");
  canvas.width = SHEET_WIDTH;
  canvas.height = top + row + GAP;
  const context = canvas.getContext("2d")!;

  const positions: number[] = [];
  const spots: number[] = [];
  signs.forEach(({ x, y, z, width, height, turn = 0, tilt = 0, draw }, index) => {
    const place = places[index]!;
    context.save();
    context.translate(place.left, place.top);
    context.beginPath();
    context.rect(0, 0, place.width, place.height);
    context.clip();
    draw(context, place.width, place.height);
    context.restore();
    const { left: x0, top: y0, width: w, height: h } = place;
    context.drawImage(canvas, x0, y0, w, 1, x0, y0 - GAP, w, GAP);
    context.drawImage(canvas, x0, y0 + h - 1, w, 1, x0, y0 + h, w, GAP);
    context.drawImage(canvas, x0, y0, 1, h, x0 - GAP, y0, GAP, h);
    context.drawImage(canvas, x0 + w - 1, y0, 1, h, x0 + w, y0, GAP, h);
    for (const [right, up] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      const across = (right - 0.5) * width;
      const rise = (up - 0.5) * height;
      const back = -rise * Math.sin(tilt);
      positions.push(x + across * Math.cos(turn) + back * Math.sin(turn), y + rise * Math.cos(tilt), z - across * Math.sin(turn) + back * Math.cos(turn));
      spots.push((place.left + right * place.width) / canvas.width, 1 - (place.top + (1 - up) * place.height) / canvas.height);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(spots), 2));
  geometry.computeVertexNormals();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return { geometry, texture };
}

export const printSigns = (): Printed => print(SIGNS);
export const printScreens = (): Printed => print(SCREENS);

/** One picture for a single surface, such as the cover of the notebook. */
export function printOne(width: number, height: number, draw: Draw): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!, width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export const notebookCover: Draw = lettering(PAINT.notebook, "#f1e6cf", [
  { text: "Training notes", size: 0.13, at: 0.3, font: HAND },
  { text: "read me first", size: 0.09, at: 0.46, weight: 400, font: HAND, color: "#e0c08c" },
], "#94524a");

/** On the inside of the first stall's door, at eye level. */
export const stallNotice: Draw = lettering(PAINT.paper, "#39424a", [
  { text: "This room is not for meetings.", size: 0.1, at: 0.2 },
  { text: "Facilities", size: 0.07, at: 0.34, weight: 400 },
  { text: "What about quick ones?", size: 0.105, at: 0.58, font: HAND, color: "#2f6f9f" },
  { text: "Especially quick ones.", size: 0.105, at: 0.8, font: HAND, color: "#a4402f" },
]);

const playersDesktop: Draw = desktop(false);

/** PC-6: few and large shapes, because the player looks at them from far away. */
const blueScreen: Draw = (context, width, height) => {
  context.fillStyle = "#1c46a8";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#e9f0ff";
  [[0.24, 0.5, 0.055], [0.38, 0.7, 0.025], [0.45, 0.62, 0.025], [0.56, 0.4, 0.025], [0.63, 0.34, 0.025], [0.75, 0.66, 0.025]]
    .forEach(([top, long, high]) => context.fillRect(width * 0.12, height * top!, width * long!, height * high!));
};
const darkScreen: Draw = (context, width, height) => {
  context.fillStyle = "#0b0f10";
  context.fillRect(0, 0, width, height);
};
const restart = (done: number): Draw => (context, width, height) => {
  context.fillStyle = "#10181a";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#cfd8d6";
  context.fillRect(width * 0.36, height * 0.3, width * 0.28, height * 0.06);
  context.fillStyle = "#2b3a3c";
  context.fillRect(width * 0.2, height * 0.46, width * 0.6, height * 0.1);
  context.fillStyle = "#d9a441";
  context.fillRect(width * 0.2, height * 0.46, width * 0.6 * Math.max(0.08, done), height * 0.1);
};

/** What the player's monitor shows to someone who is not in front of it. `done`: how much of the restart, from 0 to 1. */
export function playersScreen(computer: ComputerPhase | undefined, done: number): Draw {
  switch (computer) {
    case "blue": return blueScreen;
    case "restarting": return restart(done);
    case "asleep":
    case "off": return darkScreen;
    default: return playersDesktop;
  }
}
