// Draws the city: sky, houses, street, wires, crumbs and everything that is in the way.
// The look is a print in few flat inks: whatever the pigeon can touch has a dark outline, and the background has none.

import { type Hazard, type HazardKind, hazardPosition, type Point, STREET, VIEW, type Wire, wireHeight } from "./world.ts";

export const INK = "#2b2140";
export const PAPER = "#fdf0d8";
export const DANGER = "#e2473f";
const FAR = "#b795bb";
const NEAR = "#7f6298";
const ROAD = "#3a2d58";
const WINDOW = "#fbd9a5";
export const FONT = '"Bahnschrift", "DIN Alternate", "Avenir Next Condensed", "Roboto Condensed", "Arial Narrow", sans-serif';

type Canvas = CanvasRenderingContext2D;

/** A number from 0 to 1 that is always the same for the same place, such as the height of house 12. */
function fixed(place: number, what: number): number {
  const value = Math.sin(place * 127.1 + what * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Fills the current path and draws its outline. */
export function ink(canvas: Canvas, color: string, width = 1.4): void {
  canvas.fillStyle = color;
  canvas.fill();
  canvas.strokeStyle = INK;
  canvas.lineWidth = width;
  canvas.stroke();
}

export function shape(canvas: Canvas, points: readonly (readonly [number, number])[]): void {
  canvas.beginPath();
  for (const [x, y] of points) {
    canvas.lineTo(x, y);
  }
  canvas.closePath();
}

function box(canvas: Canvas, x: number, y: number, width: number, height: number, radius = 0): void {
  canvas.beginPath();
  canvas.roundRect(x, y, width, height, radius);
}

export function ellipse(canvas: Canvas, x: number, y: number, width: number, height = width): void {
  canvas.beginPath();
  canvas.ellipse(x, y, width, height, 0, 0, 2 * Math.PI);
}

/** The sky never changes, so it is drawn once for each size of the screen. */
export function drawSky(canvas: Canvas): void {
  const bands = [
    { from: 0, color: "#a893cc" },
    { from: 62, color: "#cda3c6" },
    { from: 118, color: "#efb6b0" },
    { from: 168, color: "#fbd3a0" },
  ];
  for (const { from, color } of bands) {
    canvas.fillStyle = color;
    canvas.fillRect(0, from, VIEW.width, VIEW.height);
  }
  // Printed dots that grow until they fill the next band.
  const gap = 5;
  for (const { from, color } of bands.slice(1)) {
    canvas.fillStyle = color;
    canvas.beginPath();
    for (let row = 1; row <= 7; row++) {
      const y = from - row * gap * 0.86;
      const radius = 3 * (1 - row / 8);
      for (let x = (row % 2) * (gap / 2); x < VIEW.width + gap; x += gap) {
        canvas.moveTo(x + radius, y);
        canvas.arc(x, y, radius, 0, 2 * Math.PI);
      }
    }
    canvas.fill();
  }
}

/** The sun comes up while the pigeon flies to work. */
export function drawSun(canvas: Canvas, distance: number): void {
  const y = 118 - Math.min(74, distance / 130);
  canvas.fillStyle = "#fff0c4";
  ellipse(canvas, 356, y, 30);
  canvas.fill();
  canvas.strokeStyle = "#fff0c4";
  canvas.lineWidth = 1.2;
  ellipse(canvas, 356, y, 36);
  canvas.stroke();
}

function drawHouses(canvas: Canvas, moved: number, near: boolean): void {
  const wide = near ? 58 : 44;
  const first = Math.floor(moved / wide);
  for (let place = first; place * wide - moved < VIEW.width; place++) {
    const seed = place + (near ? 0 : 5000);
    const x = place * wide - moved;
    const height = near ? 34 + fixed(seed, 1) * 58 : 74 + fixed(seed, 1) * 74;
    const width = wide - (fixed(seed, 2) > 0.6 ? 8 : -0.5);
    const top = STREET - height;
    canvas.fillStyle = near ? NEAR : FAR;
    canvas.fillRect(x, top, width, height);

    const roof = Math.floor(fixed(seed, 3) * 5);
    if (roof === 0) { // a water tank
      canvas.fillRect(x + 12, top - 15, 15, 11);
      shape(canvas, [[x + 10.5, top - 15], [x + 19.5, top - 21], [x + 28.5, top - 15]]);
      canvas.fill();
      canvas.fillRect(x + 13.5, top - 5, 2, 5);
      canvas.fillRect(x + 23.5, top - 5, 2, 5);
    } else if (roof === 1) { // an aerial
      canvas.fillRect(x + 20, top - 22, 1.4, 22);
      canvas.fillRect(x + 14, top - 18, 13, 1.2);
      canvas.fillRect(x + 16, top - 13, 9, 1.2);
    } else if (roof === 2) { // a gable
      shape(canvas, [[x, top], [x + width / 2, top - 14], [x + width, top]]);
      canvas.fill();
    } else if (roof === 3) { // chimneys
      canvas.fillRect(x + 7, top - 9, 6, 9);
      canvas.fillRect(x + 16, top - 6, 6, 6);
    }

    const columns = near ? 4 : 5;
    const step = (width - 8) / columns;
    for (let floor = 0; floor * 12 < height - 16; floor++) {
      for (let column = 0; column < columns; column++) {
        const lit = fixed(seed * 31 + floor, column + 7);
        if (lit > (near ? 0.62 : 0.72)) {
          canvas.fillStyle = lit > 0.86 ? WINDOW : near ? "#9a7cae" : "#c9a9c6";
          canvas.fillRect(x + 4 + column * step + step * 0.2, top + 7 + floor * 12, step * 0.6, near ? 6 : 5);
        }
      }
    }
  }
}

export function drawBackground(canvas: Canvas, distance: number): void {
  drawHouses(canvas, distance * 0.12, false);
  drawHouses(canvas, distance * 0.35, true);
}

const CAR_COLORS = ["#4f8f94", "#c98a5a", "#8a78b5", "#d9c7a4", "#5b6ea3"];

/** Cars, nose to tail. Their roofs are where the pigeon must not go. */
export function drawStreet(canvas: Canvas, distance: number, time: number): void {
  canvas.fillStyle = ROAD;
  canvas.fillRect(0, STREET + 8, VIEW.width, VIEW.height - STREET);
  const moved = distance + time * 9;
  const wide = 47;
  for (let place = Math.floor(moved / wide) - 1; place * wide - moved < VIEW.width; place++) {
    const x = place * wide - moved + fixed(place, 1) * 5;
    const color = CAR_COLORS[Math.floor(fixed(place, 2) * CAR_COLORS.length)]!;
    const van = fixed(place, 3) > 0.7;
    canvas.beginPath();
    if (van) {
      canvas.moveTo(x, STREET + 24);
      canvas.lineTo(x, STREET + 9);
      canvas.lineTo(x + 7, STREET - 1);
      canvas.lineTo(x + 40, STREET - 1);
      canvas.lineTo(x + 40, STREET + 24);
    } else {
      canvas.moveTo(x, STREET + 24);
      canvas.lineTo(x, STREET + 13);
      canvas.lineTo(x + 8, STREET + 10);
      canvas.lineTo(x + 14, STREET);
      canvas.lineTo(x + 31, STREET);
      canvas.lineTo(x + 37, STREET + 10);
      canvas.lineTo(x + 42, STREET + 12);
      canvas.lineTo(x + 42, STREET + 24);
    }
    canvas.closePath();
    ink(canvas, color);
    canvas.fillStyle = "#e9dcf0";
    if (van) {
      shape(canvas, [[x + 3.5, STREET + 9], [x + 8.5, STREET + 2], [x + 14, STREET + 2], [x + 14, STREET + 9]]);
    } else {
      shape(canvas, [[x + 11, STREET + 10], [x + 15.5, STREET + 2.5], [x + 29.5, STREET + 2.5], [x + 33.5, STREET + 10]]);
    }
    canvas.fill();
    canvas.fillStyle = INK;
    if (!van) {
      canvas.fillRect(x + 21.5, STREET + 2, 1.6, 8);
    }
    ellipse(canvas, x + 9, STREET + 24, 4.6);
    canvas.fill();
    ellipse(canvas, x + 32, STREET + 24, 4.6);
    canvas.fill();
    canvas.fillStyle = "#fff0c4";
    canvas.fillRect(x, STREET + 14, 2.4, 3);
  }
}

/** The names of the stops. After the last one they start again. */
const STOP_NAMES = [
  "Home", "Mill Street", "Fish Market", "Old Bakery", "Court House", "North Bridge", "Dry Cleaner", "Bus Depot",
  "City Library", "Dentist", "Tax Office", "Car Wash", "Museum", "Bank", "Stadium", "Photo Shop",
] as const;

export const stopName = (stop: number): string => STOP_NAMES[stop % STOP_NAMES.length]!;

/** `pigeonX` is where the player's pigeon is in the city. */
export function drawWire(canvas: Canvas, wire: Wire, pigeonX: number, distance: number, time: number): void {
  const left = wire.x - distance;
  const right = left + wire.width;
  for (const x of [left, right]) {
    box(canvas, x - 1.8, wire.y - 10, 3.6, VIEW.height - wire.y, 1);
    canvas.fillStyle = "#5a4675";
    canvas.fill();
    box(canvas, x - 8, wire.y - 6, 16, 2.6, 1);
    canvas.fill();
  }
  // A low wire below the one that carries.
  canvas.strokeStyle = "#5a4675";
  canvas.lineWidth = 0.9;
  canvas.beginPath();
  canvas.moveTo(left, wire.y + 8);
  canvas.quadraticCurveTo((left + right) / 2, wire.y + 26, right, wire.y + 8);
  canvas.stroke();

  canvas.beginPath();
  for (let along = 0; along <= 16; along++) {
    const x = wire.x + (wire.width * along) / 16;
    canvas.lineTo(x - distance, wireHeight(wire, x));
  }
  canvas.strokeStyle = INK;
  canvas.lineWidth = 2.6;
  canvas.stroke();

  // The sign of the stop.
  const name = stopName(wire.stop);
  canvas.font = `600 8.5px ${FONT}`;
  const width = canvas.measureText(name).width + 10;
  box(canvas, left + 3, wire.y + 28, width, 13, 2);
  ink(canvas, PAPER, 1.2);
  canvas.fillStyle = INK;
  canvas.textAlign = "left";
  canvas.textBaseline = "middle";
  canvas.fillText(name, left + 8, wire.y + 35);

  // Someone already waits here, which shows that a pigeon can sit on a wire.
  const ends = wire.stop % 2 === 0 ? [right - 13] : [right - 13, left + 13];
  for (const x of ends) {
    const pole = x > left + 20 ? right : left;
    // It hops onto its pole to make room when the player's pigeon comes close.
    const room = Math.min(1, Math.max(0, (46 - Math.abs(pigeonX - distance - x)) / 24));
    const y = wireHeight(wire, x + distance);
    const hop = Math.sin(room * Math.PI) * 9;
    drawWaitingPigeon(canvas, x + (pole - x) * room, y + (wire.y - 10 - y) * room - hop, wire.stop + (pole === left ? 1 : 0), time);
  }
}

function drawWaitingPigeon(canvas: Canvas, x: number, y: number, who: number, time: number): void {
  const looksUp = Math.sin(time * 0.9 + who * 2) > 0.75 ? -1.5 : 0;
  canvas.save();
  canvas.translate(x, y);
  shape(canvas, [[4, -8], [10, 2], [6.5, 3], [1, -4]]);
  ink(canvas, "#8f86a8", 1.1);
  ellipse(canvas, 0, -8, 6, 7.5);
  ink(canvas, "#a49bbd", 1.1);
  ellipse(canvas, -3, -16.5 + looksUp, 3.6);
  ink(canvas, "#8f86a8", 1.1);
  shape(canvas, [[-6, -17 + looksUp], [-9.6, -15.6 + looksUp], [-6, -14.8 + looksUp]]);
  canvas.fillStyle = INK;
  canvas.fill();
  ellipse(canvas, -3.8, -17.2 + looksUp, 0.8);
  canvas.fill();
  if (who % 3 === 1) { // reads the morning paper
    shape(canvas, [[-13, -13], [-6.5, -11.5], [-6.5, -3.5], [-13, -5]]);
    ink(canvas, PAPER, 1);
    canvas.fillRect(-11.6, -10.6, 3.8, 0.8);
    canvas.fillRect(-11.6, -8.6, 3.8, 0.8);
  }
  canvas.restore();
}

export function drawCrumb(canvas: Canvas, x: number, y: number, time: number, size = 1): void {
  canvas.save();
  canvas.translate(x, y + Math.sin(time * 3 + x * 0.05) * 1.2);
  canvas.scale(size, size);
  shape(canvas, [[-6.5, -1], [-3.5, -5.5], [2, -6], [6.5, -2], [5, 4], [-1, 6], [-6, 4]]);
  canvas.lineJoin = "round";
  ink(canvas, "#f3a433", 1.6);
  canvas.fillStyle = "#ffdf9a";
  shape(canvas, [[-3.6, -1.6], [-1.5, -3.8], [2, -3.8], [3.6, -1.6], [0, -0.4]]);
  canvas.fill();
  canvas.fillStyle = "#b86d1f";
  canvas.fillRect(-2.4, 1.6, 1.6, 1.4);
  canvas.fillRect(2, 0.6, 1.6, 1.4);
  canvas.restore();
}

const drawHazard: Readonly<Record<HazardKind, (canvas: Canvas, age: number, time: number) => void>> = {
  truck(canvas, _age, time) {
    canvas.translate(0, Math.sin(time * 22) * 0.3);
    canvas.lineJoin = "round";
    // The load
    box(canvas, -21, -30, 66, 52, 2);
    ink(canvas, PAPER, 1.8);
    canvas.fillStyle = DANGER;
    for (let x = -14; x < 44; x += 14) {
      shape(canvas, [[x, -29], [x + 6, -29], [x + 1, -22], [x - 5, -22]]);
      canvas.fill();
    }
    canvas.fillRect(-20, 11, 64, 4);
    canvas.fillStyle = INK;
    canvas.font = `700 11px ${FONT}`;
    canvas.textAlign = "center";
    canvas.textBaseline = "middle";
    canvas.fillText("MOVING", 12, -10.5);
    canvas.font = `600 6.5px ${FONT}`;
    canvas.fillText("AND STORAGE", 12, 0);
    // The cab
    shape(canvas, [[-22, 23], [-22, -13], [-33, -13], [-39, 3], [-44, 6], [-44, 23]]);
    ink(canvas, DANGER, 1.8);
    shape(canvas, [[-25, 2], [-25, -9], [-31, -9], [-35.5, 2]]);
    ink(canvas, "#e9dcf0", 1.1);
    canvas.fillStyle = "#fff0c4";
    canvas.fillRect(-45, 10, 3, 5);
    for (const x of [-32, 9, 30]) {
      ellipse(canvas, x, 25, 7);
      ink(canvas, INK);
      ellipse(canvas, x, 25, 2.6);
      canvas.fillStyle = PAPER;
      canvas.fill();
    }
  },

  drone(canvas, age, time) {
    canvas.rotate(Math.cos(age * 1.7) * 0.06);
    // The parcel
    canvas.strokeStyle = INK;
    canvas.lineWidth = 1;
    canvas.beginPath();
    canvas.moveTo(-5, 4);
    canvas.lineTo(-5, 9);
    canvas.moveTo(5, 4);
    canvas.lineTo(5, 9);
    canvas.stroke();
    box(canvas, -7.5, 8, 15, 10, 1);
    ink(canvas, "#d8a56a", 1.2);
    canvas.fillStyle = PAPER;
    canvas.fillRect(-1.2, 8.6, 2.4, 8.8);
    // Arms, body and rotors
    canvas.strokeStyle = INK;
    canvas.lineWidth = 2.4;
    canvas.beginPath();
    canvas.moveTo(-16, -5);
    canvas.lineTo(16, -5);
    canvas.stroke();
    box(canvas, -10, -6, 20, 11, 4);
    ink(canvas, DANGER, 1.6);
    ellipse(canvas, -4, -0.6, 2.2);
    ink(canvas, "#fff0c4", 1);
    const spin = Math.abs(Math.sin(time * 40));
    for (const x of [-16, 16]) {
      canvas.fillStyle = INK;
      canvas.fillRect(x - 1, -9, 2, 5);
      canvas.fillStyle = "rgb(43 33 64 / 55%)";
      ellipse(canvas, x, -9.5, 4 + 6 * spin, 1.3);
      canvas.fill();
    }
  },

  goose(canvas, age) {
    const wing = Math.sin(age * 9);
    // It flies to the left, against the traffic.
    canvas.lineJoin = "round";
    shape(canvas, [[12, -3], [22, -6], [20, 1], [11, 4]]);
    ink(canvas, "#d8cfc0", 1.3);
    ellipse(canvas, 3, 0, 13, 6.6);
    ink(canvas, "#f7f0e2", 1.5);
    canvas.beginPath();
    canvas.moveTo(-6, 3);
    canvas.quadraticCurveTo(-14, 1, -21, -1.5);
    canvas.lineTo(-20, -5.5);
    canvas.quadraticCurveTo(-13, -5, -5, -3.6);
    ink(canvas, "#f7f0e2", 1.3);
    ellipse(canvas, -22.5, -4, 4.4, 3.8);
    ink(canvas, "#f7f0e2", 1.3);
    // An open beak, because it has something to say.
    shape(canvas, [[-26, -5.6], [-33.5, -6.6], [-26.4, -3.6]]);
    ink(canvas, DANGER, 1.1);
    shape(canvas, [[-26.2, -3.4], [-32, -0.8], [-25, -1.4]]);
    ink(canvas, DANGER, 1.1);
    canvas.beginPath();
    canvas.moveTo(-25, -7.2);
    canvas.lineTo(-21.4, -5.6);
    canvas.strokeStyle = INK;
    canvas.lineWidth = 1.3;
    canvas.stroke();
    ellipse(canvas, -23, -4.6, 0.9);
    canvas.fillStyle = INK;
    canvas.fill();
    shape(canvas, [[-3, -2], [10, -2], [15, -2 - wing * 17], [7, -4 - wing * 15]]);
    ink(canvas, "#d8cfc0", 1.4);
  },

  umbrella(canvas, age) {
    // The wind turned it inside out.
    canvas.rotate(-0.5 + Math.sin(age * 1.3) * 0.35);
    canvas.lineJoin = "round";
    canvas.strokeStyle = INK;
    canvas.lineWidth = 2;
    canvas.beginPath();
    canvas.moveTo(0, -4);
    canvas.lineTo(0, 17);
    canvas.arc(-3, 17, 3, 0, Math.PI);
    canvas.stroke();
    shape(canvas, [[0, 3], [-17, -11], [-10, -10.5], [-6, -14], [0, -10], [6, -14], [10, -10.5], [17, -11]]);
    ink(canvas, DANGER, 1.6);
    canvas.lineWidth = 1;
    canvas.beginPath();
    canvas.moveTo(0, 3);
    canvas.lineTo(-6, -14);
    canvas.moveTo(0, 3);
    canvas.lineTo(6, -14);
    canvas.stroke();
    for (const x of [-17, 17]) {
      ellipse(canvas, x, -11, 1.2);
      canvas.fillStyle = INK;
      canvas.fill();
    }
  },
};

export function drawThings(canvas: Canvas, crumbs: readonly Point[], hazards: readonly Hazard[], distance: number, time: number): void {
  for (const crumb of crumbs) {
    if (crumb.x - distance < VIEW.width + 20) {
      drawCrumb(canvas, crumb.x - distance, crumb.y, time);
    }
  }
  for (const hazard of hazards) {
    const { x, y } = hazardPosition(hazard);
    if (x - distance < VIEW.width + 60) {
      canvas.save();
      canvas.translate(x - distance, y);
      drawHazard[hazard.kind](canvas, hazard.age, time);
      canvas.restore();
    }
  }
}
