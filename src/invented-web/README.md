# Invented web

**Owner:** the Invented web session (step 4).

**Covers:** WEB-1 to WEB-6 and OFF-7.

## Receives

- `address` and `onNavigate` for a page, and `onClose` for the notebook.
- The pages in `pages/`, in the format of [docs/web-page-format.md](../../docs/web-page-format.md).

## Provides

- `WebPage`: everything in the Browser window except the bank's test site. This includes Lookabout, Heap Underflow, blogs, documentation, and a page for addresses that do not exist.
- `Notebook`: the training notebook.
- The event `web/searched`.

## May not touch

Every other folder. The address bar and the back button belong to Computer.

## Good to know

- `leadsTo` names answers of missions that others are writing at the same time. Their ids are agreed in `ANSWER_IDS` in `src/shared/missions.ts`.
- Read pages with `import.meta.glob("./pages/*.md", { query: "?raw", import: "default" })` and `readWebPage`. Leave out `example-greeting.md`.
- `foundBy` lists searches that must find each page. Test them with your real search (WEB-5).
- Your own tests should also count what WEB-2, WEB-3 and WEB-6 ask for. The format check does not.
