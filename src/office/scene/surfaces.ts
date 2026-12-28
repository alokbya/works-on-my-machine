// The floor and the ceiling as pictures, drawn once when the scene loads: carpet, tiles, and the soft shadow around
// everything that stands on the floor.

import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { BLOCKS, BOARD, FLOOR, KITCHEN } from "../layout.ts";

const PIXELS_PER_METER = 64;

function canvas(width: number, height: number): CanvasRenderingContext2D {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return element.getContext("2d")!;
}

function asTexture(context: CanvasRenderingContext2D): CanvasTexture {
  const texture = new CanvasTexture(context.canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function floorTexture(): CanvasTexture {
  const m = PIXELS_PER_METER;
  const draw = canvas(FLOOR.width * m, FLOOR.depth * m);
  const tiles = (x0: number, x1: number, z0: number, z1: number, size: number, one: string, other: string) => {
    for (let column = 0; column * size < x1 - x0; column++) {
      for (let row = 0; row * size < z1 - z0; row++) {
        draw.fillStyle = (column + row) % 2 ? one : other;
        draw.fillRect((x0 + column * size) * m, (z0 + row * size) * m, Math.min(size, x1 - x0 - column * size) * m + 1, Math.min(size, z1 - z0 - row * size) * m + 1);
      }
    }
  };
  tiles(0, FLOOR.width, 0, FLOOR.depth, 0.6, "#707b7f", "#6b767b");
  tiles(KITCHEN.x0, KITCHEN.x1, 12.07, FLOOR.depth, 0.5, "#c9c0ab", "#b7ad97");
  tiles(KITCHEN.x1, 15.2, 12.07, FLOOR.depth, 0.3, "#aebbb8", "#c1ccc8");

  // The window loop is a lighter strip of carpet, so that the way is easy to see.
  draw.strokeStyle = "#7f8c8d";
  draw.lineWidth = 1.5 * m;
  draw.strokeRect(1.2 * m, 1.2 * m, 21.6 * m, 9.75 * m);
  draw.strokeStyle = "#5d8375";
  draw.lineWidth = 0.05 * m;
  draw.strokeRect(0.42 * m, 0.42 * m, 23.16 * m, 11.31 * m);
  draw.strokeRect(1.98 * m, 1.98 * m, 20.04 * m, 8.19 * m);

  // The rug in the standup area
  const rug = (radius: number, paint: string) => {
    draw.fillStyle = paint;
    draw.beginPath();
    draw.arc(BOARD.x * m, 6.1 * m, radius * m, 0, 2 * Math.PI);
    draw.fill();
  };
  rug(2.55, "#2c5a4e");
  rug(2.4, "#d8ad55");
  rug(2.33, "#35685a");

  // Soft shadows. Only the shadow of each shape lands on the picture, because the shape itself is far outside it.
  const far = 10_000;
  draw.shadowColor = "rgba(20, 22, 28, 0.55)";
  draw.shadowOffsetX = far;
  draw.fillStyle = "#000";
  for (const blur of [10, 34]) {
    draw.shadowBlur = blur;
    for (const { x0, x1, z0, z1 } of BLOCKS) {
      draw.fillRect(x0 * m - far, z0 * m, (x1 - x0) * m, (z1 - z0) * m);
    }
  }
  return asTexture(draw);
}

export function ceilingTexture(): CanvasTexture {
  const size = 128;
  const draw = canvas(size, size);
  draw.fillStyle = "#dcdad2";
  draw.fillRect(0, 0, size, size);
  draw.fillStyle = "#c9c7be";
  for (let dot = 0; dot < 90; dot++) {
    draw.fillRect((dot * 47) % size, (dot * 83) % size, 2, 2);
  }
  draw.strokeStyle = "#b9b7ae";
  draw.lineWidth = 4;
  draw.strokeRect(0, 0, size, size);
  const texture = asTexture(draw);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(FLOOR.width / 0.6, FLOOR.depth / 0.6);
  return texture;
}

/** A soft, round spot. The color is red, green and blue. */
function spotTexture(color: string, strength: number): CanvasTexture {
  const draw = canvas(64, 64);
  const gradient = draw.createRadialGradient(32, 32, 4, 32, 32, 32);
  gradient.addColorStop(0, `rgba(${color}, ${strength})`);
  gradient.addColorStop(1, `rgba(${color}, 0)`);
  draw.fillStyle = gradient;
  draw.fillRect(0, 0, 64, 64);
  return asTexture(draw);
}

/** A round, soft shadow for a person's feet. */
export const footShadowTexture = (): CanvasTexture => spotTexture("15, 17, 22", 0.55);

/** One puff of steam. */
export const steamTexture = (): CanvasTexture => spotTexture("255, 255, 255", 1);
