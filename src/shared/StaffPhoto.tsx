import type { CSSProperties } from "react";
import { type Look, skin, hair, shirts } from "./desk.ts";

const cuts = [
  ["M23 50 17 36 22 21 39 10 52 14 73 7 88 22 89 38 80 52 76 37 64 28 44 36 32 35 28 51Z", ""],
  [
    "M25 53 14 44 15 37 8 28 15 17 24 15 29 6 41 3 50 7 65 2 79 5 84 13 94 14 99 26 93 33 96 43 82 53 76 34 66 35 59 30 49 37 40 31 31 35 29 51Z",
    "",
  ],
  ["M22 61 16 35 25 18 45 7 65 10 82 21 89 41 83 60 75 39 61 24 49 38 32 44 29 60Z", "M16 35H89L94 84 75 91 55 79 29 92 13 84Z"],
  ["M24 50 21 24 34 14 66 13 84 23 82 49 78 49 74 31 55 33 36 30 30 44 28 50Z", ""],
  ["", ""],
  [
    "M16 53 13 37 19 18 39 6 64 6 85 20 92 43 85 62 79 65 74 33 56 23 39 31 33 35 28 64Z",
    "M19 32H86L90 67 104 100 72 112 52 95 24 110 4 103 18 71Z",
  ],
] as const;

export function StaffPhoto({ look, width = 80 }: { look: Look; width?: number }) {
  const [cut, back] = cuts[look.style] ?? cuts[0];
  const palette = {
    "--skin": skin[look.skin],
    "--hair": look.style === 5 ? shirts[look.shirt] : hair[look.hair],
    "--shirt": shirts[look.shirt],
  } as CSSProperties;
  return (
    <svg width={width} viewBox="0 0 108 120" style={palette} role="img" aria-label="Staff photo">
      {look.silhouette ? (
        <>
          <rect width="108" height="120" fill="#9bbabf" />
          <path d="M9 120 16 99 41 89 42 74 31 61 27 28 38 14 65 12 81 27 78 62 65 78 67 90 94 99 103 120Z" fill="#34555b" />
        </>
      ) : (
        <>
          <rect width="108" height="120" fill="#93b7bf" />
          <path d="M0 67L108 9V0H0Z" fill="#bed2ce" />
          <path d={back || undefined} fill="var(--hair)" />
          <path d="M3 120 9 99 37 86 70 86 99 99 106 120Z" fill="var(--shirt)" />
          <path d="M3 120 9 99 21 94 28 120ZM67 120 78 90 99 99 106 120Z" fill="#08242b" opacity=".26" />
          <path fill="var(--skin)" d="M42 67H66V88L54 102 42 88Z" />
          <path fill="#380d04" opacity=".25" d="M42 69H67V85L42 90Z" />
          <path fill="#fff9e8" d="M41 83 54 99 36 104 32 89ZM67 83 54 99 74 104 77 89Z" />
          <path d="M40 95l8 25M68 96l-7 24" stroke="#e1ac50" strokeWidth="3" />
          <path fill="var(--skin)" d="M29 49 24 46 20 51 23 61 30 64ZM79 49 85 46 89 51 86 61 79 64Z" />
          <path
            fill="var(--skin)"
            d={look.round ? "M25 26 40 16H64L82 27 79 64 72 75 62 82H46L34 74 28 62Z" : "M25 26 40 16H64L82 27 78 68 64 86H44L30 68Z"}
          />
          <path d="M73 27 82 27 79 64 72 75 62 82H46L36 75 53 78 69 72 74 59Z" fill="#552113" opacity=".16" />
          <path d={cut || undefined} fill="var(--hair)" />
          {look.beard && <path d="M28 54 38 66 53 64 70 65 79 53 76 75 60 87 45 87 31 75Z" fill={hair[look.hair]} />}
          <path d="M34 44l6-2 7 1M61 43l7-1 6 3" fill="none" stroke="var(--hair)" strokeWidth="2.7" />
          <path d="M41 51v3m26-3v3" stroke="#272622" strokeLinecap="round" strokeWidth="4" />
          <path d="M54 53l-3 8 6 1" fill="none" stroke="#492513" strokeOpacity=".36" strokeWidth="2" />
          <path d="M46 68Q54 73 63 67" fill="none" stroke={look.beard ? "#ffe5bd" : "#54291d"} strokeWidth="2.1" strokeLinecap="round" />
          <g visibility={look.glasses ? "visible" : "hidden"} stroke="#263b3c" strokeWidth="2.7" fill="none">
            <path fill="#edfafe" fillOpacity=".14" d="M30 48H50V55L46 60H36L31 56ZM58 48H78L77 56 72 60H62L58 55Z" />
            <path d="M50 51H58M25 48H30M78 48H83" />
          </g>
        </>
      )}
    </svg>
  );
}
