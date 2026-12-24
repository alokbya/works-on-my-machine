// The player and the bike, built from flat blocks. The player wears a helmet and a scarf: who that is, the player
// decides later, in the email signature.

import { memo } from "react";
import { joint, type Point, points } from "./motion.ts";

export const COAT = "#d8573c";
export const COAT_SHADE = "#b34430";
const TROUSERS = "#33475b";
const TROUSERS_SHADE = "#263645";
const BAG = "#e3c06a";
const BAG_SHADE = "#c39d44";
const SHOE = "#1d252c";
const GLOVE = "#22303b";
const HELMET = "#f4f0e4";
const HELMET_SHADE = "#cfc8b4";
const SCARF = "#2f7f86";
const SCARF_SHADE = "#246369";

interface LimbProps {
  readonly from: Point;
  readonly to: Point;
  readonly start: number;
  readonly end: number;
  readonly fill: string;
}

/** A straight block that gets narrower. */
function Limb({ from: [x1, y1], to: [x2, y2], start, end, fill }: LimbProps) {
  const length = Math.hypot(x2 - x1, y2 - y1) || 1;
  const [nx, ny] = [-(y2 - y1) / length, (x2 - x1) / length];
  return (
    <polygon
      fill={fill}
      points={points(
        [x1 + nx * start / 2, y1 + ny * start / 2],
        [x2 + nx * end / 2, y2 + ny * end / 2],
        [x2 - nx * end / 2, y2 - ny * end / 2],
        [x1 - nx * start / 2, y1 - ny * start / 2],
      )}
    />
  );
}

/** Covers the gap that a bent knee or elbow leaves. */
function Joint({ at: [x, y], size, fill }: { readonly at: Point; readonly size: number; readonly fill: string }) {
  const cut = size * 0.42;
  return (
    <polygon
      fill={fill}
      points={points([x - size, y - cut], [x - cut, y - size], [x + cut, y - size], [x + size, y - cut], [x + size, y + cut], [x + cut, y + size], [x - cut, y + size], [x - size, y + cut])}
    />
  );
}

function Leg({ hip, foot, far = false }: { readonly hip: Point; readonly foot: Point; readonly far?: boolean }) {
  const knee = joint(hip, foot, 76, 74, -1);
  const fill = far ? TROUSERS_SHADE : TROUSERS;
  const [x, y] = foot;
  return (
    <>
      <Limb from={knee} to={foot} start={21} end={15} fill={far ? TROUSERS_SHADE : "#2c3e50"} />
      <Limb from={hip} to={knee} start={32} end={22} fill={fill} />
      <Joint at={knee} size={11} fill={fill} />
      <polygon points={points([x - 12, y - 9], [x + 10, y - 9], [x + 24, y + 4], [x - 12, y + 4])} fill={SHOE} />
    </>
  );
}

function Arm({ shoulder, hand, far = false }: { readonly shoulder: Point; readonly hand: Point; readonly far?: boolean }) {
  const elbow = joint(shoulder, hand, 54, 52, 1);
  const [x, y] = hand;
  return (
    <>
      <Limb from={shoulder} to={elbow} start={24} end={20} fill={far ? "#96382a" : COAT_SHADE} />
      <Joint at={elbow} size={10} fill={far ? "#96382a" : COAT_SHADE} />
      <Limb from={elbow} to={hand} start={20} end={15} fill={far ? "#96382a" : "#c44d35"} />
      <polygon points={points([x - 9, y - 9], [x + 9, y - 8], [x + 9, y + 8], [x - 8, y + 9])} fill={GLOVE} />
    </>
  );
}

