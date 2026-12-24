// The five websites with documentation. Each one was made by different people with different ideas about reading.

import type { ReactNode } from "react";
import { hostOf } from "../addresses.ts";
import { longDate, readDate } from "../format.ts";
import { Link } from "../navigation.tsx";
import { pageAt, pagesOf, type WebPage } from "../pages.ts";
import css from "./documentation.module.css";
import { Comments, FrontPage, type SiteProps } from "./site.tsx";

/** The part of a title before its colon, for a list of pages. */
const shortTitle = ({ title }: WebPage) => title.split(":")[0]!;

// The Unofficial C# Handbook: a menu on the left, volunteers, no nonsense.

const HANDBOOK = "csharp-handbook.example";
const handbookPages = ["filtering-lists", "classes-and-properties", "dates-and-times", "dates-as-text", "nullable-values", "compiler-errors"]
  .map((path) => pageAt(`${HANDBOOK}/${path}`)!);

export function Handbook({ address, page, children }: SiteProps) {
  const position = page ? handbookPages.indexOf(page) : -1;
  const next = handbookPages[position + 1];
  return (
    <div className={css.handbook}>
      <nav>
        <Link to={HANDBOOK}><b>C#</b> The Unofficial Handbook</Link>
        <ol>
          {handbookPages.map((other) => (
            <li key={other.address} aria-current={other === page ? "page" : undefined}><Link to={other.address}>{shortTitle(other)}</Link></li>
          ))}
        </ol>
        <p>Written by volunteers, in the evening. For C# 6 and older.</p>
      </nav>
      <main>
        {page ? <><h1>{page.title}</h1>{children}</> : (
          <FrontPage address={address} heading="C# for people who have to fix something today" missing="This page has not been written yet. You could be the volunteer." />
        )}
        {page && (
          <footer>
            {next && <p>Next: <Link to={next.address}>{shortTitle(next)}</Link></p>}
            <p>Last changed on {longDate(page.date)}.</p>
          </footer>
        )}
      </main>
    </div>
  );
}

// Plain SQL: large letters, no decoration, two pages.

export function PlainSql({ address, page, children }: SiteProps) {
  const pages = [...pagesOf("plainsql.example")].reverse();
  return (
    <div className={css.plain}>
      <header>
        <Link to="plainsql.example">Plain SQL</Link>
        {pages.map((other, index) => <Link key={other.address} to={other.address}>{index + 1}</Link>)}
      </header>
      <main>
        {page ? <><h1>{page.title}</h1>{children}</> : <FrontPage address={address} heading="Two pages. That is all." missing="There are two pages. This is not one of them." />}
      </main>
    </div>
  );
}

// Git for People with Deadlines: a book of which some chapters are online.

const CHAPTERS = [
  "Why your files have names like final_v7", "The daily round", "Going back in time without a fuss", "Branches, briefly",
  "What to write when you have nothing to say", "Both of you were right", "The day the server was down",
];

export function GitBook({ address, page, children }: SiteProps) {
  const online = pagesOf("gitfordeadlines.example");
  const number = Number(page?.address.match(/\/(\d+)-/)?.[1] ?? 0);
  return (
    <div className={css.book}>
      <header>
        <Link to="gitfordeadlines.example">Git for People with Deadlines</Link>
        <span>Philippa Osei</span>
      </header>
      <main>
        {page ? <><p className={css.chapter}>{number}</p><h1>{page.title}</h1>{children}</> : (
          <FrontPage address={address} missing="This chapter is only in the printed book. My publisher asked me to say that it makes a good gift." heading="Read some of it for free" />
        )}
      </main>
      <footer>
        <h2>Chapters</h2>
        <ol>
          {CHAPTERS.map((title, index) => {
            const chapter = online.find((other) => other.title === title);
            return (
              <li key={title} aria-current={index + 1 === number ? "page" : undefined}>
                {chapter ? <Link to={chapter.address}>{title}</Link> : <>{title} <small>printed book only</small></>}
              </li>
            );
          })}
        </ol>
      </footer>
    </div>
  );
}

// Build Mule: the maker's own help pages.

const MULE = "buildmule.example";
const MULE_EXTRAS = {
  pricing: ["Pricing", "Please ask your manager what you are paying. We have a feeling that it is still the plan from 2011."],
  status: ["Status", "The mule is standing. All four legs report normal."],
} as const;

