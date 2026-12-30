// The contract between the folders. Each folder exports one part from its index.ts, and src/app puts them together.
// The README in each folder says the same in words, with the requirements that the folder covers.

import type { ComponentType, ReactNode } from "react";
import type { PageData, Services, SourceFiles } from "./computer.ts";
import type { MenuPlace } from "./context-menu.ts";
import type { CoworkerRequest } from "./coworker-requests.ts";
import type { GameEvent } from "./events.ts";
import type { Mission } from "./formats/mission.ts";
import type { MissionId } from "./missions.ts";
import type { GameState } from "./state.ts";

export const PART_IDS = [
  "story",
  "computer",
  "developer-tools",
  "react-preview",
  "office",
  "people-and-time",
  "invented-web",
  "phone-game",
  "music",
] as const;
export type PartId = (typeof PART_IDS)[number];

/** What every part receives. */
export interface Game {
  getState(): GameState;
  /** Calls back after every change of the state, several times per second while the clock runs. Returns "stop". */
  subscribe(onChange: () => void): () => void;
  /** Sends an event. Returns false if the event is not possible right now. */
  send(event: GameEvent): boolean;
  /** Hears every event, after the state has changed. Returns "stop". */
  listen(onEvent: (event: GameEvent) => void): () => void;
  readonly services: Services;
  /** The content of docs/mission-format.md, for each mission that has been written. */
  readonly missions: Readonly<Partial<Record<MissionId, Mission>>>;
  /** PC-14: the content of docs/coworker-request-format.md, for each pull request in `state.coworkerRequests`. */
  readonly coworkerRequests: Readonly<Record<string, CoworkerRequest>>;
}

/** Binary files that a part saves with the game, such as a Git repository or a database. Reading is instant. */
export interface OwnFiles {
  names(): string[];
  read(name: string): Uint8Array | undefined;
  write(name: string, bytes: Uint8Array): void;
  remove(name: string): void;
}

/** A part's private data. It is saved together with the shared state, so the two always fit together. */
export interface OwnData<State> {
  getState(): State;
  setState(next: State): void;
  subscribe(onChange: () => void): () => void;
  readonly files: OwnFiles;
}

export interface Part<State = unknown> {
  readonly id: PartId;
  /** Raise this when the shape of the private state or files changes. Saves from before the change no longer open. */
  readonly stateVersion: number;
  /** Upgrade a known private snapshot, leaving unknown versions untouched. */
  upgrade?(version: number, state: unknown): State | undefined;
  /** The private state of a new game: plain data only. */
  newState(): State;
  /** Runs once, after a new or saved game has loaded and before anything is on screen. */
  start?(game: Game, own: OwnData<State>): void;
}

/** Owner: Story. Commute, signature, both standups, the 5 pm choice, the score, and the order of the missions. */
export interface StoryPart<State = unknown> extends Part<State> {
  /**
   * The scene for the current stage. The commute and the score cover the whole view. The signature form, the standups
   * and the 5 pm choice are panels, and the office stays visible behind them. While the player is free to move, it shows
   * nothing except a small way to go home, and that only when `canLeaveOffice` allows it.
   */
  readonly Scene: ComponentType;
}

/** Owner: step 3, then step 5. The monitor's contents: windows, Mail, Tickets, the Browser window and the bank's test site. */
export interface ComputerPart<State = unknown> extends Part<State> {
  /** Fills the box that Office gives it. */
  readonly Screen: ComponentType;
}

/** Owner: step 3, then Developer tools (step 4). */
export interface DeveloperToolsPart<State = unknown> extends Part<State> {
  createServices(game: Game, own: OwnData<State>): Pick<Services, "csharp" | "database" | "repository" | "disk">;
  readonly Studio: ComponentType;
  readonly Rowkeeper: ComponentType;
  readonly BuildMule: ComponentType;
  /** PC-11: the bank's website for pull requests. The Browser window shows it at REQUESTS_SITE. */
  readonly PullRequests: ComponentType<RequestsProps>;
  readonly Terminal: ComponentType;
}

