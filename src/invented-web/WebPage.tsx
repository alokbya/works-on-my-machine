// Everything in the Browser window except the bank's test site: the search engine, every website, and addresses that
// lead nowhere.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { type BlockedSite, blockedSite } from "../shared/blocked-sites.ts";
import { useGame, useOwnData } from "../shared/hooks.ts";
import type { WebPageProps } from "../shared/parts.ts";
import { BROWSER_HOME } from "../shared/state.ts";
import { searchAddress } from "../shared/web-search.ts";
import { hostOf, readSearch, tidyAddress, looksLikeAddress } from "./addresses.ts";
import { ResultsPage, StartPage } from "./lookabout/Lookabout.tsx";
import { Markdown } from "./Markdown.tsx";
import { NavigationContext, useNavigation } from "./navigation.tsx";
import { pageAt } from "./pages.ts";
import { SITE_NAMES } from "./site-names.ts";
import { siteDesigns } from "./sites/index.ts";
import type { WebState } from "./state.ts";
import css from "./WebPage.module.css";

/** `typed` is the address before it was tidied, because "c# null" is a search and not half an address. */
function NoSuchSite({ address, typed }: { readonly address: string; readonly typed: string }) {
  const { go } = useNavigation();
  const isAddress = looksLikeAddress(address) && !/\s/.test(typed.trim());
  return (
    <main className={css.nowhere}>
      <h1>{isAddress ? "This page can’t be found" : "That is not an address"}</h1>
      <p>
        {isAddress
          ? <>The browser looked for <strong>{hostOf(address)}</strong> and nobody answered. Check the address for typing mistakes. After that, check whether the website is simply gone. It happens.</>
          : <>An address looks like <strong>{BROWSER_HOME}</strong>. If you wanted to look for something, Lookabout can do that.</>}
      </p>
      <button type="button" onClick={() => go(isAddress ? BROWSER_HOME : searchAddress(typed))}>
        {isAddress ? "Go to Lookabout" : `Look for “${typed.trim()}”`}
      </button>
    </main>
  );
}

/** What the bank's network answers instead of a website that is not for work (PC-7). */
function Blocked({ address, site: { name, category } }: { readonly address: string; readonly site: BlockedSite }) {
  const { go } = useNavigation();
  return (
    <main className={css.blocked}>
      <p className={css.department}>Third Prairie Savings Bank, Information Technology</p>
      <h1>This website is not available on the work network</h1>
      <dl>
        <dt>Website</dt><dd>{name}</dd>
        <dt>Address</dt><dd>{address}</dd>
        <dt>Category</dt><dd>{category}</dd>
        <dt>Computer</dt><dd>Asset 0417</dd>
      </dl>
      <p>If you need this website for your work, fill in form NW-12 and bring it to the IT desk. An answer takes nine business days. So far, the answer has been no.</p>
      <p>If you typed the address by accident, no action is needed. It has been written down anyway.</p>
      <button type="button" onClick={() => go(BROWSER_HOME)}>Go to Lookabout</button>
    </main>
  );
}

function Contents({ address, typed }: { readonly address: string; readonly typed: string }) {
  const search = readSearch(address);
  if (search?.query) {
    return <ResultsPage key={address} {...search} />;
  }
  const host = hostOf(address.replace(/\?.*$/s, ""));
  if (host === BROWSER_HOME) {
    return <StartPage />;
  }
  const blocked = blockedSite(host);
  if (blocked) {
    return <Blocked address={address} site={blocked} />;
  }
  const Site = siteDesigns[host];
  if (!Site) {
    return <NoSuchSite address={address} typed={typed} />;
  }
  const page = pageAt(address);
  return page
    ? <Site address={address} page={page}><Markdown>{page.body}</Markdown></Site>
    : <Site address={address} page={null} />;
}

export default function WebPage({ address: typed, onNavigate }: WebPageProps) {
  const game = useGame();
  const [state, own] = useOwnData<WebState>("invented-web");
  const address = tidyAddress(typed);
  const box = useRef<HTMLDivElement>(null);

  const go = useCallback((next: string) => {
    const query = readSearch(next)?.query;
    if (query) {
      game.send({ type: "web/searched", query });
    }
    const { [next]: _top, ...scrolled } = own.getState().scrolled;
    own.setState({ ...own.getState(), scrolled });
    if (next === address) {
      box.current?.scrollTo(0, 0);
    }
    onNavigate(next);
  }, [address, game, own, onNavigate]);

  useEffect(() => {
    const { visited } = own.getState();
    if (!visited.includes(address)) {
      own.setState({ ...own.getState(), visited: [...visited, address] });
    }
  }, [address, own]);

  // The player often comes back from the code editor in the middle of an answer, so the page opens where they were.
  useLayoutEffect(() => {
    const element = box.current!;
    const saved = own.getState().scrolled[address] ?? 0;
    element.scrollTop = saved;
    let top = saved;
    let timer: number | undefined;
    const save = () => {
      clearTimeout(timer);
      if (top !== (own.getState().scrolled[address] ?? 0)) {
        own.setState({ ...own.getState(), scrolled: { ...own.getState().scrolled, [address]: top } });
      }
    };
    const onScroll = () => {
      top = Math.round(element.scrollTop);
      clearTimeout(timer);
      timer = window.setTimeout(save, 250);
    };
    element.addEventListener("scroll", onScroll);
    return () => {
      element.removeEventListener("scroll", onScroll);
      save();
    };
  }, [address, own]);

  const navigation = useMemo(() => ({ address, go, visited: new Set(state.visited) }), [address, go, state.visited]);
  const host = hostOf(address.replace(/\?.*$/s, ""));
  return (
    <NavigationContext value={navigation}>
      <div ref={box} className={css.page} data-testid="web-page" data-site={SITE_NAMES[host] ?? host}>
        <Contents address={address} typed={typed} />
      </div>
    </NavigationContext>
  );
}
