// Scene 3: entering the building.

import { memo } from "react";
import { FromBehind, Walker } from "./figures.tsx";
import { ease, mix, type Point } from "./motion.ts";
import { Sheet } from "./Ride.tsx";

const Facade = memo(function Facade() {
  return (
    <>
      <rect width="1600" height="900" fill="#e4d6b4" />
      <polygon points="0,0 1600,0 1600,96 0,96" fill="#c9b88f" />
      <polygon points="0,96 1600,96 1600,116 0,116" fill="#a99970" />
      {[70, 330, 1090, 1350].map((x) => (
        <g key={x}>
          <rect x={x} y="250" width="180" height="330" fill="#a99970" />
          <rect x={x + 12} y="262" width="156" height="306" fill="#506a78" />
          <polygon points={`${x + 12},262 ${x + 112},262 ${x + 42},568 ${x + 12},568`} fill="#68848f" />
          <path d={`M${x + 90} 262V568M${x + 12} 400H${x + 168}`} stroke="#c9b88f" strokeWidth="8" />
          <rect x={x - 12} y="580" width="204" height="20" fill="#c9b88f" />
        </g>
      ))}
      {/* Columns */}
      {[556, 962].map((x) => (
        <g key={x}>
          <rect x={x} y="230" width="50" height="490" fill="#f2e8cf" />
          <rect x={x + 50} y="230" width="32" height="490" fill="#c9b88f" />
          <rect x={x - 14} y="206" width="112" height="26" fill="#f2e8cf" />
          <rect x={x - 14} y="706" width="112" height="22" fill="#d8caa4" />
        </g>
      ))}
      {/* The sign */}
      <rect x="470" y="126" width="660" height="82" fill="#246369" />
      <polygon points="470,208 1130,208 1118,220 482,220" fill="#184a4f" />
      <text x="800" y="170" textAnchor="middle" fontSize="35" fontWeight="700" letterSpacing="3" fill="#fbf6ea">THIRD PRAIRIE SAVINGS BANK</text>
      <text x="800" y="196" textAnchor="middle" fontSize="16" letterSpacing="4" fill="#cfe3e2">CAREFUL SINCE 1921</text>
      {/* The hall behind the door */}
      <rect x="656" y="300" width="288" height="420" fill="#8d7c55" />
      <rect x="668" y="312" width="264" height="408" fill="#f3d9a0" />
      <polygon points="668,720 740,600 860,600 932,720" fill="#d9b873" />
      <rect x="740" y="430" width="120" height="170" fill="#e9c988" />
      <rect x="756" y="470" width="42" height="130" fill="#97a3a9" />
      <rect x="802" y="470" width="42" height="130" fill="#7f8c93" />
      <polygon points="786,396 814,396 818,408 782,408" fill="#fff6dc" />
      {/* Steps and the sidewalk */}
      <polygon points="600,720 1000,720 1030,748 570,748" fill="#d8caa4" />
      <rect x="570" y="748" width="460" height="16" fill="#a99970" />
      <rect y="764" width="1600" height="136" fill="#c5bdaa" />
      <rect y="764" width="1600" height="10" fill="#a69f8e" />
      <path d="M260 774L170 900M620 774L590 900M980 774L1010 900M1340 774L1430 900" stroke="#b2aa97" strokeWidth="4" />
      {/* Two plants that nobody waters */}
      {[500, 1100].map((x) => (
        <g key={x}>
          <polygon points={`${x - 34},764 ${x - 42},700 ${x + 42},700 ${x + 34},764`} fill="#8f4d36" />
          <polygon points={`${x - 30},700 ${x - 40},640 ${x - 8},664 ${x},612 ${x + 12},662 ${x + 40},634 ${x + 30},700`} fill="#a08a45" />
        </g>
      ))}
    </>
  );
});

/** One glass leaf of the door. `open` swings it towards the viewer. */
function Leaf({ side, open, shake, label = false }: { readonly side: -1 | 1; readonly open: number; readonly shake: number; readonly label?: boolean }) {
  const hinge = 800 + side * 132;
  const edge = hinge - side * mix(130, 34, open) + shake;
  const drop = 26 * open;
  const at = (part: number, y: number): string => {
    const lean = drop * part * (y < 500 ? -1 : 1);
    return `${(hinge + (edge - hinge) * part).toFixed(1)},${(y + lean).toFixed(1)}`;
  };
  return (
    <>
      <polygon points={`${at(0, 312)} ${at(1, 312)} ${at(1, 720)} ${at(0, 720)}`} fill="#8fb0b8" fillOpacity="0.62" stroke="#184a4f" strokeWidth="11" strokeLinejoin="miter" />
      <polygon points={`${at(0.2, 330)} ${at(0.62, 330)} ${at(0.3, 690)} ${at(0.12, 690)}`} fill="#fff" fillOpacity="0.2" />
      <polygon points={`${at(0.86, 500)} ${at(0.95, 500)} ${at(0.95, 610)} ${at(0.86, 610)}`} fill="#e3c06a" />
      {label && (
        <g opacity={1 - open}>
          <rect x={808 + shake} y="352" width="84" height="36" fill="#fbf6ea" />
          <text x={850 + shake} y="379" textAnchor="middle" fontSize="25" fontWeight="700" fill="#b34430">PULL</text>
        </g>
      )}
    </>
  );
}

export function Entrance({ time }: { readonly time: number }) {
  const walk = ease(time, 0, 2.7);
  const person = mix(-90, 800, walk);
  const isPushing = time > 3 && time < 4.5;
  const shake = isPushing ? Math.sin(time * 38) * 3.5 * Math.max(0, Math.sin((time - 3) * Math.PI / 0.5)) : 0;
  const open = ease(time, 5.4, 6.2);
  const inside = ease(time, 6.3, 7.9);
  const hand: Point | undefined = time < 2.9 ? undefined
    : isPushing ? [34 + shake, -216]
    : time > 5.1 && time < 6.6 ? [mix(24, 72, open), -186]
    : undefined;
  return (
    <Sheet>
      <Facade />
      {inside > 0 && (
        <g transform={`translate(${mix(842, 832, inside)} ${mix(790, 640, inside).toFixed(1)}) scale(${mix(1.12, 0.62, inside).toFixed(3)})`}>
          <FromBehind step={time * 9} pace={1} />
        </g>
      )}
      <Leaf side={-1} open={0} shake={0} />
      <Leaf side={1} open={open} shake={shake} label />
      {time < 2.7 && (
        <g transform={`translate(${person.toFixed(1)} 836) scale(1.12)`}><Walker step={person / 32} /></g>
      )}
      {time >= 2.7 && inside === 0 && (
        <g transform={`translate(${mix(800, 842, Math.max(0.3 * ease(time, 2.7, 3), ease(time, 5.9, 6.3)))} ${mix(836, 790, ease(time, 2.7, 3)).toFixed(1)}) scale(1.12)`}>
          <FromBehind reach={hand} />
        </g>
      )}
    </Sheet>
  );
}
