// The monitor's contents: the desktop, its windows and the notices in the corner. The task bar has its own file.

import { type PointerEvent as ReactPointerEvent, type ReactNode, useRef, useState } from "react";
import type { ToolId } from "../shared/computer.ts";
import { useContextMenu } from "../shared/context-menu.ts";
import { DESKTOP, isFolder, listFolder, nameOf } from "../shared/disk.ts";
import { useDisk, useGame, useGameState, useOwnData, useParts } from "../shared/hooks.ts";
import { computerPhase } from "../shared/state.ts";
import { Blotter } from "./blotter/Blotter.tsx";
import { newSheets, turnToEmptySheet } from "./blotter/sheets.ts";
import { BrowserWindow } from "./browser/BrowserWindow.tsx";
import styles from "./Computer.module.css";
import { ContextMenus } from "./fenestra/ContextMenu.tsx";
import { TaskBar } from "./fenestra/TaskBar.tsx";
import { deletionQuestion, useFileChanges } from "./files/changes.ts";
import { Files } from "./files/Files.tsx";
import { kindOf, NameField } from "./files/FolderView.tsx";
import { FileIcon, ToolIcon, Wallpaper } from "./icons.tsx";
import { Mail } from "./mail/Mail.tsx";
import { BlueScreen, DarkScreen, StartScreen } from "./PowerScreens.tsx";
import { type ComputerState, type Notice, TOOL_ORDER, TOOLS, type WindowPlace } from "./state.ts";
import { Tickets } from "./Tickets.tsx";
import { closeWindow, fromBackToFront, minimizeWindow, useOpen, useWindowItems } from "./windows.ts";

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

function ToolContent({ tool }: { readonly tool: ToolId }): ReactNode {
  const { developerTools, music, peopleAndTime } = useParts();
  switch (tool) {
    case "studio": return <developerTools.Studio />;
    case "rowkeeper": return <developerTools.Rowkeeper />;
    case "build-mule": return <developerTools.BuildMule />;
    case "terminal": return <developerTools.Terminal />;
    case "browser": return <BrowserWindow />;
    case "chat": return <peopleAndTime.Chat />;
    case "notepad": return <Blotter />;
    case "files": return <Files />;
    case "mail": return <Mail />;
    case "tickets": return <Tickets />;
    case "music": return <music.Player on="monitor" />;
  }
}

interface WindowProps {
  readonly tool: ToolId;
  readonly level: number;
  readonly front: boolean;
  readonly minimized: boolean;
}