export function BuildMule({ address, page, children }: SiteProps) {
  return (
    <div className={css.mule}>
      <header>
        <Link to={MULE}>
          <svg viewBox="0 0 64 48" aria-hidden="true">
            <path d="M8 20h32l6-10-3-9 6 5 3-6 2 8 6 9-3 4-7-1-4 9v17h-5V34H18v12h-5V32l-4-3-3 9-3-1 3-14z" fill="#fff" />
            <path d="M16 12h20v11H16z" fill="#ffd9a0" stroke="#8c3f12" strokeWidth="2" />
          </svg>
          Build Mule
        </Link>
        <nav>
          <Link to={`${MULE}/docs/reading-a-failed-run`}>Help</Link>
          <Link to={`${MULE}/pricing`}>Pricing</Link>
          <Link to={`${MULE}/status`}>Status</Link>
        </nav>
      </header>
      <main>
        {page && <p className={css.crumbs}>Help › When something is red</p>}
        {page ? <><h1>{page.title}</h1>{children}</> : <FrontPage address={address} extras={MULE_EXTRAS} heading="It carries. It does not complain." missing="The mule went to look for this page and came back without it." />}
      </main>
      <footer>Was this page helpful? <span>Yes: 212</span> <span>No: 211</span></footer>
    </div>
  );
}

// React Field Guide: a wiki with nine contributors and ten opinions.

const WIKI = "reactfieldguide.example";
const WIKI_EXTRAS = {
  "wiki/random": ["Random article", "There is one article. This was it. Please write another one."],
  "wiki/hooks": ["Hooks", "This article has been proposed. Nobody knows what it would be about."],
} as const;

export function ReactFieldGuide({ address, page, children }: SiteProps) {
  return (
    <div className={css.wiki}>
      <aside>
        <Link to={WIKI} className={css.wikiLogo}>React <i>field guide</i></Link>
        <h2>This wiki</h2>
        <ul>
          <li><Link to={WIKI}>All articles</Link></li>
          <li><Link to={`${WIKI}/wiki/random`}>Random article</Link></li>
        </ul>
        <h2>Wanted articles</h2>
        <ul><li><Link to={`${WIKI}/wiki/hooks`}>Hooks</Link></li></ul>
        <h2>Boats mentioned</h2>
        <p>1 article</p>
      </aside>
      <main>
        <div className={css.tabs}><b>Article</b>{page && <span>Discussion ({page.comments?.length ?? 0})</span>}</div>
        {page ? (
          <>
            <h1>{page.title}</h1>
            <p className={css.notice}>This article uses boats in its examples. There is an ongoing discussion about that.</p>
            {children}
            <Comments page={page} title={() => "Discussion"} />
            <p className={css.small}>Last edited on {longDate(page.date)} by one of {page.author}.</p>
          </>
        ) : <FrontPage address={address} extras={WIKI_EXTRAS} heading="Articles" missing="Nobody has written this article yet." />}
      </main>
    </div>
  );
}

// Ostler College: a course page that has looked like this since 1997.

const OSTLER = "cs.ostler.example";
const LECTURES: readonly (readonly [number, string])[] = [
  [6, "Functions that do one thing"], [7, "Lists"], [8, "Greeting people whose name is null"], [9, "Values that may be missing"], [10, "Cancelled (snow)"],
];

export function OstlerCollege({ address, page, children }: SiteProps) {
  const lecture = pagesOf(OSTLER)[0]!;
  let contents: ReactNode = <FrontPage address={address} missing="404. If this was your homework, it is late." heading="CS 214: Programming for people who will have to maintain it" />;
  if (page) {
    const { day, month } = readDate(page.date);
    contents = <><h1>{page.title}</h1><p className={css.byline}>{page.author}, {month} {day}, room 114, bring a sweater</p>{children}</>;
  }
  return (
    <div className={css.college}>
      <header>
        <b>Ostler College</b><br />Department of Computing<br />
        <Link to={hostOf(lecture.address)}>CS 214</Link>, Fall 2015
      </header>
      <hr />
      <main>{contents}</main>
      <hr />
      <table>
        <thead><tr><th>Lecture</th><th>Subject</th></tr></thead>
        <tbody>
          {LECTURES.map(([number, title]) => (
            <tr key={number}><td>{number}</td><td>{number === 9 ? <Link to={lecture.address}>{title}</Link> : title}</td></tr>
          ))}
        </tbody>
      </table>
      <footer>Office hours: Thursday, 4 to 5 pm. Please knock. Please also wait.</footer>
    </div>
  );
}
