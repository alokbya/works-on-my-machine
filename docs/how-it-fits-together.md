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
| Keep your own data | `useOwnData("office")` in a component, or `own` in `start` |
| Read a mission's text, hints or messages | `game.missions["mission-1"]` |
| Put the player's name or pronouns in a text | `writeAbout(state.player, "{They} {is\|are} new.")` |

- **An event can be refused.** Walking away during the first standup is not possible (DAY-5), so `send` returns `false`, nothing changes and nobody hears the event. The rules are in `src/core/rules.ts`.
- **Use story time for anything the player waits for.** Save the minute when it is due, such as `arrivesAt`, and compare it on `clock/minute-passed`. A `setTimeout` is lost when the page reloads.
- **Respect `state.clock.paused`.** While paused, the page ignores clicks, but your own animations and keyboard listeners keep running unless you stop them.
- **Load heavy libraries later.** Import Three.js, Monaco or TypeScript with `lazy()` or `import()`, not at the top of `index.tsx`. Otherwise the first screen waits for them.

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
5. List every outside asset in [CREDITS.md](../CREDITS.md), also in a separate pull request if others are working at the same time.
