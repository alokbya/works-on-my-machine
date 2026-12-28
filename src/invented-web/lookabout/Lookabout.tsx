// Lookabout, the search engine: a start page and a page of results.

import { type ReactNode, useMemo } from "react";
import { BROWSER_HOME } from "../../shared/state.ts";
import { searchAddress } from "../../shared/web-search.ts";
import { hostOf, type Search } from "../addresses.ts";
import { count, numberFrom, shortDate } from "../format.ts";
import { Link, useNavigation } from "../navigation.tsx";
import { pages } from "../pages.ts";
import type { Result } from "../search.ts";
import { SITE_NAMES } from "../site-names.ts";
import { POPULAR_SEARCHES, RESULTS_PER_PAGE, search } from "./engine.ts";
import css from "./Lookabout.module.css";

/** The two o's are a pair of field glasses. */
function Logo({ small }: { readonly small?: boolean }) {
  return (
    <span className={small ? css.smallLogo : css.logo} role="img" aria-label="Lookabout">
      <span aria-hidden="true">L</span>
      <svg viewBox="0 0 86 48" aria-hidden="true">
        <path d="M34 18h18v9H34z" fill="#0d4a50" />
        <circle cx="21" cy="25" r="21" fill="#0d4a50" /><circle cx="65" cy="25" r="21" fill="#0d4a50" />
        <circle cx="21" cy="25" r="14" fill="#fdf6e3" /><circle cx="65" cy="25" r="14" fill="#fdf6e3" />
        <circle cx="26" cy="23" r="7" fill="#e8a317" /><circle cx="70" cy="23" r="7" fill="#e8a317" />
      </svg>
      <span aria-hidden="true">kabout</span>
    </span>
  );
}

/** Over a slow connection, this page can arrive while the player already types an address, or code in another window. */
const isTypingElsewhere = () =>
  document.activeElement?.closest("input, textarea, [contenteditable], [role='textbox']") != null;

function SearchForm({ query = "", focus = false }: { readonly query?: string; readonly focus?: boolean }) {
  const { go } = useNavigation();
  return (
    <form
      role="search"
      className={css.form}
      onSubmit={(event) => {
        event.preventDefault();
        const typed = String(new FormData(event.currentTarget).get("q") ?? "").trim();
        if (typed) {
          go(searchAddress(typed));
        }
      }}
    >
      <input name="q" type="search" aria-label="Search the web" defaultValue={query} autoFocus={focus && !isTypingElsewhere()} autoComplete="off" spellCheck={false} />
      <button type="submit">Look</button>
    </form>
  );
}

function Hills() {
  return (
    <svg className={css.hills} viewBox="0 0 1200 230" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle cx="930" cy="70" r="34" fill="#f6cf6b" />
      <path d="M0 150Q180 70 420 140T860 110 1200 150V230H0z" fill="#7fb3a4" />
      <path d="M0 190Q260 110 560 180T1200 160V230H0z" fill="#3f8a80" />
      <g fill="#0d4a50" transform="translate(-130 0)">
        <path d="M250 60h46v26h-46zM244 52h58l-29-20zM254 86h6l-8 80h-7zM286 86h6l9 80h-7zM256 118h34v5h-34z" />
      </g>
      <path d="M132 66h9v12h-9zM146 66h9v12h-9z" fill="#f6cf6b" />
      <path d="M0 215Q300 170 640 210T1200 200V230H0z" fill="#0d4a50" />
    </svg>
  );
}

export function StartPage() {
  const newest = [...pages].filter(({ kind }) => kind !== "question").sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  return (
    <main className={css.start}>
      <div className={css.view}>
        <Hills />
        <Logo />
        <SearchForm focus />
      </div>
      <div className={css.columns}>
        <section>
          <h2>People are looking for</h2>
          <ul>{POPULAR_SEARCHES.map((words) => <li key={words}><Link to={searchAddress(words)}>{words}</Link></li>)}</ul>
        </section>
        <section>
          <h2>Changed this month</h2>
          <ul>
            {newest.map(({ address, title }) => (
              <li key={address}><Link to={address}>{title}</Link><small>{SITE_NAMES[hostOf(address)]}</small></li>
            ))}
          </ul>
        </section>
        <section>
          <h2>Tip of the day</h2>
          <p>Looking for an error message? Paste all of it. You are not the first one, however much it feels like it.</p>
          <p>If that finds too much, try only the code, such as <Link to={searchAddress("CS0103")}>CS0103</Link>.</p>
        </section>
      </div>
      <footer className={css.footer}>Lookabout © 2015. We look. We do not judge.</footer>
    </main>
  );
}

