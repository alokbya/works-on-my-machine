# React preview

**Owner:** the React preview session (step 4).

**Covers:** PC-2 and PC-3 for React and TypeScript, and what mission 3 needs.

```
the bank's files ──► background worker: TypeScript ──► JavaScript ──► sandboxed frame: React draws the page
                              │                                                │
                              ▼                                                ▼
                     TypeScript's messages                     text, links, and crashes with the player's own line
```

## Receives

- The bank's files, the name of the TSX file to draw, and the page's data, as values. It does not read the state. [docs/mission-format.md](../../docs/mission-format.md) says how a page uses its data and what it may import.
- `onNavigate` and `onError`, to tell the test site about a clicked link or a crash.
- `onRightClick`, for the menu of a right-click (PC-10). The game cannot see the mouse inside the frame, so the frame reports the place and the selected text. When the player asked for the browser's own menu, `useContextMenu()` says so, and the frame lets the next right-click through.

## Provides

- `Preview`: one page of the bank's app in a sandboxed frame. The test site shows it. When the files or the data change, the new page replaces the old one in one step. Equal files and data in new objects change nothing.
- The service `react`: `check` returns TypeScript's own messages, `describeName` says what the name at a place is, and `render` returns the text of a page for the mission checks.
- No events.

`onError` and `render` describe a crash in several lines, so show the text with its line breaks:

```
TypeError: Cannot read properties of null (reading 'slice')
   at formatDay (CustomerList.tsx:6:15)
   at CustomerList (CustomerList.tsx:30:22)
```

After a crash while drawing, the page is empty, as in a real browser, and only `onError` says why. After a crash in a click, the page stays.

## May not touch

Every other folder.

## How strict TypeScript is

`strict` is on, as [docs/mission-format.md](../../docs/mission-format.md) says. Mission 3 and the invented web's pages about it depend on that:

| The player writes | TypeScript says |
|---|---|
| The blog's `function formatDay(text)` | TS7006: Parameter 'text' implicitly has an 'any' type |
| A column for a field that the interface does not have | TS2339: Property 'lastContacted' does not exist on type 'Customer' |
| `text: string` or `text: any`, and no thought for an empty date | Nothing. The page crashes for a customer who was never contacted |
| `text: string \| null`, and no thought for an empty date | TS18047: 'text' is possibly 'null' |

TypeScript of 2015 could not warn about `null` at all: that came with version 2.0 in 2016. To play it that way, set `strictNullChecks: false` in `compiler/check.ts`, and change the invented web's pages that promise the warning.

## The player's code stays in the frame

- **Never add `allow-same-origin`** to the frame. The player's code could then read the save.
- `frame/lock-down.ts` closes what the sandbox leaves open: loading scripts from the game's own site, and direct connections to other computers.
- The page can leave by itself with `location.href = …`. The browser refuses other sites. An address on the game's own site gets one request, and then the preview closes the frame and says so in `onError`.
- `browser-check.ts` tries 28 ways out.

## Endless loops

Measured on 24 December 2026 with Chrome 158 and Edge 159 on Windows:

| | A frame that is busy for 3 seconds |
|---|---|
| Chrome and Edge as they are | Holds up the game for 0.02 seconds. The frame has its own process |
| The same without `IsolateSandboxedIframes`, the browser's feature that does this | Holds up the game for all 3 seconds |

So two things stop the player's code:

1. **A guard inside the code**, which works in both cases. `compiler/stop-endless-code.ts` adds a call to every loop and every function. The call throws after one second, or after a million rounds. The player sees the line of the loop.
2. **The game closes a frame that does not answer** for four seconds. This is for what the guard cannot see: code that the player's code makes from text, and a regular expression that never ends. It needs a frame with its own process. Chrome needs up to ten seconds to end that process, so the next page takes about twelve seconds.

What is left: in a browser where the frame shares the game's thread, the second kind of loop still freezes the game. Firefox and Safari have not been tried.

## Good to know

- To see `Preview` in the game, open the Browser window and send `{ type: "browser/navigated", address: "test.thirdprairie.example/customers/2" }` with `window.game`.
- `frame/main.ts` runs inside the frame. `tooling/vite-plugins.ts` builds it as one script with everything it imports. The script sends `{ type: "ready" }` when it can receive messages. Keep that message: `npm run check -- libraries` waits for it.
- TypeScript loads at the first use: 1 MB for the compiler, and 0.5 MB more for the type definitions at the first `check` (compressed).
- Times on the owner's computer, for the customer list: the first check takes 0.8 seconds with loading, and took 2.3 while other work kept the computer busy. After that, checking takes 0.03 to 0.13 seconds and drawing 0.03 to 0.09. With `npm run dev`, `render` takes 0.2, because the development server builds the frame's script each time.
- A test can import `check` from `compiler/check.ts`, because Vitest understands `import.meta.glob`. A script that runs with plain `node` cannot.
- The frame passes Escape and the function keys on to the game, because the game hears no keys while the frame has the focus. The office needs F9.
- React's small build has numbers in place of messages. `crash.ts` writes the ones that a page can cause in full.
- `check-page/` is a page for `browser-check.ts` only. The website does not contain it.