/** Seen from the side, looking to the right. The origin is the bottom of the neck. */
const Head = memo(function Head() {
  return (
    <>
      <polygon points="-8,-10 26,-12 32,-34 24,-46 -6,-44 -12,-26" fill="#4a3a33" />
      <polygon points="12,-34 33,-34 32,-24 12,-24" fill="#1d252c" />
      <polygon points="-14,4 -12,-20 30,-20 34,-4 22,8" fill={SCARF} />
      <polygon points="10,-20 30,-20 34,-4 22,8 8,6" fill={SCARF_SHADE} />
      <polygon points="-16,0 -34,14 -46,8 -36,22 -18,14 -8,4" fill={SCARF_SHADE} />
      <polygon points="-18,-34 -14,-56 6,-66 28,-60 40,-42 36,-36" fill={HELMET} />
      <polygon points="6,-66 28,-60 40,-42 36,-36 10,-36" fill={HELMET_SHADE} />
    </>
  );
});

// The bike. The origin is on the ground between the wheels.

const REAR: Point = [-94, -58];
const FRONT: Point = [98, -58];
const PEDALS: Point = [-6, -62];
const WHEEL = Array.from({ length: 14 }, (_, index): Point => {
  const angle = index * 2 * Math.PI / 14;
  return [54 * Math.cos(angle), 54 * Math.sin(angle)];
});

