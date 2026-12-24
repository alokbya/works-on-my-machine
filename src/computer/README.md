# Computer

**Owner:** step 3, then step 5. Section 10 of INTENT.md gives the desktop, Mail, Tickets, the Browser window and the bank's test site to no step 4 session, so no step 4 session changes this folder.

**Covers:** PC-1, PC-4, and the bank's test site.

## Receives

- `state.computer`: the open tool, the browser's address and the commit on the test site, which is `null` until Developer tools has set up the bank's code.
- `state.missions` and `game.missions`, for the tickets. Story starts each mission. A mission that is `waiting` has no ticket yet.
- Components from other folders with `useParts()`: `Studio`, `Rowkeeper`, `BuildMule`, `Chat`, `WebPage` and `Preview`.
- `chat/message-received` and `state.people.unreadMessages`, for a notification and a count while Deskside is closed (PPL-1). Computer shows both, whatever window is open.
- The services `csharp`, `database` and `repository`, to run the bank's app: `repository.filesAt(commit)` → `csharp.openPage(…)` → `Preview`. When the player clicks a link inside a page, `Preview` calls `onNavigate`, and the Browser window goes to that address of the test site.

## Provides

- `Screen`: everything on the monitor. The Office folder decides where it goes and gives it a box of at least 900 by 560 pixels.
- Events: `computer/tool-opened`, `computer/tool-closed`, `browser/navigated`, `site/page-opened`, `mission/ticket-closed`.

## May not touch

Every other folder. The Browser window shows `WebPage` for every address except the test site's, which is `TEST_SITE` in `src/shared/state.ts`.
