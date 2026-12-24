// Where the monitor's contents are on the page. The 3D camera then moves so that the 3D monitor fits around this box,
// which keeps the page inside on whole pixels, without any scaling. That is why its text stays sharp (OFF-2).

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** The widest and the narrowest shape that still looks like a monitor. */
const SHAPE = { widest: 1.86, narrowest: 1.3 } as const;

/** In a low window, such as on a small laptop, reading comes first: the strips around the monitor give up this much. */
const COMFORTABLE_HEIGHT = 560;
const THINNEST = { top: 10, bottom: 36 } as const;

export function monitorBox(viewWidth: number, viewHeight: number): Box {
  const wantedTop = Math.max(22, viewHeight * 0.034);
  // The strip below shows the desk with the keyboard, the mouse and the notebook.
  const wantedBottom = Math.max(94, viewHeight * 0.132);
  const missing = Math.max(0, COMFORTABLE_HEIGHT - (viewHeight - wantedTop - wantedBottom));
  const bottom = Math.round(Math.max(THINNEST.bottom, wantedBottom - missing));
  const top = Math.round(Math.max(THINNEST.top, wantedTop - (missing - (wantedBottom - bottom))));
  const side = Math.round(Math.max(84, viewWidth * 0.08));
  const space = { width: Math.max(320, viewWidth - 2 * side), height: Math.max(240, viewHeight - top - bottom) };
  const width = Math.round(Math.min(space.width, space.height * SHAPE.widest) / 2) * 2;
  const height = Math.round(Math.min(space.height, width / SHAPE.narrowest) / 2) * 2;
  return { left: Math.round((viewWidth - width) / 2), top: top + Math.round((space.height - height) / 2), width, height };
}