function Window({ tool, level, front, minimized }: WindowProps) {
  const game = useGame();
  const open = useOpen();
  const [state, own] = useOwnData<ComputerState>("computer");
  const menu = useContextMenu();
  const windowItems = useWindowItems();
  const frame = useRef<HTMLElement>(null);
  const place = state.places[tool] ?? TOOLS[tool].place;
  const { name } = TOOLS[tool];

  const move = (change: Partial<WindowPlace>) => {
    const now = own.getState();
    own.setState({ ...now, places: { ...now.places, [tool]: { ...place, ...change } } });
  };

  /** Follows the mouse until the button goes up. `apply` gets how far it went, as parts of the desktop. */
  const drag = (event: ReactPointerEvent<HTMLElement>, apply: (x: number, y: number) => Partial<WindowPlace>) => {
    const desktop = frame.current!.parentElement!.getBoundingClientRect();
    const target = event.currentTarget;
    const { clientX, clientY, pointerId } = event;
    target.setPointerCapture(pointerId);
    const onMove = (next: PointerEvent) => move(apply((next.clientX - clientX) / desktop.width, (next.clientY - clientY) / desktop.height));
    const onUp = () => {
      target.removeEventListener("pointermove", onMove);
      target.removeEventListener("pointerup", onUp);
      target.removeEventListener("pointercancel", onUp);
    };
    target.addEventListener("pointermove", onMove);
    target.addEventListener("pointerup", onUp);
    target.addEventListener("pointercancel", onUp);
  };

  const box = place.full
    ? { left: 0, top: 0, width: "100%", height: "100%" }
    : { left: `${place.x * 100}%`, top: `${place.y * 100}%`, width: `${place.width * 100}%`, height: `${place.height * 100}%` };
  return (
    <section
      ref={frame}
      className={`${styles.window} ${front ? styles.front : ""} ${place.full ? styles.full : ""} ${minimized ? styles.minimized : ""}`}
      style={{ ...box, zIndex: level }}
      aria-label={name}
      onPointerDownCapture={() => open(tool)}
    >
      <header
        className={styles.titleBar}
        onPointerDown={(event) => {
          if (event.button === 0 && !place.full && !(event.target instanceof Element && event.target.closest("button"))) {
            drag(event, (x, y) => ({ x: clamp(place.x + x, 0.1 - place.width, 0.95), y: clamp(place.y + y, 0, 0.94) }));
          }
        }}
        onDoubleClick={() => move({ full: !place.full })}
        onContextMenu={(event) => menu.open(event, [{ label: place.full ? "Make smaller" : "Fill the screen", run: () => move({ full: !place.full }) }, ...windowItems(tool)])}
      >
        <ToolIcon tool={tool} size={16} />
        <h2>{name}</h2>
        <button type="button" aria-label={`Minimize ${name}`} onClick={() => minimizeWindow(game, own, tool)}>
          <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M1.500 9.500h9" stroke="currentColor" strokeWidth="1.800" /></svg>
        </button>
        <button type="button" aria-label={place.full ? `Make ${name} smaller` : `Make ${name} fill the screen`} onClick={() => move({ full: !place.full })}>
          <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
            {place.full
              ? <path d="M4 1h7v7H8.500M1 4h7v7H1z" fill="none" stroke="currentColor" strokeWidth="1.500" />
              : <path d="M1.500 2h9v8.500h-9zM1.500 3.500h9" fill="none" stroke="currentColor" strokeWidth="1.500" />}
          </svg>
        </button>
        <button type="button" className={styles.close} aria-label={`Close ${name}`} onClick={() => closeWindow(game, own, tool)}>
          <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
            <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.800" />
          </svg>
        </button>
      </header>
      <div className={styles.windowBody}>
        <ToolContent tool={tool} />
        {/* The first click on a window behind only brings it to the front, also when it lands on the bank's page. */}
        {!front && <div className={styles.behind} />}
      </div>
      {!place.full && (
        <div
          className={styles.corner}
          onPointerDown={(event) => event.button === 0 && drag(event, (x, y) => ({
            width: clamp(place.width + x, 0.35, 1), height: clamp(place.height + y, 0.35, 1),
          }))}
        />
      )}
    </section>
  );
}

function NoticeCard({ notice }: { readonly notice: Notice }) {
  const game = useGame();
  const open = useOpen();
  const [, own] = useOwnData<ComputerState>("computer");
  const visible = useGameState((state) => state.clock.minutes < notice.until);
  const dismiss = () => {
    const now = own.getState();
    own.setState({ ...now, notices: now.notices.filter(({ id }) => id !== notice.id) });
  };
  const show = () => {
    if (notice.address) {
      game.send({ type: "browser/navigated", address: notice.address });
    }
    open(notice.tool);
  };
  return visible && (
    <button type="button" className={styles.notice} onClick={() => { dismiss(); show(); }}>
      <ToolIcon tool={notice.tool} size={28} />
      <span>
        <strong>{notice.title}</strong>
        <span>{notice.text}</span>
      </span>
    </button>
  );
}

/** What the player saved in the folder Desktop. */
function DesktopFiles({ renaming, onRename }: { readonly renaming: string | null; readonly onRename: (path: string | null) => void }) {
  const game = useGame();
  const [contents] = useDisk();
  const changes = useFileChanges();
  const menu = useContextMenu();
  const { folders, files } = listFolder(contents, DESKTOP);
  const say = (trouble: string | null) => trouble && menu.say(trouble);
  const open = (path: string, inRash?: true) => game.send({ type: "disk/opened", path, ...inRash && { inRash } });
  return [...folders, ...files].map((path) => (
    <li key={path}>
      {path === renaming
        ? (
          <div className={styles.renaming}>
            <FileIcon kind={kindOf(contents, path).icon} size={36} />
            <NameField
              name={nameOf(path)}
              onDone={(name) => {
                onRename(null);
                say(name === null ? null : changes.rename(path, name));
              }}
            />
          </div>
        )
        : (
          <button
            type="button"
            aria-label={`Open ${nameOf(path)}`}
            onClick={() => open(path)}
            onContextMenu={(event) => menu.open(event, [
              { label: "Open", run: () => open(path) },
              isFolder(contents, path) && { label: "Open in Rash", run: () => open(path, true) },
              "line",
              { label: "Rename", run: () => onRename(path) },
              { label: "Delete", ask: { question: deletionQuestion(contents, path), yes: "Delete", no: "Keep" }, run: () => say(changes.remove(path)) },
            ])}
          >
            <FileIcon kind={kindOf(contents, path).icon} size={36} />
            <span>{nameOf(path)}</span>
          </button>
        )}
    </li>
  ));
}

