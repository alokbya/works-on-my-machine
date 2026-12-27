// The places in the code where the player has been, for Studio's Back and Forward buttons.

/** A place in a file. Without a line, it is wherever the player left the file. */
export interface Visit {
  readonly file: string;
  readonly line?: number;
  readonly column?: number;
}

export interface Visits {
  /** From the oldest to the newest. After a few steps back, the last ones are for the Forward button. */
  readonly places: readonly Visit[];
  /** The place where the player is, or was before the file was closed. */
  readonly at: number;
}

export const NO_VISITS: Visits = { places: [], at: -1 };
const AT_MOST = 50;

const isSame = (one: Visit, other: Visit): boolean => one.file === other.file && one.line === other.line;

/** Remembers where exactly the player is, before the editor shows something else. */
function leave({ places, at }: Visits, here: Visit | null): Visits {
  return here && places[at]?.file === here.file ? { places: places.with(at, here), at } : { places, at };
}

/** The player goes to a place by any other way than the two buttons, so there is nothing to go forward to anymore. */
export function visit(visits: Visits, here: Visit | null, to: Visit): Visits {
  const left = leave(visits, here);
  const before = left.places.slice(0, left.at + 1);
  // Studio may show a file that is not the last place, such as the neighbor of a closed tab.
  if (here && before.at(-1)?.file !== here.file) {
    before.push(here);
  }
  const last = before.at(-1);
  if (!last || last.file !== to.file || (to.line !== undefined && to.line !== last.line)) {
    before.push(to);
  }
  if (before.length === left.at + 1) {
    return left; // Nothing new, such as a click on the tab of the open file.
  }
  const places = before.slice(-AT_MOST);
  return { places, at: places.length - 1 };
}

/**
 * Where a button leads: -1 is Back, 1 is Forward. Null if there is no such place. `here` is null when something covers
 * the editor or no file is open, and then Back only returns to the last place.
 */
export function step(visits: Visits, by: -1 | 1, here: Visit | null, exists: (file: string) => boolean): { readonly visits: Visits; readonly to: Visit } | null {
  const left = leave(visits, here);
  const { places, at } = left;
  const isThere = here !== null && places[at]?.file === here.file;
  for (let next = isThere || by === 1 ? at + by : at; next >= 0 && next < places.length; next += by) {
    const to = places[next]!;
    if (exists(to.file) && !(here && isSame(to, here))) {
      return { visits: { places, at: next }, to };
    }
  }
  return null;
}