export interface RequestsProps {
  /** The address after the name of the site, such as "/pulls/3". */
  readonly path: string;
  readonly onNavigate: (path: string) => void;
}

export interface PreviewProps {
  readonly files: SourceFiles;
  /** The TSX file that draws the page, as in SiteResponse. */
  readonly view: string;
  readonly data: PageData;
  /** The player clicked a link inside the page, such as <a href="/customers/2">. */
  readonly onNavigate: (path: string) => void;
  /** The player's React code threw, or ran for too long. */
  readonly onError: (message: string) => void;
  /** The player right-clicked in the page. The page around a frame does not see that by itself. */
  readonly onRightClick?: (place: MenuPlace) => void;
}

/** Owner: React preview (step 4). */
export interface ReactPreviewPart<State = unknown> extends Part<State> {
  createServices(game: Game, own: OwnData<State>): Pick<Services, "react">;
  /** One page of the bank's app in a sandboxed frame. The Browser window shows it. */
  readonly Preview: ComponentType<PreviewProps>;
}

export interface OfficeProps {
  /**
   * The monitor's contents, a flat web page that Office places over the 3D monitor (OFF-1, OFF-2). Give it a box with a
   * definite width and height: at least 900 by 560 pixels in a window of 1366 by 768.
   */
  readonly screen: ReactNode;
}

/** Owner: Office (step 4). */
export interface OfficePart<State = unknown> extends Part<State> {
  readonly Office: ComponentType<OfficeProps>;
}

/** Owner: People and time (step 4). */
export interface PeopleAndTimePart<State = unknown> extends Part<State> {
  /** The Deskside window on the monitor. */
  readonly Chat: ComponentType;
  /** The conversation at the desk. Shows nothing while no visitor is there (PPL-2). */
  readonly Visit: ComponentType;
  /** The idea that a break gives the character. Shows nothing most of the time (BRK-1). */
  readonly Thought: ComponentType;
  /** Explaining the problem to the rubber duck, at the bottom of the view (OFF-8). */
  readonly Duck: ComponentType<DuckProps>;
}

export interface DuckProps {
  readonly onClose: () => void;
}

export interface WebPageProps {
  readonly address: string;
  readonly onNavigate: (address: string) => void;
}

export interface NotebookProps {
  readonly onClose: () => void;
}

/** Owner: Invented web (step 4). */
export interface InventedWebPart<State = unknown> extends Part<State> {
  /** Everything inside the Browser window except the test site: search, pages, and "this page does not exist". */
  readonly WebPage: ComponentType<WebPageProps>;
  /** The training notebook (OFF-7). */
  readonly Notebook: ComponentType<NotebookProps>;
}

export interface PhoneProps {
  readonly paused: boolean;
  readonly bestScore: number;
  readonly onFinished: (score: number) => void;
  readonly onClose: () => void;
}

/** Owner: Phone game (step 4). */
export interface PhoneGamePart<State = unknown> extends Part<State> {
  /** The phone in the player's hands: its start screen, Pigeon Commute (OFF-6), and around the music player (OFF-9). */
  readonly Phone: ComponentType<PhoneProps>;
}

export interface MusicPlayerProps {
  /** Both show the same song, and both fill the box that they get. */
  readonly on: "phone" | "monitor";
}

export interface MusicTrayProps {
  /** The player wants the whole window. */
  readonly onOpen: () => void;
}

/** Owner: Music (OFF-9). The sound itself needs no component: it starts with the part. */
export interface MusicPart<State = unknown> extends Part<State> {
  readonly Player: ComponentType<MusicPlayerProps>;
  /** The button next to the clock in the task bar, and the small player that it opens. */
  readonly Tray: ComponentType<MusicTrayProps>;
}

export interface Parts {
  readonly story: StoryPart;
  readonly computer: ComputerPart;
  readonly developerTools: DeveloperToolsPart;
  readonly reactPreview: ReactPreviewPart;
  readonly office: OfficePart;
  readonly peopleAndTime: PeopleAndTimePart;
  readonly inventedWeb: InventedWebPart;
  readonly phoneGame: PhoneGamePart;
  readonly music: MusicPart;
}
