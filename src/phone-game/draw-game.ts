// Draws one moment of a flight: the city, the pigeon with its bag, and the short effects.

import {
  DANGER, drawBackground, drawCrumb, drawSky, drawStreet, drawSun, drawThings, drawWire, ellipse, FONT, INK, ink, PAPER, shape,
} from "./draw-city.ts";
import { bagValue, FEET, type Flight, PIGEON_X } from "./flight.ts";
import { speedAt, VIEW } from "./world.ts";

type Canvas = CanvasRenderingContext2D;

interface Effect {
  readonly kind: "gain" | "meal" | "feather" | "crumb";
  /** A place in the city, not on the screen. */
  readonly x: number;
  readonly y: number;
  readonly speedX: number;
  readonly speedY: number;
  readonly from: number;
  readonly seconds: number;
  readonly text: string;
}

/** Remembers what happened a moment ago, such as the last flap. It changes nothing in the game. */
export function createEffects() {
  let effects: Effect[] = [];
  let time = 0;
  let flappedAt = -1;
  let landedAt = -1;

  function add(kind: Effect["kind"], flight: Flight, effect: Partial<Effect>): void {
    effects.push({
      kind, x: flight.distance + PIGEON_X, y: flight.y, speedX: 0, speedY: 0, from: time, seconds: 0.8, text: "", ...effect,
    });
  }

  function burst(kind: "feather" | "crumb", flight: Flight, count: number, speed: number): void {
    for (let index = 0; index < count; index++) {
      const angle = (index / count) * 2 * Math.PI + time;
      add(kind, flight, {
        speedX: Math.cos(angle) * speed * (0.6 + (index % 3) * 0.3),
        speedY: Math.sin(angle) * speed * (0.6 + (index % 2) * 0.4),
        seconds: kind === "feather" ? 1.3 : 0.7,
      });
    }
  }

  return {
    time: () => time,
    flappedAt: () => flappedAt,
    landedAt: () => landedAt,
    list: (): readonly Effect[] => effects,
    pass(milliseconds: number): void {
      time += milliseconds / 1000;
      effects = effects.filter((effect) => time - effect.from < effect.seconds);
    },
    /** Compares two moments of a flight and shows what happened between them. */
    see(before: Flight, after: Flight, flapped: boolean): void {
      if (flapped) {
        flappedAt = time;
      }
      if (after.bag > before.bag) {
        add("gain", after, { y: after.y - 14, speedY: -26, text: `+${bagValue(after.bag) - bagValue(before.bag)}` });
      }
      if (after.perched && !before.perched) {
        landedAt = time;
        if (after.score > before.score) {
          add("meal", after, { y: after.y - 24, speedY: -14, seconds: 1.4, text: `+${after.score - before.score}` });
          burst("crumb", { ...after, y: after.y + 4 }, Math.min(14, 4 + before.bag), 42);
        }
      }
      if (after.ending && !before.ending) {
        burst("feather", after, 11, 60);
        burst("crumb", after, Math.min(12, after.bag), 80);
      }
    },
  };
}

export type Effects = ReturnType<typeof createEffects>;