const ADS = [
  { to: "bracketeer.example", title: "Lost a bracket?", text: "Bracketeer counts them for you. No batteries. Free shipping on orders of twelve or more." },
  { to: "northwharf-consulting.example", title: "Is your month-end robust?", text: "Northwharf Consulting. Partnering with leading institutions since we started." },
  { to: "peakchadwick.example/four-minute-inbox", title: "You are answering too slowly", text: "Chadwick Vale answered 1,140 messages in one week. Find out what happened to his job." },
  { to: "clickorama.example/office-plant-signs", title: "Your plant hates you", text: "7 signs. Number 5 is just rude." },
];

function ResultEntry({ page, snippet }: Result) {
  const [host, ...path] = page.address.split("/");
  const details = [
    shortDate(page.date),
    ...page.votes === undefined ? [] : [count(page.votes, "vote"), page.duplicateOf ? "closed" : count(page.answers.length, "answer")],
  ];
  return (
    <li>
      <p className={css.where}>{[SITE_NAMES[host!], ...path.slice(0, -1)].join(" › ")}</p>
      <h2><Link to={page.address}>{page.title}</Link></h2>
      <p>
        <span className={css.details}>{details.join(" · ")}</span>
        {snippet.map(({ text, match }, index) => <span key={index}>{" "}{match ? <strong>{text}</strong> : text}</span>)}
      </p>
      <p className={css.address}>{page.address}</p>
    </li>
  );
}

function Nothing({ query, children }: { readonly query: string; readonly children: ReactNode }) {
  return (
    <div className={css.nothing}>
      <h2>Nothing found for “{query}”</h2>
      {children}
      <p>Not even something bad. You could try:</p>
      <ul>
        <li>fewer words</li>
        <li>the words that an unhappy stranger would use</li>
        <li>only the code of an error, such as <Link to={searchAddress("CS1061")}>CS1061</Link>, without the names from your own program</li>
      </ul>
    </div>
  );
}

export function ResultsPage({ query, page }: Search) {
  const [{ results, didYouMean }, seconds] = useMemo(() => {
    const started = performance.now();
    return [search(query), (performance.now() - started) / 1000] as const;
  }, [query]);
  const lastPage = Math.max(1, Math.ceil(results.length / RESULTS_PER_PAGE));
  const current = Math.min(page, lastPage);
  const ad = ADS[numberFrom(query) % ADS.length]!;
  const suggestion = didYouMean && (
    <p className={css.didYouMean}>Did you mean <Link to={searchAddress(didYouMean)}>{didYouMean}</Link>?</p>
  );
  return (
    <div className={css.results}>
      <header>
        <Link to={BROWSER_HOME}><Logo small /></Link>
        <SearchForm query={query} />
      </header>
      <div className={css.body}>
        <main>
          {results.length === 0 ? <Nothing query={query}>{suggestion}</Nothing> : (
            <>
              <p className={css.found}>{count(results.length, "page")}, found in {seconds.toFixed(3)} seconds</p>
              {suggestion}
              <ol start={(current - 1) * RESULTS_PER_PAGE + 1}>
                {results.slice((current - 1) * RESULTS_PER_PAGE, current * RESULTS_PER_PAGE).map((result) => <ResultEntry key={result.page.address} {...result} />)}
              </ol>
              {lastPage > 1 && (
                <nav aria-label="More results" className={css.pages}>
                  {Array.from({ length: lastPage }, (_, index) => index + 1).map((number) => (
                    number === current ? <strong key={number} aria-current="page">{number}</strong> : <Link key={number} to={searchAddress(query, number)}>{number}</Link>
                  ))}
                </nav>
              )}
            </>
          )}
        </main>
        <aside aria-label="Advertisement">
          <small>Advertisement</small>
          <h3><Link to={ad.to}>{ad.title}</Link></h3>
          <p>{ad.text}</p>
          <p className={css.address}>{hostOf(ad.to)}</p>
        </aside>
      </div>
    </div>
  );
}
