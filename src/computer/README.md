# Computer

**Owner:** step 3, then step 5. Section 10 of INTENT.md gives the desktop, Mail, Tickets, the Browser window and the bank's test site to no step 4 session, so no step 4 session changes this folder.

**Covers:** PC-1, PC-4, PC-5, the blue screen and the restart (PC-6), the start menu and the task bar (PC-7), Files (PC-8), sleep, restart and shutdown (PC-9), the menus of a right-click (PC-10), and the bank's app in the Browser window: on the test site, and on the player's own machine.

## Receives

- `state.computer`: the open tool, the browser's address and the commit on the test site, which is `null` until Developer tools has set up the bank's code.
- `state.missions` and `game.missions`, for the tickets. Story starts each mission. A mission that is `waiting` has no ticket yet.
- Components from other folders with `useParts()`: `Studio`, `Rowkeeper`, `BuildMule`, `PullRequests`, `Chat`, `WebPage` and `Preview`, and from the Music folder `Player` for a window and `Tray` for the task bar (OFF-9).
- `chat/message-received` and `state.people.unreadMessages`, for a notice and a count while Deskside is closed (PPL-1). `build-mule/finished`, `pull-request/commented` and `mission/started` give a notice too.
- The services `csharp`, `database`, `repository` and `react`, to run the bank's app: `repository.filesAt(commit)` → `csharp.openPage(…)` → `Preview`. On the player's own machine the files come from `repository.workingFiles()`, and `react.check(…)` looks for mistakes first, because Build Mule has not done that yet. When the player clicks a link inside a page, `Preview` calls `onNavigate`, and the Browser window goes to that address of the test site.
- The service `disk`: the player's files, for Files, Blotter and the icons of the folder Desktop (`useDisk()`). `disk/opened` asks for the program of a file or a folder. This folder opens Files and Blotter, and Developer tools opens Studio.
- `state.computer.power`: what the player did with the start menu's power options. `computerPhase` in `src/shared/state.ts` says what the monitor shows, after a crash or because of the player.
- `state.computer.crash`: whether a crash is planned today, and its phase. The game chooses it when a day starts. `code/build-started`, `code/built` and the events of Build Mule say when it has to wait.

## Provides

- `Screen`: everything on the monitor. The Office folder decides where it goes and gives it a box of at least 900 by 560 pixels.
- Events: `computer/tool-opened`, `computer/tool-closed`, `computer/crashed`, `computer/restarting`, `computer/ready`, `power/asleep`, `power/awake`, `power/off`, `power/starting`, `power/on`, `disk/opened`, `browser/navigated`, `site/page-opened`, `mission/ticket-closed`, `mission/closed-early`, `story/names-changed`.

## May not touch

Every other folder. The Browser window shows `WebPage` for every address except the bank's three, `TEST_SITE`, `LOCAL_SITE` and `REQUESTS_SITE` in `src/shared/state.ts`. The last one is `PullRequests` from Developer tools.

## Files

| File | What it does |
|---|---|
| `Screen.tsx` | Desktop, windows, notices |
| `windows.ts` | Opens, minimizes and closes windows, and knows their order |
| `fenestra/` | The task bar, the start menu, and the menu of a right-click. `today.ts` has the news, the horoscope and the stocks |
| `state.ts` | What this folder saves, and the size and place of each window |
| `start.ts` | Keeps track of windows, the browser's history and notices, also while nobody looks at the monitor |
| `PowerScreens.tsx` | The blue screen, the start, and the dark monitor. `start.ts` decides when a crash comes and when a start is finished |
| `mail/messages.ts` | Every email. All of them are background |
| `Tickets.tsx` | The tickets, and why one cannot be closed yet. What closing means is in `src/shared/tickets.ts`, because `hitch` in Rash does it, too |
| `blotter/` | The player's notepad. `sheets.ts` has its rules |
| `files/` | The file explorer, and `FilePicker.tsx`, which asks where to save |
| `browser/` | The address bar, and the bank's app with its error pages |
| `browser-check.ts` | Plays mission 1 like a person. `checks/play.ts` has the helpers, for example to paste code into the editor |
| `fenestra/browser-check.ts` | The menus of a right-click, with mouse and keyboard. `browser-check.ts` runs it |

## Good to know

- **A new mission needs no change here.** Its ticket appears when Story starts it. A link in a ticket is Markdown with an address such as `test.thirdprairie.example/customers/2`.
- Several windows can be open. The front one is `state.computer.openTool`, and the others stay as they are behind it.
- A minimized window is still there, but not visible. So nothing in it gets lost, and its frame does not load again.
- Deskside is the exception: it is only on the screen while it is in front, because it marks messages as read while it is there.
- The test site shows the commit from the moment when the page was opened. The player reloads to see a new one, as on a real site.
- **Something new on the screen gets a menu** with `onContextMenu={(event) => menu.open(event, […])}` and `useContextMenu()` from `src/shared/context-menu.ts`. Copy, paste, the search and "Browser's own menu" come by themselves. Without it, the place has only those.
- The menu is a part of the desktop, so it disappears together with the desktop: when the player looks away, or when the computer crashes, sleeps or is turned off. A pause closes it too.
- An old page stays on the screen until the next one has arrived, so `Preview` keeps its frame.

## Desk links

Tickets can pick a subject. Blotter hands a single line to the desk as a draft, where the player checks the ticket and confirms the pin. Pins are private to the day. A desk inspection makes the underlying screen inert. Fenestra handles keyboard context menus even in browsers that omit the native keyboard event for a menu. The code editor keeps its own bindings.