function drawBag(canvas: Canvas, bag: number, swing: number): void {
  const size = Math.min(26, 7 + bag * 1.35);
  canvas.save();
  canvas.translate(2, FEET - 2);
  canvas.rotate(swing);
  canvas.strokeStyle = INK;
  canvas.lineWidth = 1.1;
  canvas.beginPath();
  canvas.moveTo(-2, 0);
  canvas.lineTo(-size * 0.2, 5);
  canvas.moveTo(2, 0);
  canvas.lineTo(size * 0.2, 5);
  canvas.stroke();
  const half = size / 2;
  const bottom = 5 + size * 1.02;
  // The more it holds, the rounder it gets.
  const belly = half + Math.min(4, bag * 0.35);
  canvas.beginPath();
  canvas.moveTo(-half * 0.8, 5);
  for (let tooth = 0; tooth < 4; tooth++) {
    const left = -half * 0.8 + (tooth * half * 1.6) / 4;
    canvas.lineTo(left + half * 0.2, 3.4);
    canvas.lineTo(left + half * 0.4, 5);
  }
  canvas.quadraticCurveTo(belly, bottom * 0.6, half * 0.86, bottom);
  canvas.lineTo(-half * 0.86, bottom);
  canvas.quadraticCurveTo(-belly, bottom * 0.6, -half * 0.8, 5);
  canvas.closePath();
  canvas.lineJoin = "round";
  ink(canvas, "#d8a56a", 1.4);
  // A grease stain
  canvas.fillStyle = "rgb(140 84 30 / 45%)";
  ellipse(canvas, half * 0.15, bottom - size * 0.3, size * 0.2, size * 0.14);
  canvas.fill();
  canvas.restore();
}

interface Pose {
  /** Seconds since the last flap, or a large number. */
  readonly sinceFlap: number;
  readonly sinceLanding: number;
  readonly perched: boolean;
  readonly velocity: number;
  readonly bag: number;
  readonly hurt: boolean;
  readonly time: number;
}

