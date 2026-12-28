// Where a menu goes, so that all of it stays on the monitor.

export interface Bounds {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** The part of the monitor that the player can see. A small browser window cuts off the rest. */
export const visiblePart = (monitor: Bounds, window: { readonly width: number; readonly height: number }): Bounds => ({
  left: Math.max(0, monitor.left), top: Math.max(0, monitor.top),
  right: Math.min(window.width, monitor.right), bottom: Math.min(window.height, monitor.bottom),
});

/** Starts at the click and goes right and down. Without room there, it goes to the other side of the click. */
export function placeMenu(click: { readonly x: number; readonly y: number }, menu: { readonly width: number; readonly height: number }, room: Bounds): { readonly left: number; readonly top: number } {
  const along = (at: number, size: number, low: number, high: number) => {
    const start = at + size <= high ? at : at - size;
    return Math.max(low, Math.min(start, high - size));
  };
  return { left: along(click.x, menu.width, room.left, room.right), top: along(click.y, menu.height, room.top, room.bottom) };
}
