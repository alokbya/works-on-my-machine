# Computer

**Owner:** steps 3 and 5. Section 10 of INTENT.md gives the desktop, Mail, Tickets, the Browser window and the bank's test site to no step 4 session, so no step 4 session changes this folder.

**Covers:** PC-1, PC-4, and the bank's test site.

## Receives

- `state.computer`: the open tool, the browser's address and the commit on the test site.
- Components from other folders with `useParts()`: `Studio`, `Rowkeeper`, `BuildMule`, `Chat`, `WebPage` and `Preview`.
- The services `csharp`, `database` and `repository`, to run the bank's app: `repository.filesAt(commit)` → `csharp.openPage(…)` → `Preview`.

## Provides

- `Screen`: everything on the monitor. The Office folder decides where it goes.
- Events: `computer/tool-opened`, `computer/tool-closed`, `browser/navigated`, `site/page-opened`, `mission/ticket-closed`.

## May not touch

Every other folder. The Browser window shows `WebPage` for every address except the test site's, which is `TEST_SITE` in `src/shared/state.ts`.
