// The monitor's contents: the desktop, its windows, the task bar and the notices in the corner.

import { type PointerEvent as ReactPointerEvent, type ReactNode, useRef } from "react";
import type { ToolId } from "../shared/computer.ts";
import { useGame, useGameState, useOwnData, useParts } from "../shared/hooks.ts";
import { isComputerDown } from "../shared/state.ts";
import { formatTime } from "../shared/time.ts";
import { Blotter } from "./blotter/Blotter.tsx";
import { BrowserWindow } from "./browser/BrowserWindow.tsx";
import styles from "./Computer.module.css";
import { CrashScreen } from "./CrashScreen.tsx";
import { ToolIcon, Wallpaper } from "./icons.tsx";
import { Mail } from "./mail/Mail.tsx";
import { useUnreadMail } from "./mail/messages.ts";
import { closeWindow } from "./start.ts";
import { type ComputerState, type Notice, TOOL_ORDER, TOOLS, type WindowPlace } from "./state.ts";
import { Tickets } from "./Tickets.tsx";

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

function useOpen(): (tool: ToolId) => void {
  const game = useGame();
  return (tool) => {
    if (game.getState().computer.openTool !== tool) {
      game.send({ type: "computer/tool-opened", tool });
    }
  };
}

function ToolContent({ tool }: { readonly tool: ToolId }): ReactNode {
  const { developerTools, peopleAndTime } = useParts();
  switch (tool) {
    case "studio": return <developerTools.Studio />;
    case "rowkeeper": return <developerTools.Rowkeeper />;
    case "build-mule": return <developerTools.BuildMule />;
    case "terminal": return <developerTools.Terminal />;
    case "browser": return <BrowserWindow />;
    case "chat": return <peopleAndTime.Chat />;
    case "notepad": return <Blotter />;
    case "mail": return <Mail />;
    case "tickets": return <Tickets />;
  }
}

function Window({ tool, level, front }: { readonly tool: ToolId; readonly level: number; readonly front: boolean }) {
  const game = useGame();
  const open = useOpen();
  const [state, own] = useOwnData<ComputerState>("computer");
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
      className={`${styles.window} ${front ? styles.front : ""} ${place.full ? styles.full : ""}`}
      style={{ ...box, zIndex: level }}
      aria-label={name}
      onPointerDownCapture={() => open(tool)}
    >
      <header
        className={styles.titleBar}
        onPointerDown={(event) => {
          if (!place.full && !(event.target instanceof Element && event.target.closest("button"))) {
            drag(event, (x, y) => ({ x: clamp(place.x + x, 0.1 - place.width, 0.95), y: clamp(place.y + y, 0, 0.94) }));
          }
        }}
        onDoubleClick={() => move({ full: !place.full })}
      >
        <ToolIcon tool={tool} size={16} />
        <h2>{name}</h2>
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
          onPointerDown={(event) => drag(event, (x, y) => ({
            width: clamp(place.width + x, 0.35, 1), height: clamp(place.height + y, 0.35, 1),
          }))}
        />
      )}
    </section>
  );
}

function NoticeCard({ notice }: { readonly notice: Notice }) {
  const open = useOpen();
  const [, own] = useOwnData<ComputerState>("computer");
  const visible = useGameState((state) => state.clock.minutes < notice.until);
  const dismiss = () => {
    const now = own.getState();
    own.setState({ ...now, notices: now.notices.filter(({ id }) => id !== notice.id) });
  };
  return visible && (
    <button type="button" className={styles.notice} onClick={() => { dismiss(); open(notice.tool); }}>
      <ToolIcon tool={notice.tool} size={28} />
      <span>
        <strong>{notice.title}</strong>
        <span>{notice.text}</span>
      </span>
    </button>
  );
}

function TaskBar({ front, windows }: { readonly front: ToolId | null; readonly windows: readonly ToolId[] }) {
  const open = useOpen();
  const unreadChat = useGameState((state) => state.people.unreadMessages);
  const unreadMail = useUnreadMail();
  const time = useGameState((state) => formatTime(state.clock.minutes));
  const day = useGameState((state) => state.clock.day);
  const counts: Partial<Record<ToolId, number>> = { chat: unreadChat, mail: unreadMail };
  return (
    <nav className={styles.taskBar} aria-label="Task bar">
      {TOOL_ORDER.map((tool) => (
        <button
          key={tool}
          type="button"
          className={windows.includes(tool) ? styles.running : ""}
          aria-pressed={tool === front}
          aria-label={counts[tool] ? `${TOOLS[tool].name}, ${counts[tool]} unread` : TOOLS[tool].name}
          onClick={() => open(tool)}
        >
          <ToolIcon tool={tool} size={20} />
          <span className={styles.toolName}>{TOOLS[tool].name}</span>
          {Boolean(counts[tool]) && <span className={styles.count}>{counts[tool]}</span>}
        </button>
      ))}
      <div className={styles.tray}>
        <span>{time}</span>
        <span>{day === "tuesday" ? "Tue 11/17/2015" : "Wed 11/18/2015"}</span>
      </div>
    </nav>
  );
}

export function Screen() {
  const down = useGameState(isComputerDown);
  return down ? <CrashScreen /> : <Desktop />;
}

function Desktop() {
  const open = useOpen();
  const [{ windows, notices }] = useOwnData<ComputerState>("computer");
  const front = useGameState((state) => state.computer.openTool);
  // The story can open a window by itself, such as Mail for the signature.
  const order = front ? [...windows.filter((tool) => tool !== front), front] : windows;
  return (
    <div className={styles.screen}>
      <div className={styles.desktop}>
        <Wallpaper />
        <p className={styles.asset}>Third Prairie Savings Bank, IT asset 0417. Do not water.</p>
        <ul className={styles.icons}>
          {TOOL_ORDER.map((tool) => (
            <li key={tool}>
              <button type="button" aria-label={`Open ${TOOLS[tool].name}`} onClick={() => open(tool)}>
                <ToolIcon tool={tool} size={36} />
                <span>{TOOLS[tool].name}</span>
              </button>
            </li>
          ))}
        </ul>
        {/* Always in the same order, so that React keeps what is inside a window when another one comes to the front. */}
        {TOOL_ORDER.filter((tool) => order.includes(tool))
          // Deskside marks messages as read while it is on the screen, so it hides while another window is in front.
          .filter((tool) => tool !== "chat" || front === "chat")
          .map((tool) => <Window key={tool} tool={tool} level={order.indexOf(tool) + 1} front={tool === front} />)}
        <div className={styles.notices} role="status">
          {notices.map((notice) => <NoticeCard key={notice.id} notice={notice} />)}
        </div>
      </div>
      <TaskBar front={front} windows={order} />
    </div>
  );
}