/** The icons, and the empty space around them. */
function Icons() {
  const open = useOpen();
  const menu = useContextMenu();
  const windowItems = useWindowItems();
  const changes = useFileChanges();
  const [state, own] = useOwnData<ComputerState>("computer");
  const front = useGameState(({ computer }) => computer.openTool);
  const [renaming, setRenaming] = useState<string | null>(null);

  const newNote = () => {
    const now = own.getState();
    const blotter = turnToEmptySheet(now.blotter ?? newSheets);
    if (typeof blotter === "string") {
      menu.say(blotter);
    } else {
      own.setState({ ...now, blotter });
    }
    open("notepad");
  };
  const newFolder = () => {
    const { path, trouble } = changes.makeFolder(DESKTOP);
    trouble ? menu.say(trouble) : setRenaming(path);
  };
  return (
    <div
      className={styles.surface}
      onContextMenu={(event) => menu.open(event, [
        { label: "Open Files", run: () => open("files") },
        { label: "New note in Blotter", run: newNote },
        { label: "New folder", run: newFolder },
      ])}
    >
      <Wallpaper />
      <p className={styles.asset}>Third Prairie Savings Bank, IT asset 0417. Do not water.</p>
      <ul className={styles.icons}>
        {TOOL_ORDER.map((tool) => (
          <li key={tool}>
            <button
              type="button"
              aria-label={`Open ${TOOLS[tool].name}`}
              onClick={() => open(tool)}
              onContextMenu={(event) => menu.open(event, fromBackToFront(state, front).includes(tool) ? windowItems(tool) : [{ label: "Open", run: () => open(tool) }])}
            >
              <ToolIcon tool={tool} size={36} />
              <span>{TOOLS[tool].name}</span>
            </button>
          </li>
        ))}
        <DesktopFiles renaming={renaming} onRename={setRenaming} />
      </ul>
    </div>
  );
}

export function Screen() {
  switch (useGameState(computerPhase)) {
    case "blue": return <BlueScreen />;
    case "restarting": return <StartScreen />;
    case "asleep": return <DarkScreen key="asleep" label="Wake the computer" event="power/awake" note="The computer is asleep. Your windows are, too." />;
    case "off": return <DarkScreen key="off" label="Turn on the computer" event="power/starting" note="The computer is off. Messages can wait. People can walk." />;
    default: return <Desktop />;
  }
}

function Desktop() {
  const [state] = useOwnData<ComputerState>("computer");
  const front = useGameState(({ computer }) => computer.openTool);
  const order = fromBackToFront(state, front);
  return (
    <ContextMenus className={styles.screen}>
      <div className={styles.desktop}>
        <Icons />
        {/* Always in the same order, so that React keeps what is inside a window when another one comes to the front. */}
        {TOOL_ORDER.filter((tool) => order.includes(tool))
          // Deskside marks messages as read while it is on the screen, so it hides while another window is in front.
          .filter((tool) => tool !== "chat" || front === "chat")
          .map((tool) => (
            <Window key={tool} tool={tool} level={order.indexOf(tool) + 1} front={tool === front} minimized={tool !== front && state.minimized?.includes(tool) === true} />
          ))}
        <div className={styles.notices} role="status">
          {state.notices.map((notice) => <NoticeCard key={notice.id} notice={notice} />)}
        </div>
      </div>
      <TaskBar />
    </ContextMenus>
  );
}