function Wheel({ at: [x, y], turn }: { readonly at: Point; readonly turn: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn.toFixed(1)})`}>
      <path d="M-52 0H52M0 -52V52M-37 -37L37 37M-37 37L37 -37" stroke="#9aa4aa" strokeWidth="2" />
      <polygon points={points(...WHEEL)} fill="none" stroke="#22292e" strokeWidth="8" strokeLinejoin="round" />
    </g>
  );
}

interface BikeProps {
  /** How far the wheels have turned, in degrees. */
  readonly turn?: number;
  readonly color?: string;
}

export function Bike({ turn = 0, color = "#246369" }: BikeProps) {
  return (
    <>
      <Wheel at={REAR} turn={turn} />
      <Wheel at={FRONT} turn={turn} />
      <path d="M-94 -58L-6 -62L70 -142L-38 -148Z M-94 -58L-38 -148 M-6 -62L-42 -160" fill="none" stroke={color} strokeWidth="9" strokeLinejoin="bevel" />
      <path d="M98 -58L68 -156L66 -178" fill="none" stroke={color} strokeWidth="9" strokeLinejoin="bevel" />
      <path d="M62 -178L88 -184" stroke="#22292e" strokeWidth="9" />
      <polygon points="-68,-170 -26,-168 -30,-158 -58,-160" fill="#22292e" />
      <polygon points="-20,-68 -6,-78 8,-68 8,-56 -6,-48 -20,-56" fill="#6a757c" />
    </>
  );
}

/** On the bike, seen from the side. `crank` is the angle of the pedals. */
export function Rider({ crank }: { readonly crank: number }) {
  const hip: Point = [-44, -180];
  const pedal = (angle: number): Point => [PEDALS[0] + 26 * Math.cos(angle), PEDALS[1] + 26 * Math.sin(angle) - 4];
  return (
    <>
      <Leg hip={hip} foot={pedal(crank + Math.PI)} far />
      <Bike turn={crank * 130} />
      <Arm shoulder={[20, -262]} hand={[84, -188]} far />
      <polygon points="-70,-186 -44,-252 -14,-280 26,-276 32,-250 -18,-168 -52,-166" fill={COAT} />
      <polygon points="26,-276 32,-250 -18,-168 -52,-166 -30,-196" fill={COAT_SHADE} />
      <polygon points="-92,-222 -66,-272 -34,-296 -10,-282 -46,-250 -66,-204" fill={BAG} />
      <polygon points="-92,-222 -66,-204 -46,-250 -10,-282 -22,-262 -52,-196 -76,-194" fill={BAG_SHADE} />
      <g transform="translate(22 -278) rotate(8)"><Head /></g>
      <path d={`M${PEDALS[0]} ${PEDALS[1]}L${pedal(crank)[0]} ${pedal(crank)[1] + 4}`} stroke="#6a757c" strokeWidth="6" />
      <Leg hip={hip} foot={pedal(crank)} />
      <Arm shoulder={[10, -258]} hand={[78, -186]} />
    </>
  );
}

interface WalkerProps {
  /** The angle of the step. */
  readonly step: number;
  /** 0 stands still, 1 walks. */
  readonly pace?: number;
  /** Where the near hand is, if it holds something. */
  readonly hand?: Point | undefined;
}

/** On foot, seen from the side. The origin is on the ground below the body. */
export function Walker({ step, pace = 1, hand }: WalkerProps) {
  const foot = (angle: number): Point => [46 * Math.cos(angle) * pace, -4 - 18 * Math.max(0, -Math.sin(angle)) * pace];
  const swing = (angle: number): Point => [6 + 34 * Math.cos(angle) * pace, -142 - 8 * Math.abs(Math.cos(angle)) * pace];
  const bob = 3 * Math.abs(Math.sin(step)) * pace;
  return (
    <g transform={`translate(0 ${(-bob).toFixed(1)})`}>
      <Arm shoulder={[4, -234]} hand={swing(step)} far />
      <Leg hip={[0, -146]} foot={foot(step + Math.PI)} far />
      <Leg hip={[0, -146]} foot={foot(step)} />
      <polygon points="-24,-136 -26,-240 0,-252 24,-242 22,-136" fill={COAT} />
      <polygon points="0,-252 24,-242 22,-136 2,-136" fill={COAT_SHADE} />
      <polygon points="-56,-164 -58,-226 -46,-242 -22,-240 -22,-158" fill={BAG} />
      <polygon points="-56,-164 -57,-190 -22,-190 -22,-158" fill={BAG_SHADE} />
      <g transform="translate(0 -246)"><Head /></g>
      <Arm shoulder={[0, -232]} hand={hand ?? swing(step + Math.PI)} />
    </g>
  );
}

/** Seen from behind. The origin is on the ground between the feet. */
export function FromBehind({ step = 0, pace = 0, reach }: { readonly step?: number; readonly pace?: number; readonly reach?: Point | undefined }) {
  const lift = (angle: number) => 16 * Math.max(0, Math.sin(angle)) * pace;
  const [left, right] = [lift(step), lift(step + Math.PI)];
  return (
    <>
      <polygon points={points([-32, -140], [-2, -140], [-6, -8 - left], [-28, -8 - left])} fill={TROUSERS} />
      <polygon points={points([2, -140], [32, -140], [28, -8 - right], [6, -8 - right])} fill={TROUSERS_SHADE} />
      <polygon points={points([-32, -14 - left], [-4, -14 - left], [-4, -left], [-34, -left])} fill={SHOE} />
      <polygon points={points([4, -14 - right], [32, -14 - right], [34, -right], [4, -right])} fill={SHOE} />
      <Limb from={[-40, -232]} to={[-48, -150]} start={24} end={18} fill={COAT} />
      {reach
        ? <Arm shoulder={[40, -232]} hand={reach} />
        : <Limb from={[40, -232]} to={[48, -150]} start={24} end={18} fill={COAT_SHADE} />}
      <polygon points="-42,-134 -48,-238 -20,-254 0,-254 0,-134" fill={COAT} />
      <polygon points="42,-134 48,-238 20,-254 0,-254 0,-134" fill={COAT_SHADE} />
      <polygon points="-30,-148 -34,-226 -22,-240 0,-240 0,-148" fill={BAG} />
      <polygon points="30,-148 34,-226 22,-240 0,-240 0,-148" fill={BAG_SHADE} />
      <polygon points="-20,-166 20,-166 20,-190 -20,-190" fill="#a88433" />
      <polygon points="-24,-252 -22,-272 22,-272 24,-252 0,-246" fill={SCARF} />
      <polygon points="0,-246 24,-252 22,-272 0,-272" fill={SCARF_SHADE} />
      <polygon points="-26,-270 -28,-298 -16,-318 0,-322 0,-268" fill={HELMET} />
      <polygon points="26,-270 28,-298 16,-318 0,-322 0,-268" fill={HELMET_SHADE} />
      <path d="M-12 -310L-14 -284M12 -310L14 -284" stroke="#8d8772" strokeWidth="5" />
    </>
  );
}
