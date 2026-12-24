// Scene 1: the bike ride.

import { memo, type ReactNode } from "react";
import { Rider } from "./figures.tsx";
import styles from "./Commute.module.css";

/** Every scene is drawn on a sheet of 1600 by 900. It covers the view, so the edges may be cut off. */
export function Sheet({ children }: { readonly children: ReactNode }) {
  return (
    <svg className={styles.sheet} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {children}
    </svg>
  );
}

/** The width of one piece of landscape. It repeats. */
const TILE = 2000;

function Passing({ distance, children }: { readonly distance: number; readonly children: ReactNode }) {
  return (
    <g transform={`translate(${(-(distance % TILE)).toFixed(1)} 0)`}>
      {children}
      <g transform={`translate(${TILE} 0)`}>{children}</g>
    </g>
  );
}

const Sky = memo(function Sky() {
  return (
    <>
      <defs>
        <linearGradient id="morning-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#86aec4" />
          <stop offset="0.55" stopColor="#cfd6cf" />
          <stop offset="0.85" stopColor="#f6dcb4" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#morning-sky)" />
      <polygon points="1210,330 1250,346 1266,386 1250,426 1210,442 1170,426 1154,386 1170,346" fill="#fdf0cf" />
    </>
  );
});

const Clouds = memo(function Clouds() {
  return (
    <>
      <polygon points="120,190 190,150 300,142 390,168 470,196 300,214" fill="#e9ebe4" />
      <polygon points="120,190 300,186 470,196 300,214" fill="#c9d2d3" />
      <polygon points="820,120 910,84 1040,92 1130,128 980,148" fill="#e9ebe4" />
      <polygon points="820,120 980,118 1130,128 980,148" fill="#c9d2d3" />
      <polygon points="1500,232 1580,204 1690,208 1760,238 1620,254" fill="#e9ebe4" />
      <polygon points="1500,232 1620,226 1760,238 1620,254" fill="#c9d2d3" />
    </>
  );
});

const Hills = memo(function Hills() {
  return (
    <>
      <polygon points="0,560 180,506 420,540 700,492 960,536 1240,500 1520,544 1780,508 2000,560 2000,700 0,700" fill="#b9b294" />
      <polygon points="0,600 260,556 560,592 860,552 1200,594 1540,556 1800,590 2000,600 2000,720 0,720" fill="#a39a76" />
      {[90, 330, 610, 900, 1130, 1420, 1700, 1880].map((x, index) => (
        <g key={x} transform={`translate(${x} ${[532, 536, 524, 536, 526, 536, 528, 542][index]})`}>
          <rect width="34" height={[70, 46, 92, 56, 78, 40, 64, 50][index]} y={-[52, 28, 74, 38, 60, 22, 46, 32][index]!} fill="#a2b0b4" />
          <rect x="34" width="16" height={[70, 46, 92, 56, 78, 40, 64, 50][index]} y={-[52, 28, 74, 38, 60, 22, 46, 32][index]!} fill="#8d9ca2" />
        </g>
      ))}
    </>
  );
});

interface House {
  readonly x: number;
  readonly width: number;
  readonly height: number;
  readonly front: string;
  readonly side: string;
  readonly roof: string;
  readonly gable?: boolean;
}

const HOUSES: readonly House[] = [
  { x: 40, width: 220, height: 210, front: "#c47a56", side: "#9d5c3f", roof: "#6d5a52" },
  { x: 330, width: 170, height: 150, front: "#e4d3af", side: "#c1ad85", roof: "#7c5344", gable: true },
  { x: 570, width: 260, height: 270, front: "#8aa0a9", side: "#6c828c", roof: "#55666e" },
  { x: 900, width: 180, height: 160, front: "#d9a35c", side: "#b48141", roof: "#5f4a42", gable: true },
  { x: 1130, width: 250, height: 230, front: "#b4664a", side: "#8f4d36", roof: "#5e4d47" },
  { x: 1450, width: 170, height: 150, front: "#a9b592", side: "#8a9673", roof: "#6d4d40", gable: true },
  { x: 1680, width: 230, height: 190, front: "#dccaa6", side: "#b9a67f", roof: "#776155" },
];

const Street = memo(function Street() {
  return (
    <>
      {HOUSES.map(({ x, width, height, front, side, roof, gable }) => {
        const top = 650 - height;
        const columns = Math.floor(width / 56);
        const rows = Math.floor(height / 74);
        const gap = width / columns;
        return (
          <g key={x}>
            <polygon points={`${x},650 ${x},${top} ${x + width},${top} ${x + width},650`} fill={front} />
            <polygon points={`${x + width},650 ${x + width},${top} ${x + width + 44},${top - 20} ${x + width + 44},650`} fill={side} />
            {gable
              ? (
                <>
                  <polygon points={`${x - 12},${top} ${x + width / 2},${top - 78} ${x + width + 8},${top}`} fill={roof} />
                  <polygon points={`${x + width / 2},${top - 78} ${x + width / 2 + 46},${top - 92} ${x + width + 54},${top - 20} ${x + width + 8},${top}`} fill="#4e3a33" />
                </>
              )
              : <polygon points={`${x},${top} ${x + 44},${top - 20} ${x + width + 44},${top - 20} ${x + width},${top}`} fill={roof} />}
            {Array.from({ length: rows * columns }, (_, index) => {
              const [column, row] = [index % columns, Math.floor(index / columns)];
              const isLit = (x + index * 7) % 5 === 0;
              return (
                <rect
                  key={index}
                  x={x + gap * column + gap / 2 - 14}
                  y={top + 24 + row * 70}
                  width="28"
                  height="38"
                  fill={isLit ? "#ffe0a1" : "#4f626e"}
                />
              );
            })}
          </g>
        );
      })}
    </>
  );
});

