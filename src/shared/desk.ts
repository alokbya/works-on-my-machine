// Data shared by the pass, the room, chat, the notebook and the end-of-day photograph.
import type { MissionId } from "./missions.ts";

export const skin = ["#fae0bb", "#e9b388", "#cc875b", "#a85e3f", "#7d432d", "#512d26"];
export const hair = ["#262326", "#50342b", "#aa5938", "#e3b660", "#a5aba8"];
export const shirts = ["#286357", "#b85137", "#38648c", "#d39e42", "#735079"];
export const styles = ["Swept", "Curls", "Bob", "Short", "Shaved", "Headscarf"];
export const pictures = ["Empty", "Postcard", "Dog", "Staff duck"];
export const mugs = ["Paper cup", "Prairie green", "Blue stripe", "Terracotta"];
export const bands = ["#2c5a4e", "#20594a", "#326996", "#ac4f37"];
export const initialLook = { skin: 1, hair: 1, shirt: 0, style: 0, glasses: true, beard: false, round: true, silhouette: false };
export type Look = Readonly<typeof initialLook>;
export interface Decor {
  readonly photo: number;
  readonly mug: number;
  readonly lamp: boolean;
  readonly plant: boolean;
  readonly turned: boolean;
}
export const emptyDesk: Decor = { photo: 0, mug: 0, lamp: false, plant: false, turned: false };
export type Preferences = { look: Look; decor: Decor; unpacked: boolean };
export type Section = "desk" | "picture" | "lamp" | "plant" | "mug" | "plate" | "printer" | "board" | "notes" | "build" | "box";
export type Job = { readonly id: number; readonly file: string };
export interface DeskState {
  readonly look: Look;
  readonly passDraft: Look | null;
  readonly remember: boolean;
  readonly decor: Decor;
  readonly unpacked: boolean;
  readonly section: Section | null;
  readonly strip: "absent" | "tray" | "carrying" | "mounted";
  readonly due: number | null;
  readonly crossed: boolean;
  readonly lost: "printer" | "read" | "counter" | "gwen";
  readonly focus: MissionId | null;
  readonly pins: Readonly<Partial<Record<MissionId, string>>>;
  readonly drafts: Readonly<Partial<Record<MissionId, string>>>;
  readonly practice: boolean;
  readonly jobs: readonly Job[];
  readonly example: readonly Job[] | null;
}
export function newDesk(prefs?: Preferences, practice = false): DeskState {
  return {
    look: prefs?.look ?? initialLook,
    remember: !!prefs,
    passDraft: null,
    decor: prefs?.decor ?? emptyDesk,
    unpacked: prefs?.unpacked ?? false,
    section: null,
    strip: "absent",
    due: null,
    crossed: false,
    lost: "printer",
    focus: null,
    pins: {},
    drafts: {},
    practice,
    jobs: [],
    example: null,
  };
}
export type DeskAction =
  | { type: "pass"; draft: Look | null }
  | { type: "apply"; remember: boolean }
  | { type: "forget" }
  | { type: "view"; section: Section | null }
  | { type: "decorate"; decor: Decor }
  | { type: "print" | "collect" | "inspect" | "counter" | "return" }
  | { type: "focus"; id: MissionId | null }
  | { type: "pin" | "draft"; id: MissionId; text: string }
  | { type: "practice"; jobs: readonly Job[] }
  | { type: "example" };

// Copy known options only. A remembered look must never include a name or anything from work.
function option(value: number, values: string[], fallback: number): number {
  return Number.isInteger(value) && value >= 0 && value < values.length ? value : fallback;
}
export function cosmetics({ look: l, decor: d, unpacked }: Preferences): Preferences {
  return {
    look: {
      skin: option(l.skin, skin, 1),
      hair: option(l.hair, hair, 1),
      shirt: option(l.shirt, shirts, 0),
      style: option(l.style, styles, 0),
      glasses: !!l.glasses,
      beard: !!l.beard,
      round: !!l.round,
      silhouette: !!l.silhouette,
    },
    decor: { photo: option(d.photo, pictures, 0), mug: option(d.mug, mugs, 0), plant: !!d.plant, turned: !!d.turned, lamp: !!d.lamp },
    unpacked: !!unpacked,
  };
}
