# How the folders work together

```
player clicks → a folder sends an event → the rules change the shared state → every folder hears the event
                                                      └──────► the game saves
```

Folders never import each other. They share four things, all defined in `src/shared`.

| | What it is | Defined in |
|---|---|---|
| **State** | What everyone may read: the time, the stage of the day, where the player is, the missions, the team's opinion | `state.ts` |
| **Events** | What happened, such as `player/moved-to`. The only way to change the state | `events.ts` |
| **Services** | Work that one folder does for others, such as compiling C# | `computer.ts` |
| **Parts** | The components that each folder must provide | `parts.ts` |

## Building a part

Each folder exports one part from its `index.tsx`. Now it holds placeholders. Replace them and keep the type: if TypeScript accepts your part, the rest of the game can use it.

| You need to | Use |
|---|---|
| Read the state in a component | `useGameState((state) => state.clock.minutes)` |
| Send an event | `useGame().send({ type: "player/moved-to", place: "desk" })` |
| React to events | `game.listen((event) => …)` in your part's `start` |
| Show another folder's component | `useParts().inventedWeb` |
| Offer a menu for a right-click on the computer | `onContextMenu={(event) => menu.open(event, […])}` with `useContextMenu()` |
| Keep your own data | `useOwnData("office")` in a component, or `own` in `start` |
| Read a mission's text, hints or messages | `game.missions["mission-1"]` |
| Read a coworker's pull request, and how far it is | `game.coworkerRequests["nightly-job-118"]` and `state.coworkerRequests` |
| Put the player's name or pronouns in a text | `writeAbout(state.player, "{They} {is\|are} new.")` |

- **An event can be refused.** Walking away during the first standup is not possible (DAY-5), so `send` returns `false`, nothing changes and nobody hears the event. The rules are in `src/core/rules.ts`.
- **An event that you send while you hear another one waits** until every folder has heard the first. Until then, `getState()` does not show it. `send` already tells you whether it will be accepted.
- **Use story time for anything the player waits for.** Save the minute when it is due, such as `arrivesAt`, and compare it on `clock/minute-passed`. A `setTimeout` is lost when the page reloads.
- **Respect `state.clock.paused`.** While paused, the page ignores clicks, but your own animations and keyboard listeners keep running unless you stop them.
- **Share the keyboard.** Listen to keys only while your part has the player's attention: Office while the player looks around the room with empty hands, the phone while it is in the player's hand. Ignore keys that go to a text field.
- **Load heavy libraries later.** Import Three.js, Monaco or TypeScript with `lazy()` or `import()`, not at the top of `index.tsx`. Otherwise the first screen waits for them.

## What your part looks like

- Use CSS modules, such as `Office.module.css`. A global style would change the other folders too. `src/app/style.css` styles only the page's frame and the placeholders.
- The page has four layers, from back to front: the office with the monitor, what the player holds, coworkers, the story. Your component fills its layer. Clicks go through the empty parts of a layer.

## Working while the other folders are placeholders

`npm run dev` has two things that the real website does not have:

- `window.game`, in the browser's console. It puts the game in any situation: `game.send({ type: "visit/started", person: "diane", arrivesAt: 545 })`.
- The example mission in place of mission 1, until mission 1 is written. It starts after the first standup, so there are messages, hints and a ticket to work with.

Two kinds of checks can live in your folder. `npm run check` finds them without a change to any shared file.

| File | What it is |
|---|---|
| `*.test.ts` | A test without a browser. It may import `createGame` from `src/core/game.ts` and `parts` from `src/app/parts.ts`, to play the real rules |
| `browser-check.ts` | A check in Chrome. It starts at 9 am with the player at the desk and mission 1 open, and may import from `checks/` |

```ts
// src/office/browser-check.ts
import assert from "node:assert/strict";
import type { RunFolderCheck } from "../../checks/folder-browser.ts";
import { state } from "../../checks/window-game.ts";

const run: RunFolderCheck = async ({ page, check }) => {
  await check("The player can walk to the coffee machine", async () => {
    await page.keyboard.press("KeyW");
    assert.equal((await state(page)).player.place, "coffee-machine");
  });
};
export default run;
```

`npm run check -- folders office` runs only this one. The website's own check uses no folder's buttons, so replacing a placeholder does not break it.

## Saving

The game saves after every event and every change of a part's own data. One save holds the shared state, each part's data and each part's files, so they always match.

- Own data must be plain data. Large or binary things, such as the Git repository and the database, go in `own.files`.
- When you change the shape of your own data, raise your part's `stateVersion`. When the shared state changes shape, raise `SAVE_FORMAT` in `src/core/save.ts`. An older save then no longer opens, and the player is asked before it is deleted.
- Only one tab can play at a time. A second tab waits until the first one closes.
- The clock stands still while the player looks at another tab.

## Rules for every folder

1. Change only your own folder. Shared types change in a separate pull request, never inside a feature.
2. Import only from your own folder and from `src/shared`. A test checks this.
3. A new package also needs a separate pull request, because all folders share `package.json`. Everything that section 9 of INTENT.md names is already installed.
4. The page cannot load anything from another site. `tooling/security-policy.ts` holds the rules, and the browser blocks the rest. Some helpers in drei download fonts or lighting from elsewhere, so give them local files.
5. List every outside asset in [CREDITS.md](../CREDITS.md) under your folder's heading. This is the one shared file that every folder may change.