const TREES: readonly (readonly [x: number, size: number, light: string, dark: string])[] = [
  [280, 1, "#cf7a35", "#a95a24"],
  [540, 0.8, "#d99b3d", "#b37a28"],
  [860, 1.1, "#b9592f", "#944322"],
  [1100, 0.85, "#d99b3d", "#b37a28"],
  [1420, 1, "#cf7a35", "#a95a24"],
  [1660, 0.9, "#b9592f", "#944322"],
  [1940, 1.05, "#d99b3d", "#b37a28"],
];

const Trees = memo(function Trees() {
  return (
    <>
      {TREES.map(([x, size, light, dark]) => (
        <g key={x} transform={`translate(${x} 676) scale(${size})`}>
          <polygon points="-7,0 -5,-90 5,-90 8,0" fill="#5d4636" />
          <polygon points="-54,-92 -36,-150 0,-176 8,-120 2,-78 -30,-74" fill={light} />
          <polygon points="0,-176 40,-146 54,-96 30,-74 2,-78 8,-120" fill={dark} />
        </g>
      ))}
    </>
  );
});

const Road = memo(function Road() {
  return (
    <>
      {Array.from({ length: 10 }, (_, index) => (
        <g key={index} transform={`translate(${index * 200} 0)`}>
          <path d="M0 676L-16 706" stroke="#a69f8e" strokeWidth="3" />
          <path d="M100 676L84 706" stroke="#a69f8e" strokeWidth="3" />
          <polygon points="20,836 130,836 120,848 6,848" fill="#e9dfc4" />
        </g>
      ))}
    </>
  );
});

/** Things close to the camera, which pass quickly. */
const Front = memo(function Front() {
  return (
    <>
      <polygon points="300,900 306,240 322,240 328,900" fill="#2b3740" />
      <polygon points="306,240 380,226 380,240 322,256" fill="#2b3740" />
      <polygon points="350,240 398,232 404,248 346,256" fill="#ffe9b8" />
      <polygon points="1240,900 1262,852 1290,880 1312,838 1340,884 1362,860 1384,900" fill="#8d7f45" />
      <polygon points="1312,838 1340,884 1362,860 1384,900 1320,900" fill="#746837" />
    </>
  );
});

const LEAVES = [[90, 300, 0], [420, 470, 1.4], [760, 380, 2.6], [1100, 520, 0.7], [1400, 330, 3.3], [1720, 440, 1.9]] as const;

function Leaves({ time }: { readonly time: number }) {
  return (
    <>
      {LEAVES.map(([x, y, start], index) => (
        <polygon
          key={index}
          points="-9,0 0,-6 10,0 0,7"
          fill={index % 2 ? "#cf7a35" : "#e0ab4d"}
          transform={`translate(${((x - time * 330) % 1800 + 1800) % 1800 - 100} ${y + 46 * Math.sin(time * 2.1 + start)}) rotate(${(time * 260 + start * 90) % 360})`}
        />
      ))}
    </>
  );
}

function Landscape({ time }: { readonly time: number }) {
  return (
    <>
      <Sky />
      <Passing distance={time * 9}><Clouds /></Passing>
      <Passing distance={time * 24}><Hills /></Passing>
      <rect y="640" width="1600" height="40" fill="#97925f" />
      <Passing distance={time * 95}><Street /></Passing>
      <rect y="650" width="1600" height="26" fill="#8f8a58" />
      <Passing distance={time * 170}><Trees /></Passing>
      <rect y="676" width="1600" height="30" fill="#c5bdaa" />
      <rect y="706" width="1600" height="12" fill="#968f7f" />
      <rect y="718" width="1600" height="182" fill="#4d565c" />
      <rect y="718" width="1600" height="16" fill="#434b51" />
      <Passing distance={time * 330}><Road /></Passing>
    </>
  );
}

export function Ride({ time }: { readonly time: number }) {
  const crank = time * 4.6;
  return (
    <Sheet>
      <Landscape time={time} />
      <ellipse cx="882" cy="806" rx="150" ry="10" fill="#3b4348" />
      <g transform={`translate(880 ${(804 + 1.6 * Math.sin(crank * 2)).toFixed(1)})`}><Rider crank={crank} /></g>
      <Leaves time={time} />
      <Passing distance={time * 620 + 900}><Front /></Passing>
    </Sheet>
  );
}

/** The same street without the player, behind the score. */
export const Morning = memo(function Morning() {
  return <Sheet><Landscape time={6} /></Sheet>;
});
