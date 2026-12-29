// The colors of the office. The bank's own are a dark green and the yellow of wheat.

export const PAINT = {
  bank: "#2c5a4e",
  wheat: "#d8ad55",
  wall: "#e4ded0",
  trim: "#8d8676",
  frame: "#4b5156",
  sill: "#cfc9bb",
  partition: "#8a9da0",
  partitionTop: "#5d6a6d",
  stall: "#9fb0a6",
  stallDoor: "#8a9d93",
  metal: "#a9b0b3",
  darkMetal: "#3a4046",
  paper: "#f1eee4",
  screenOff: "#1b2126",
  noteYellow: "#ecd06f",
  notePink: "#e39aa4",
  noteBlue: "#8fbcd6",
  noteGreen: "#a9cf95",
  wood: "#c29c70",
  woodDark: "#94714b",
  notebook: "#7d3b34",
  cup: "#e8e2d2",
  coffee: "#3a2418",
  duck: "#f0c02e",
  beak: "#e2702a",
  headphones: "#30363a",
  cushion: "#6b5d50",
} as const;

export const NOTES = [PAINT.noteYellow, PAINT.notePink, PAINT.noteBlue, PAINT.noteGreen] as const;
