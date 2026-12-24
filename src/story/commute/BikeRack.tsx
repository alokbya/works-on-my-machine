// Scene 2: locking the bike.

import { memo } from "react";
import { Bike, Walker } from "./figures.tsx";
import { ease, mix, type Point, points, steady } from "./motion.ts";
import { Sheet } from "./Ride.tsx";

const GROUND = 768;
const SPOT = 860;

const Yard = memo(function Yard() {
  return (
    <>
      <rect width="1600" height="900" fill="#b4664a" />
      {/* The bank's side wall */}
      <polygon points="0,0 1600,0 1600,70 0,110" fill="#9a5139" />
      {Array.from({ length: 28 }, (_, index) => (
        <rect key={index} x={(index * 337) % 1560} y={150 + (index * 131) % 380} width="58" height="18" fill={index % 2 ? "#a65a40" : "#c0755a"} />
      ))}
      {[210, 620, 1030].map((x) => (
        <g key={x}>
          <rect x={x - 14} y="166" width="228" height="248" fill="#e2d2ad" />
          <polygon points={`${x},180 ${x + 200},180 ${x + 200},400 ${x},400`} fill="#55707e" />
          <polygon points={`${x},180 ${x + 130},180 ${x + 30},400 ${x},400`} fill="#6d8a98" />
          <path d={`M${x + 100} 180V400M${x} 290H${x + 200}`} stroke="#e2d2ad" strokeWidth="9" />
          <rect x={x - 26} y="414" width="252" height="18" fill="#c4b28a" />
        </g>
      ))}
      <rect y="560" width="1600" height="60" fill="#8a4934" />
      <rect y="620" width="1600" height="280" fill="#c5bdaa" />
      <polygon points="0,620 1600,620 1600,640 0,640" fill="#a69f8e" />
      <path d="M200 640L80 900M560 640L500 900M920 640L920 900M1280 640L1340 900M1600 640L1760 900" stroke="#b2aa97" strokeWidth="4" />
      {/* The good spot has a roof */}
      <polygon points="1210,452 1600,416 1600,444 1210,482" fill="#33475b" />
      <polygon points="1210,482 1600,444 1600,456 1210,496" fill="#263645" />
      <rect x="1232" y="484" width="12" height="276" fill="#263645" />
    </>
  );
});

const Hoop = ({ x }: { readonly x: number }) => (
  <path d={`M${x - 34} ${GROUND - 6}V${GROUND - 128}L${x - 20} ${GROUND - 146}H${x + 20}L${x + 34} ${GROUND - 128}V${GROUND - 6}`} fill="none" stroke="#7d8890" strokeWidth="11" strokeLinejoin="bevel" />
);

function Click({ at: [x, y], time, from }: { readonly at: Point; readonly time: number; readonly from: number }) {
  const part = steady(time, from, from + 0.45);
  if (part === 0 || part === 1) {
    return null;
  }
  const [inner, outer] = [mix(16, 34, part), mix(26, 58, part)];
  return (
    <g stroke="#fff6dc" strokeWidth="6" opacity={1 - part * part}>
      {[0, 60, 120, 180, 240, 300].map((degrees) => {
        const [cos, sin] = [Math.cos(degrees * Math.PI / 180), Math.sin(degrees * Math.PI / 180)];
        return <path key={degrees} d={`M${x + inner * cos} ${y + inner * sin}L${x + outer * cos} ${y + outer * sin}`} />;
      })}
    </g>
  );
}

const CHAIN: readonly Point[] = [
  [SPOT + 34, GROUND - 100], [SPOT + 62, GROUND - 122], [SPOT + 92, GROUND - 112], [SPOT + 120, GROUND - 84],
  [SPOT + 104, GROUND - 48], [SPOT + 70, GROUND - 40], [SPOT + 40, GROUND - 62], [SPOT + 34, GROUND - 98],
];

export function BikeRack({ time }: { readonly time: number }) {
  const arrive = ease(time, 0, 2.1);
  const leave = ease(time, 6, 8.4);
  const bike = mix(-300, SPOT, arrive);
  const firstLock = ease(time, 2.2, 3);
  const chain = ease(time, 3.8, 5);
  const pull = time > 5.4 && time < 6 ? Math.sin((time - 5.4) * 42) * 5 : 0;

  // The player stands behind the bike, then beside it for the second lock, and then walks into the building.
  const person = mix(bike - 172, SPOT - 40, ease(time, 3.2, 3.8)) + leave * 900;
  const isWalking = time < 2.1 || (time > 3.2 && time < 3.8) || time > 6;
  const saddle: Point = [bike - 48 - person, -170];
  const lock: Point = [mix(person + 40, SPOT - 34, firstLock), GROUND - mix(170, 116, firstLock)];
  const hand: Point | undefined = time < 2.2 ? saddle
    : time < 3.2 ? [lock[0] - person, lock[1] - GROUND + 6]
    : time > 3.8 && time < 5.2 ? [mix(74, 96, Math.sin(time * 9) / 2 + 0.5), -96]
    : time > 5.2 && time < 6 ? [bike + 66 - person + pull, -170]
    : undefined;
  return (
    <Sheet>
      <Yard />
      <Hoop x={1390} />
      <g transform={`translate(1400 ${GROUND - 8})`}><Bike color="#c43d4b" /></g>
      <Hoop x={560} />
      <g transform={`translate(566 ${GROUND - 12}) scale(-1 1)`}><Bike color="#d99b3d" /></g>
      <Hoop x={SPOT} />
      <g transform={`translate(${(bike + pull).toFixed(1)} ${GROUND})`}><Bike turn={bike * 1.05} /></g>
      {time > 2.2 && (
        <g transform={`translate(${lock[0].toFixed(1)} ${lock[1].toFixed(1)}) rotate(${mix(40, 0, firstLock).toFixed(1)})`}>
          <path d="M-15 26V-10L-8 -22H8L15 -10V26" fill="none" stroke="#2c3842" strokeWidth="9" />
          <rect x="-24" y="22" width="48" height="16" fill="#e08a2e" />
        </g>
      )}
      <polyline points={points(...CHAIN)} fill="none" stroke="#22292e" strokeWidth="13" strokeLinejoin="bevel" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - chain} />
      <polyline points={points(...CHAIN)} fill="none" stroke="#8fa0ab" strokeWidth="5" pathLength="1" strokeDasharray={`${chain} 1`} />
      {chain === 1 && <rect x={SPOT + 18} y={GROUND - 118} width="30" height="30" fill="#e08a2e" />}
      <g transform={`translate(${person.toFixed(1)} ${GROUND + 26})`}>
        <Walker step={person / 29} pace={isWalking ? 1 : 0} hand={hand} />
      </g>
      <Click at={[SPOT - 34, GROUND - 100]} time={time} from={3} />
      <Click at={[SPOT + 33, GROUND - 103]} time={time} from={5} />
    </Sheet>
  );
}