/** The pigeon around the point (0, 0), facing right. */
export function drawPigeon(canvas: Canvas, pose: Pose): void {
  const { perched, velocity, hurt, time } = pose;
  const tilt = perched ? 0 : Math.max(-0.3, Math.min(0.45, velocity / 420));
  // Weight shows: the pigeon sinks into the wire for a moment when it lands.
  const squash = perched ? Math.max(0, 1 - pose.sinceLanding / 0.25) * 0.22 : 0;
  const pecks = perched && pose.sinceLanding < 0.9 ? Math.max(0, Math.sin(pose.sinceLanding * 20)) : 0;

  canvas.save();
  canvas.lineJoin = "round";
  canvas.lineCap = "round";
  if (!perched && !hurt && pose.bag > 0) {
    drawBag(canvas, pose.bag, Math.max(-0.35, Math.min(0.35, velocity / 600)) + Math.sin(time * 5) * 0.05);
  }
  canvas.rotate(hurt ? 2.6 : tilt);
  canvas.translate(0, squash * 9);
  canvas.scale(1 + squash, 1 - squash);

  // Feet
  canvas.strokeStyle = DANGER;
  canvas.lineWidth = 1.7;
  canvas.beginPath();
  for (const x of [-1.5, 3]) {
    if (perched) {
      canvas.moveTo(x, 5);
      canvas.lineTo(x, FEET - 0.8);
      canvas.lineTo(x + 2.6, FEET - 0.8);
    } else {
      canvas.moveTo(x - 1, 6);
      canvas.lineTo(x + 1, FEET);
    }
  }
  canvas.stroke();

  // Tail
  shape(canvas, [[-8, -3], [-19.5, -2.4], [-20, 2.6], [-8, 4.4]]);
  ink(canvas, "#3f4d80");
  canvas.fillStyle = INK;
  shape(canvas, [[-17, -2.4], [-19.5, -2.4], [-20, 2.6], [-17.4, 3]]);
  canvas.fill();

  // Body
  ellipse(canvas, 0, 0, 12, 7.8);
  ink(canvas, "#6478b0", 1.5);
  // The neck shines green and purple.
  shape(canvas, [[4, -5.5], [8, -9.5], [13, -4.5], [10.6, 3], [6.4, 3.8]]);
  canvas.fillStyle = "#2f9c86";
  canvas.fill();
  shape(canvas, [[6.4, 3.8], [5, 0], [11.8, -0.6], [10.6, 3]]);
  canvas.fillStyle = "#a856a0";
  canvas.fill();

  // Head
  canvas.save();
  canvas.translate(10.2 + pecks * 1.5, -7.4 + pecks * 6);
  canvas.rotate(pecks * 0.7);
  shape(canvas, [[4, -1.6], [9.4, 0.8], [4, 2.4]]);
  ink(canvas, INK, 1);
  ellipse(canvas, 0, 0, 5.2, 5);
  ink(canvas, "#4a5a94", 1.4);
  ellipse(canvas, 4.4, -0.7, 1.4, 1);
  canvas.fillStyle = PAPER;
  canvas.fill();
  if (hurt) {
    canvas.strokeStyle = PAPER;
    canvas.lineWidth = 1.1;
    canvas.beginPath();
    canvas.moveTo(-0.4, -2.4);
    canvas.lineTo(2.6, 0.6);
    canvas.moveTo(2.6, -2.4);
    canvas.lineTo(-0.4, 0.6);
    canvas.stroke();
  } else {
    ellipse(canvas, 1.2, -0.9, 2);
    canvas.fillStyle = "#f58b3c";
    canvas.fill();
    ellipse(canvas, 1.6, -0.9, 0.95);
    canvas.fillStyle = INK;
    canvas.fill();
  }
  canvas.restore();

  // It is on its way to work, so it wears a tie.
  const flutter = perched ? 0 : Math.sin(time * 14) * 1.4 - 1.5;
  shape(canvas, [[9.6, -1.4], [12.4, -1], [12.6 + flutter, 6], [10.4 + flutter, 8.6], [8.6 + flutter, 5.6]]);
  ink(canvas, DANGER, 1);

  // The wing goes down with a flap and comes back up.
  const beat = pose.sinceFlap < 0.3 ? Math.cos((pose.sinceFlap / 0.3) * Math.PI) : -1;
  const lift = perched || hurt ? 0.12 : pose.sinceFlap < 0.3 ? -beat * 0.95 : 0.95 - Math.min(0.55, (pose.sinceFlap - 0.3) * 1.2);
  canvas.translate(3, -3);
  canvas.scale(1, perched || hurt ? 1 : -lift);
  shape(canvas, [[2, 0], [-3, 6], [-10, 11.5], [-16, 12.5], [-13, 6.5], [-9, 0.6]]);
  if (perched || hurt) {
    canvas.beginPath();
    canvas.ellipse(-4.6, 2.6, 8.6, 4.6, 0.12, 0, 2 * Math.PI);
  }
  ink(canvas, "#b9c4e2", 1.4);
  canvas.strokeStyle = INK;
  canvas.lineWidth = 1.6;
  canvas.beginPath();
  if (perched || hurt) {
    canvas.moveTo(-7, -0.6);
    canvas.lineTo(-8.4, 5.6);
    canvas.moveTo(-10, 0);
    canvas.lineTo(-11, 4.8);
  } else {
    canvas.moveTo(-6.4, 1.6);
    canvas.lineTo(-8.8, 9.4);
    canvas.moveTo(-9.8, 2);
    canvas.lineTo(-12.4, 10.4);
  }
  canvas.stroke();
  canvas.restore();
}

function drawEffects(canvas: Canvas, effects: Effects, distance: number): void {
  const time = effects.time();
  for (const effect of effects.list()) {
    const age = time - effect.from;
    const x = effect.x - distance + effect.speedX * age;
    const y = effect.y + effect.speedY * age + (effect.kind === "crumb" ? 160 * age * age : 0);
    canvas.globalAlpha = Math.min(1, (effect.seconds - age) * 4);
    if (effect.kind === "feather") {
      canvas.save();
      canvas.translate(x + Math.sin(age * 6 + effect.speedX) * 5, y + 18 * age);
      canvas.rotate(age * 3 + effect.speedX);
      ellipse(canvas, 0, 0, 4.6, 1.7);
      ink(canvas, effect.speedX > 0 ? "#b9c4e2" : "#6478b0", 0.9);
      canvas.restore();
    } else if (effect.kind === "crumb") {
      drawCrumb(canvas, x, y, 0, 0.42);
    } else {
      const meal = effect.kind === "meal";
      canvas.font = `700 ${meal ? 22 : 13}px ${FONT}`;
      canvas.textAlign = "center";
      canvas.textBaseline = "middle";
      canvas.lineJoin = "round";
      canvas.lineWidth = meal ? 5 : 3.4;
      canvas.strokeStyle = INK;
      canvas.strokeText(effect.text, x, y);
      canvas.fillStyle = meal ? "#ffd267" : PAPER;
      canvas.fillText(effect.text, x, y);
    }
    canvas.globalAlpha = 1;
  }
}

