// Scene 4: the elevator. It waits between two floors for as long as the compiler still loads.

import { memo } from "react";
import { FromBehind } from "./figures.tsx";
import { ease, mix, steady } from "./motion.ts";
import { Sheet } from "./Ride.tsx";

/** The story waits here until the compiler is ready. */
export const BETWEEN_FLOORS = 5.6;

const [LEFT, RIGHT, TOP, BOTTOM] = [540, 1060, 210, 770];

const Lobby = memo(function Lobby() {
  return (
    <>
      <rect x={LEFT} y={TOP} width={RIGHT - LEFT} height={BOTTOM - TOP} fill="#f3d9a0" />
      <polygon points="540,770 640,650 960,650 1060,770" fill="#d9b873" />
      <rect x="700" y="380" width="200" height="270" fill="#8fb0b8" />
      <path d="M800 380V650" stroke="#184a4f" strokeWidth="9" />
    </>
  );
});

const Floor = memo(function Floor() {
  return (
    <>
      <rect x={LEFT} y={TOP} width={RIGHT - LEFT} height={BOTTOM - TOP} fill="#d9dfd9" />
      <polygon points="540,210 1060,210 960,330 640,330" fill="#c3cbc6" />
      <polygon points="640,250 960,250 930,284 670,284" fill="#fffbe9" />
      <rect x="640" y="330" width="320" height="180" fill="#bcd3dc" />
      <polygon points="640,470 720,440 820,462 960,430 960,510 640,510" fill="#a3a98c" />
      <path d="M720 330V510M800 330V510M880 330V510" stroke="#f2f3ec" strokeWidth="9" />
      <polygon points="540,770 640,560 960,560 1060,770" fill="#8d9aa0" />
      {/* Cubicles, and the backs of two monitors */}
      <polygon points="540,520 690,508 690,610 540,680" fill="#6f8f94" />
      <polygon points="690,508 706,508 706,604 690,610" fill="#55757a" />
      <polygon points="1060,520 910,508 910,610 1060,680" fill="#7d9ca1" />
      <polygon points="910,508 894,508 894,604 910,610" fill="#55757a" />
      <polygon points="586,470 652,472 652,510 586,516" fill="#33475b" />
      <polygon points="1014,470 948,472 948,510 1014,516" fill="#33475b" />
    </>
  );
});

const Cabin = memo(function Cabin() {
  return (
    <>
      {/* Everything around the door */}
      <path fillRule="evenodd" d={`M0 0H1600V900H0Z M${LEFT} ${TOP}V${BOTTOM}H${RIGHT}V${TOP}Z`} fill="#8f8271" />
      <polygon points="0,0 1600,0 1300,96 300,96" fill="#6f6455" />
      <polygon points="0,0 300,96 300,790 0,900" fill="#7c705f" />
      <polygon points="1600,0 1300,96 1300,790 1600,900" fill="#6a5f50" />
      <polygon points="0,900 300,790 1300,790 1600,900" fill="#4c453c" />
      <path d="M0 560L300 520M1300 520L1600 560" stroke="#c9b88f" strokeWidth="14" />
      <path d={`M${LEFT} ${BOTTOM + 8}V${TOP - 9}H${RIGHT}V${BOTTOM + 8}`} fill="none" stroke="#5b5146" strokeWidth="18" />
      {/* A promise */}
      <polygon points="352,300 494,300 494,486 352,486" fill="#fbf6ea" />
      <polygon points="352,300 494,300 494,328 352,328" fill="#b34430" />
      <text textAnchor="middle" fontSize="15" fontWeight="700" fill="#22303b">
        <tspan x="423" y="354">WE ARE</tspan>
        <tspan x="423" y="374">IMPROVING</tspan>
        <tspan x="423" y="394">THIS ELEVATOR</tspan>
      </text>
      <text textAnchor="middle" fontSize="13" fill="#46535d">
        <tspan x="423" y="424">Thank you for</tspan>
        <tspan x="423" y="440">your patience.</tspan>
        <tspan x="423" y="470">June 2013</tspan>
      </text>
      {/* The buttons */}
      <rect x="1130" y="330" width="100" height="250" fill="#5b5146" />
      <rect x="1138" y="338" width="84" height="234" fill="#b9b2a4" />
    </>
  );
});

/** `waited` is the time that the elevator has stood still between two floors. */
export function Elevator({ time, waited }: { readonly time: number; readonly waited: number }) {
  const isWaiting = waited > 0;
  const isMoving = time > 1.1 && time < 6.4 && !isWaiting;
  const closed = time < 3 ? ease(time, 0.2, 1) : 1 - ease(time, 6.7, 7.7);
  const half = (RIGHT - LEFT) / 2;
  const walk = ease(time, 7.7, 9.4);
  const floor = time < 2.1 ? 1 : time < 3.7 ? 2 : time < 6.4 ? 3 : 4;
  const dim = isWaiting ? 0.1 + 0.06 * (Math.sin(waited * 23) > 0.86 ? 3 : Math.sin(waited * 1.7)) : 0;
  const shake = isMoving ? Math.sin(time * 31) * 1.2 : 0;
  return (
    <Sheet>
      {time < 3 ? <Lobby /> : <Floor />}
      {[-1, 1].map((side) => {
        const inner = 800 + side * (1 - closed) * half;
        const outer = 800 + side * half;
        const x = Math.min(inner, outer);
        return (
          <g key={side}>
            <rect x={x} y={TOP} width={Math.abs(outer - inner)} height={BOTTOM - TOP} fill={side < 0 ? "#b7c0c4" : "#a4aeb3"} />
            <rect x={x} y={TOP} width={Math.abs(outer - inner) * 0.34} height={BOTTOM - TOP} fill={side < 0 ? "#c5cdd0" : "#b1babe"} />
          </g>
        );
      })}
      {closed === 1 && <rect x="797" y={TOP} width="6" height={BOTTOM - TOP} fill="#5a6469" />}
      {/* The light of each floor passes the gap between the doors. */}
      {isMoving && <rect x="796" y={TOP + (time * 520) % 760 - 200} width="8" height="180" fill="#fff0c2" clipPath="inset(0)" />}
      <Cabin />
      {/* Which floor it is */}
      <rect x="690" y="122" width="220" height="58" fill="#22292e" />
      {[1, 2, 3, 4].map((number) => {
        const isOn = number === floor || (isWaiting && number === 4 && Math.sin(waited * 4) > 0);
        return (
          <text key={number} x={724 + (number - 1) * 50} y="163" textAnchor="middle" fontSize="33" fontWeight="700" fill={isOn ? "#ffb347" : "#4d565c"}>{number}</text>
        );
      })}
      {[1, 2, 3, 4].map((number) => (
        <g key={number}>
          <circle cx="1180" cy={544 - (number - 1) * 58} r="21" fill={number === 4 && time < 6.4 ? "#ffd48a" : "#e8e3d6"} stroke="#5b5146" strokeWidth="4" />
          <text x="1180" y={552 - (number - 1) * 58} textAnchor="middle" fontSize="22" fontWeight="700" fill="#22303b">{number}</text>
        </g>
      ))}
      <g transform={`translate(${800 + shake} ${mix(862, 720, walk).toFixed(1)}) scale(${mix(1.62, 0.86, walk).toFixed(3)})`}>
        <FromBehind step={time * 9} pace={walk > 0 ? 1 : 0} />
      </g>
      <rect width="1600" height="900" fill="#171310" opacity={Math.max(0, dim)} />
      <rect width="1600" height="900" fill="#fbf6ea" opacity={steady(time, 8.8, 9.5)} />
    </Sheet>
  );
}
