// Small blocky busts of the people who speak, drawn like the commute. Hair and clothes match the people in the office.

import type { PersonId } from "../../shared/people.ts";
import styles from "./Conversation.module.css";

interface Look {
  readonly skin: string;
  readonly skinShade: string;
  readonly clothes: string;
  readonly clothesShade: string;
  readonly background: string;
  /** Dark enough to read on the panel. */
  readonly name: string;
}

const LOOKS: Readonly<Record<PersonId | "player", Look>> = {
  diane: { skin: "#eec3a0", skinShade: "#d9a582", clothes: "#6e2436", clothesShade: "#551a29", background: "#ead7d6", name: "#6e2436" },
  marcus: { skin: "#87553a", skinShade: "#6e432c", clothes: "#d29a2e", clothesShade: "#b07f22", background: "#d5dde6", name: "#7d540c" },
  gwen: { skin: "#f2cdb0", skinShade: "#deb18e", clothes: "#3f7d58", clothesShade: "#326447", background: "#dce8d6", name: "#2f6647" },
  sam: { skin: "#dba67c", skinShade: "#c08a61", clothes: "#6b5aa6", clothesShade: "#564888", background: "#e2dcef", name: "#564888" },
  player: { skin: "#f4f0e4", skinShade: "#cfc8b4", clothes: "#d8573c", clothesShade: "#b34430", background: "#dcdfe2", name: "#a83c29" },
};

export const colorOf = (speaker: PersonId | "player"): string => LOOKS[speaker].name;

function Hair({ speaker }: { readonly speaker: PersonId | "player" }) {
  switch (speaker) {
    case "diane": // A blond bob, and a white collar.
      return (
        <>
          <polygon points="26,62 24,30 34,16 50,12 50,30 38,33 35,62" fill="#d9b36c" />
          <polygon points="74,62 76,30 66,16 50,12 50,30 62,33 65,62" fill="#b98f4a" />
          <polygon points="41,71 50,76 59,71 50,94" fill="#f3efe6" />
        </>
      );
    case "marcus": // Very short.
      return (
        <>
          <polygon points="32,38 33,24 39,16 50,13 50,27 36,31" fill="#2b2320" />
          <polygon points="68,38 67,24 61,16 50,13 50,27 64,31" fill="#1f1815" />
        </>
      );
    case "gwen": // A lot of red hair.
      return (
        <>
          <polygon points="26,72 20,50 23,28 34,14 50,10 50,27 38,31 35,56 33,70" fill="#c04c26" />
          <polygon points="74,72 80,50 77,28 66,14 50,10 50,27 62,31 65,56 67,70" fill="#96371a" />
          <path d="M43 73L50 80L57 73" fill="none" stroke="#d8b65a" strokeWidth="2.5" />
        </>
      );
    case "sam": // Short and black, with one blue strand. The hood is down.
      return (
        <>
          <polygon points="30,82 38,70 50,77 62,70 70,82 50,86" fill="#4a3d78" />
          <polygon points="32,42 30,24 40,13 54,11 50,27 37,31" fill="#2c2c37" />
          <polygon points="68,40 70,24 60,13 50,11 50,27 62,31" fill="#1f1f28" />
          <polygon points="54,12 63,14 69,24 67,44 63,31" fill="#2f9fd0" />
        </>
      );
    case "player": // From behind, with the helmet and the scarf of the commute. Only the player knows the face.
      return (
        <>
          <polygon points="28,56 26,34 36,16 50,12 50,58" fill="#f4f0e4" />
          <polygon points="72,56 74,34 64,16 50,12 50,58" fill="#cfc8b4" />
          <path d="M40 22L38 46M60 22L62 46" stroke="#8d8772" strokeWidth="5" />
          <polygon points="30,74 32,56 50,60 50,78" fill="#2f7f86" />
          <polygon points="70,74 68,56 50,60 50,78" fill="#246369" />
        </>
      );
  }
}

export function Portrait({ speaker }: { readonly speaker: PersonId | "player" }) {
  const look = LOOKS[speaker];
  return (
    <svg className={styles.portrait} viewBox="0 0 100 100" aria-hidden="true">
      <polygon points="8,0 100,0 100,92 92,100 0,100 0,8" fill={look.background} />
      <polygon points="14,100 20,80 40,70 50,74 50,100" fill={look.clothes} />
      <polygon points="86,100 80,80 60,70 50,74 50,100" fill={look.clothesShade} />
      <polygon points="42,58 50,60 50,78 41,71" fill={look.skinShade} />
      <polygon points="58,58 50,60 50,78 59,71" fill={look.skinShade} />
      <polygon points="34,28 50,24 50,66 40,61 34,48" fill={look.skin} />
      <polygon points="66,28 50,24 50,66 60,61 66,48" fill={look.skinShade} />
      {speaker !== "player" && (
        <>
          <rect x="40" y="40" width="4" height="4" fill="#1c1c1c" />
          <rect x="56" y="40" width="4" height="4" fill="#1c1c1c" />
          <path d="M44 55h12" stroke={speaker === "marcus" ? "#4a2618" : "#7c3f33"} strokeWidth="2.5" />
        </>
      )}
      <Hair speaker={speaker} />
    </svg>
  );
}