/** Points at the next wire until the player has landed on one. */
function drawHint(canvas: Canvas, flight: Flight, distance: number, time: number): void {
  const wire = flight.wires.find((each) => each.stop === flight.stop + 1);
  if (!wire) {
    return;
  }
  const x = Math.min(VIEW.width - 66, wire.x + wire.width / 2 - distance);
  const y = wire.y - 48 + Math.sin(time * 5) * 2.5;
  const text = "Land here";
  canvas.font = `700 13px ${FONT}`;
  const width = canvas.measureText(text).width + 18;
  canvas.beginPath();
  canvas.roundRect(x - width / 2, y - 11, width, 22, 11);
  canvas.moveTo(x - 6, y + 11);
  canvas.lineTo(x, y + 20);
  canvas.lineTo(x + 6, y + 11);
  canvas.fillStyle = INK;
  canvas.fill();
  canvas.fillStyle = "#ffd267";
  canvas.textAlign = "center";
  canvas.textBaseline = "middle";
  canvas.fillText(text, x, y + 0.5);
}

export interface Scene {
  readonly flight: Flight;
  /** Seconds since the flight's last step. */
  readonly ahead: number;
  readonly effects: Effects;
  readonly showHint: boolean;
}

/** Keeps the finished sky, because it has thousands of dots. */
export function createPainter(element: HTMLCanvasElement) {
  const canvas = element.getContext("2d")!;
  const sky = document.createElement("canvas");

  return {
    /** Fits the drawing to the size on the screen. */
    resize(width: number, height: number): void {
      element.width = sky.width = Math.max(1, Math.round(width));
      element.height = sky.height = Math.max(1, Math.round(height));
      const skyCanvas = sky.getContext("2d")!;
      skyCanvas.scale(sky.width / VIEW.width, sky.height / VIEW.height);
      drawSky(skyCanvas);
    },

    draw({ flight, ahead, effects, showHint }: Scene): void {
      const time = effects.time();
      const distance = flight.distance + speedAt(flight.distance) * ahead;
      const y = flight.y + flight.velocity * ahead;

      canvas.setTransform(1, 0, 0, 1, 0, 0);
      canvas.drawImage(sky, 0, 0);
      canvas.setTransform(element.width / VIEW.width, 0, 0, element.height / VIEW.height, 0, 0);
      drawSun(canvas, distance);
      drawBackground(canvas, distance);
      for (const wire of flight.wires) {
        if (wire.x - distance < VIEW.width + 30) {
          drawWire(canvas, wire, distance + PIGEON_X, distance, time);
        }
      }
      drawStreet(canvas, distance, time);
      drawThings(canvas, flight.crumbs, flight.hazards, distance, time);

      canvas.save();
      canvas.translate(PIGEON_X, y);
      drawPigeon(canvas, {
        sinceFlap: effects.flappedAt() < 0 ? 9 : time - effects.flappedAt(),
        sinceLanding: effects.landedAt() < 0 ? 9 : time - effects.landedAt(),
        perched: flight.perched,
        velocity: flight.velocity,
        bag: flight.bag,
        hurt: flight.ending !== null,
        time,
      });
      canvas.restore();
      drawEffects(canvas, effects, distance);
      if (showHint) {
        drawHint(canvas, flight, distance, time);
      }
    },
  };
}
