# React preview

**Owner:** the React preview session (step 4).

**Covers:** PC-2 and PC-3 for React and TypeScript, and what mission 3 needs.

## Receives

- The bank's files, the name of the TSX file to draw, and the page's data, as values. It does not read the state.

## Provides

- `Preview`: one page of the bank's app in a sandboxed frame. The test site shows it.
- The service `react`: `check` returns TypeScript's own messages, and `render` returns the text of a page for the mission checks.
- No events.

## May not touch

Every other folder.

## Good to know

- `frame/main.ts` runs inside the frame. `tooling/vite-plugins.ts` builds it as one script with everything it imports, so it can include React.
- The frame can talk to the game only with `postMessage`. Never add `allow-same-origin` to the frame: the player's code could then read the save. `npm run check -- libraries` checks this.
- The frame may run code from text, for example with `new Function`. The game's own page may not.
- An endless loop inside the frame may freeze the whole tab, because browsers do not always give a sandboxed frame its own process. This is not tested. If it happens, say so in the pull request.
