// The picture for a song, made of a few big shapes. None of the songs has a real one here.

import { type Song, SONGS } from "./songs.ts";

const COLORS = [
  ["#d9a441", "#22383a", "#f3ead2", "#b5492f"],
  ["#c75b3b", "#f3ead2", "#2b3f52", "#e3b45c"],
  ["#5f8a86", "#f3ead2", "#d9a441", "#22383a"],
  ["#2b3f52", "#e3b45c", "#c75b3b", "#f3ead2"],
  ["#e6dcc0", "#5f8a86", "#b5492f", "#2b3f52"],
] as const;

type Colors = (typeof COLORS)[number];

const DESIGNS = [
  // The sun over the sea
  ([, sea, sun, light]: Colors) => (
    <>
      <circle cx="58" cy="42" r="25" fill={sun} />
      <path d="M0 58h100v42H0z" fill={sea} />
      <path d="M36 66h44M44 75h28M50 84h16" stroke={light} strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  // A tiled walk along a beach
  ([, one, two]: Colors) => (
    <g fill="none" strokeWidth="11">
      {[8, 34, 60, 86].map((y, index) => <path key={y} d={`M-10 ${y}q15-18 30 0t30 0 30 0 30 0`} stroke={index % 2 ? two : one} />)}
    </g>
  ),
  // Piano keys
  ([, dark, light, accent]: Colors) => (
    <>
      {[12, 28, 44, 60, 76].map((x) => <rect key={x} x={x} y="22" width="13" height="62" fill={light} />)}
      {[21, 37, 69].map((x) => <rect key={x} x={x} y="22" width="10" height="38" fill={dark} />)}
      <circle cx="80" cy="18" r="9" fill={accent} />
    </>
  ),
  // A record, half out of its sleeve
  ([, dark, light, accent]: Colors) => (
    <>
      <circle cx="60" cy="50" r="36" fill={dark} />
      <circle cx="60" cy="50" r="24" fill="none" stroke={light} strokeOpacity="0.35" strokeWidth="1.500" />
      <circle cx="60" cy="50" r="12" fill={accent} />
      <path d="M0 0h38v100H0z" fill={light} />
    </>
  ),
] as const;

export function Cover({ song }: { readonly song: Song }) {
  const index = SONGS.indexOf(song);
  const colors = COLORS[index % COLORS.length]!;
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" fill={colors[0]} />
      {DESIGNS[index % DESIGNS.length]!(colors)}
    </svg>
  );
}
