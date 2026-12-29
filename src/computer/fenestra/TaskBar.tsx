// The task bar: the start menu, a button for each open window, and next to the clock what the player should not miss.

import { useRef, useState } from "react";
import type { ToolId } from "../../shared/computer.ts";
import { useContextMenu } from "../../shared/context-menu.ts";
import { useGame, useGameState, useOwnData, useParts } from "../../shared/hooks.ts";
import { formatTime } from "../../shared/time.ts";
import { FenestraIcon, ToolIcon } from "../icons.tsx";
import { useUnreadMail } from "../mail/messages.ts";
import { type ComputerState, TOOLS } from "../state.ts";
import { inTaskBar, minimizeAll, minimizeWindow, useOpen, useWindowItems } from "../windows.ts";
import { StartMenu } from "./StartMenu.tsx";
import css from "./TaskBar.module.css";

/** Always there, so that a new message is not missed while its window is closed. */
function TrayIcon({ tool, unread }: { readonly tool: ToolId; readonly unread: number }) {
  const open = useOpen();
  const text = `${TOOLS[tool].name}, ${unread === 0 ? "nothing" : unread} unread`;
  return (
    <button type="button" aria-label={text} title={text} onClick={() => open(tool)}>
      <ToolIcon tool={tool} size={18} />
      {unread > 0 && <span className={css.count}>{unread}</span>}
    </button>
  );
}

export function TaskBar() {
  const game = useGame();
  const open = useOpen();
  const { music } = useParts();
  const [state, own] = useOwnData<ComputerState>("computer");
  const [menu, setMenu] = useState(false);
  const start = useRef<HTMLButtonElement>(null);
  const front = useGameState(({ computer }) => computer.openTool);
  const unreadChat = useGameState(({ people }) => people.unreadMessages);
  const unreadMail = useUnreadMail();
  const contextMenu = useContextMenu();
  const windowItems = useWindowItems();
  const windows = inTaskBar(state, front);
  const time = useGameState(({ clock }) => formatTime(clock.minutes));
  const day = useGameState(({ clock }) => clock.day);

  return (
    <>
      {menu && <StartMenu onClose={() => { setMenu(false); start.current!.focus(); }} />}
      <nav
        className={css.taskBar}
        aria-label="Task bar"
        onPointerDownCapture={(event) => !start.current!.contains(event.target as Node) && setMenu(false)}
        onContextMenu={(event) => contextMenu.open(event, [{ label: "Show the desktop", disabled: windows.length === 0, run: () => minimizeAll(game, own) }])}
      >
        <button ref={start} type="button" className={css.start} aria-label="Fenestra" aria-expanded={menu} onClick={() => setMenu(!menu)}>
          <FenestraIcon size={24} />
        </button>
        <ul aria-label="Open windows">
          {windows.map((tool) => (
            <li key={tool}>
              {/* As everywhere, a click on the window in front puts it away. */}
              <button
                type="button"
                aria-pressed={tool === front}
                title={TOOLS[tool].name}
                onClick={() => tool === front ? minimizeWindow(game, own, tool) : open(tool)}
                onContextMenu={(event) => contextMenu.open(event, windowItems(tool))}
              >
                <ToolIcon tool={tool} size={20} />
                <span>{TOOLS[tool].name}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className={css.tray}>
          <music.Tray onOpen={() => open("music")} />
          <TrayIcon tool="chat" unread={unreadChat} />
          <TrayIcon tool="mail" unread={unreadMail} />
          <p className={css.clock}>
            <span>{time}</span>
            <span>{day === "tuesday" ? "Tue 11/17/2015" : "Wed 11/18/2015"}</span>
          </p>
        </div>
      </nav>
    </>
  );
}
