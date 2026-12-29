# Invented web

**Owner:** the Invented web session (step 4).

**Covers:** WEB-1 to WEB-6 and OFF-7.

## Receives

- `address` and `onNavigate` for a page, and `onClose` for the notebook.
- The pages in `pages/`, in the format of [docs/web-page-format.md](../../docs/web-page-format.md).

## Provides

- `WebPage`: everything in the Browser window except the bank's test site. This includes Lookabout, Heap Underflow, blogs, documentation, a page for addresses that do not exist, and one for websites that the bank blocks (PC-7, `src/shared/blocked-sites.ts`).
- `Notebook`: the training notebook.
- The event `web/searched`.

## May not touch

Every other folder. The address bar and the back button belong to Computer.

## What Computer needs to know

- `WebPage` scrolls by itself. Give it a box with a definite height. It is made for 900 by 560 pixels and more.
- An address can hold a search: `lookabout.example/search?q=nullable+date&page=2`. Show it in the address bar like any other address.
- `WebPage` takes whatever the player typed, with or without `http://`, and with capital letters. Text that is no address, such as `c# null date`, gets a button that searches for it.
- Every link and search calls `onNavigate`, so the back button works with a plain list of addresses. The page remembers how far the player had read.

## How it works

```
pages/*.md ──► pages.ts ──► search.ts ──► lookabout/        the search engine
                   └──────► sites/index.ts ──► one design for each website
notebook/notes.tsx ───────► notebook/Notebook.tsx            the training notebook
```

- **The search knows only what a visitor can read.** `usefulness`, `foundBy` and `leadsTo` are not in its index. If a page is hard to find, change the words on the page.
- **A new page** needs a file in `pages/`. The start of its name (`mission-1-` to `mission-7-`, `tools-`, `other-`) says which group it counts for. A new website also needs a name in `site-names.ts` and a design in `sites/index.ts`.
- **Tables** are blocks that start with ` ```table `, with bars between the cells and `\|` for a real bar. The Markdown reader has no tables of its own.
- **Private data**, saved with the game: visited addresses, how far down each page the player was, and the open page of the notebook.

## Tests

- `pages.test.ts` counts what WEB-1, WEB-2, WEB-3 and WEB-6 ask for. `search.test.ts` types every `foundBy` into the real search (WEB-5).
- `samples/` proves that the code on the pages does what the pages say. SQL runs in the game's SQLite, and TypeScript and React in the real compiler with strict rules.
- C# runs in the real compiler too, which needs the .NET SDK. The results are stored in `samples/csharp-results.json`. When C# on a page changes, the next `npm run check -- tests` runs it again and updates that file, so commit the file as well.
- `browser-check.ts` uses the web and the notebook in Chrome: `npm run check -- folders invented-web`.

## For the authors of missions

`leadsTo` names answers of missions that others are writing at the same time. Their ids are agreed in `ANSWER_IDS` in `src/shared/missions.ts`. Some pages use names from the bank's code: `account.ClosedOn` in mission 1, `transactions`, `PostedAt`, `monthStart` and `monthEnd` in mission 2, and `customer.lastContacted` and `<th>Last contacted</th>` in mission 3.

## Optional printer exercise

On a new day after at least one previous ticket arrived, the notebook can open `PrinterPractice`. It sends only valid job sequences to the desk. The comparison in `src/shared/printer.ts` derives each tray, identifies the first disagreement and supports undo and replay. It makes no web or compiler request. The current sequence and one saved example live for this day.
