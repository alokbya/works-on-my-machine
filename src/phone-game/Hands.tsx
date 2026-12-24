// The player's hands around the phone, drawn in the phone's own measures: the phone is 1000 wide and 510 high.

import type { Ref } from "react";
import styles from "./PhoneGame.module.css";

const VIEW_BOX = "-220 -60 1440 900";
const SKIN = "#b07a58";
const SHADE = "#8d5c40";
const LIGHT = "#c79070";

/** Everything is drawn as the right hand. The left hand is its mirror image. */
const mirrored = "translate(1000 0) scale(-1 1)";

function Palm() {
  return (
    <>
      {/* Fingers around the back of the phone */}
      <path d="M940 172 C1000 150 1048 164 1054 204 C1058 232 1040 246 1018 250 Z" fill={SHADE} />
      <path d="M930 246 C1020 218 1076 240 1082 286 C1086 318 1064 334 1036 336 Z" fill={SKIN} />
      <path d="M930 328 C1030 304 1092 322 1096 372 C1098 404 1074 420 1042 420 Z" fill={SHADE} />
      {/* The ball of the thumb, the wrist and the sleeve */}
      <path d="M914 520 C940 430 1010 384 1068 402 C1124 420 1136 480 1130 548 C1126 600 1112 640 1110 700 L968 700 C966 620 906 600 914 520 Z" fill={SKIN} />
      <path d="M1068 402 C1124 420 1136 480 1130 548 C1126 600 1112 640 1110 700 L1066 700 C1072 600 1112 500 1068 402 Z" fill={SHADE} opacity="0.5" />
      <path d="M944 672 C1000 652 1080 652 1136 668 L1190 960 L924 960 Z" fill="#49637f" />
      <path d="M1090 657 C1110 660 1124 664 1136 668 L1190 960 L1120 960 Z" fill="#3a5068" />
      <path d="M944 672 C1000 652 1080 652 1136 668 L1142 700 C1080 684 1000 684 942 704 Z" fill="#6482a3" />
    </>
  );
}

function Thumb() {
  return (
    <>
      <path d="M1058 560 C1078 476 1056 398 1004 336 C982 308 960 280 938 274 C910 266 892 290 902 320 C914 358 932 392 936 434 C940 470 926 500 932 540 C960 600 1040 610 1058 560 Z" fill={SKIN} />
      <path d="M1004 336 C1056 398 1078 476 1058 560 C1052 480 1040 410 1004 336 Z" fill={SHADE} opacity="0.7" />
      <path d="M915 328 C906 300 917 283 933 285 C948 287 959 303 965 319 C950 313 930 315 915 328 Z" fill={LIGHT} />
      <path d="M942 408 C956 401 974 400 988 406" fill="none" stroke={SHADE} strokeWidth="4" strokeLinecap="round" opacity="0.55" />
    </>
  );
}

export function HandsBehind() {
  return (
    <svg className={styles.hands} viewBox={VIEW_BOX} aria-hidden="true">
      <Palm />
      <g transform={mirrored}><Palm /></g>
    </svg>
  );
}

export function Thumbs({ right }: { readonly right: Ref<SVGGElement> }) {
  return (
    <svg className={styles.hands} viewBox={VIEW_BOX} aria-hidden="true">
      <g ref={right}><Thumb /></g>
      <g transform={mirrored}><Thumb /></g>
    </svg>
  );
}
