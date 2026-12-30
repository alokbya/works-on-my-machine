// The Browser window: an address bar over the invented web and the bank's app.

import { type FormEvent, useEffect, useState } from "react";
import { copyText } from "../../shared/clipboard.ts";
import { type MenuItem, useContextMenu } from "../../shared/context-menu.ts";
import { useGame, useGameState, useOwnData, useParts } from "../../shared/hooks.ts";
import { BROWSER_HOME, LOCAL_SITE, REQUESTS_SITE, TEST_SITE } from "../../shared/state.ts";
import type { ComputerState } from "../state.ts";
import { BankSite, type Site } from "./BankSite.tsx";
import styles from "./Browser.module.css";
import { useHistoryButtons } from "./useHistoryButtons.ts";

const BANK_SITES: readonly Site[] = [TEST_SITE, LOCAL_SITE];

const BOOKMARKS = [
  { name: "Lookabout", address: BROWSER_HOME },
  { name: "Customer lookup (test site)", address: `${TEST_SITE}/customers` },
  { name: "Customer lookup (your machine)", address: `${LOCAL_SITE}/customers` },
  { name: "Pull requests", address: REQUESTS_SITE },
];

/** "http://Test.ThirdPrairie.example/customers/" → "test.thirdprairie.example/customers" */
function cleanAddress(typed: string): string {
  return typed.trim().replace(/^[a-z]+:\/\//i, "").replace(/\/+$/, "").toLowerCase();
}

export function BrowserWindow() {
  const game = useGame();
  const { developerTools, inventedWeb } = useParts();
  const [{ browser }, own] = useOwnData<ComputerState>("computer");
  const address = useGameState((state) => state.computer.browserAddress);
  const [typed, setTyped] = useState(address);
  /** Counts how often the player pressed Reload. */
  const [visit, setVisit] = useState(0);
  useEffect(() => setTyped(address), [address]);

  const go = (next: string) => game.send({ type: "browser/navigated", address: next });
  const step = (by: number) => {
    const at = browser.at + by;
    own.setState({ ...own.getState(), browser: { ...browser, at } });
    go(browser.history[at]!);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = cleanAddress(typed);
    if (next === address) {
      setVisit(visit + 1);
    } else if (next) {
      go(next);
    }
  };

  const menu = useContextMenu();
  const canGoBack = browser.at > 0;
  const canGoForward = browser.at < browser.history.length - 1;
  useHistoryButtons(
    () => { if (canGoBack) step(-1); },
    () => { if (canGoForward) step(1); },
  );
  const reload = () => setVisit(visit + 1);
  const pageItems: readonly MenuItem[] = [
    { label: "Back", disabled: !canGoBack, run: () => step(-1) },
    { label: "Forward", disabled: !canGoForward, run: () => step(1) },
    { label: "Reload", run: reload },
    { label: "Copy this page's address", run: () => void copyText(address) },
  ];
  /** The links of the invented web only exist inside the game. */
  const linkItems = (target: EventTarget): readonly MenuItem[] => {
    const to = target instanceof Element && target.closest<HTMLElement>("[data-address]")?.dataset["address"];
    return to ? [{ label: "Open the link", run: () => go(to) }, { label: "Copy the link's address", run: () => void copyText(to) }, "line"] : [];
  };

  const isAt = (name: string) => address === name || address.startsWith(`${name}/`);
  const site = BANK_SITES.find(isAt);
  return (
    <div className={styles.browser}>
      <form className={styles.bar} onSubmit={submit}>
        <button type="button" aria-label="Back" disabled={!canGoBack} onClick={() => step(-1)}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2.200" /></svg>
        </button>
        <button type="button" aria-label="Forward" disabled={!canGoForward} onClick={() => step(1)}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2.200" /></svg>
        </button>
        <button type="button" aria-label="Reload" onClick={reload}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.500-3.500M13 1.500v3.500H9.500" fill="none" stroke="currentColor" strokeWidth="1.800" /></svg>
        </button>
        <input aria-label="Address" value={typed} spellCheck={false} onChange={(event) => setTyped(event.target.value)} onFocus={(event) => event.target.select()} />
        <button type="submit">Go</button>
      </form>
      <nav className={styles.bookmarks} aria-label="Bookmarks">
        {BOOKMARKS.map(({ name, address: bookmark }) => (
          <button key={bookmark} type="button" onClick={() => bookmark === address ? reload() : go(bookmark)}>{name}</button>
        ))}
      </nav>
      <div className={styles.page} onContextMenu={(event) => menu.open(event, [...linkItems(event.target), ...pageItems])}>
        {site
          ? (
            <BankSite
              key={site}
              site={site}
              visit={visit}
              path={address.slice(site.length) || "/"}
              onNavigate={(path) => go(cleanAddress(site + path))}
              onRightClick={(place) => menu.open(place, pageItems)}
            />
          )
          : isAt(REQUESTS_SITE)
            ? <developerTools.PullRequests key={visit} path={address.slice(REQUESTS_SITE.length) || "/"} onNavigate={(path) => go((REQUESTS_SITE + path).replace(/\/$/, ""))} />
            : <inventedWeb.WebPage key={`${visit} ${address}`} address={address} onNavigate={go} />}
      </div>
    </div>
  );
}
