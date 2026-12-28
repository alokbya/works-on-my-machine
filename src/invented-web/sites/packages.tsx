// The place that packages come from, and the website of one of them.

import { longDate } from "../format.ts";
import { Link } from "../navigation.tsx";
import { Comments, FrontPage, type SiteProps } from "./site.tsx";
import css from "./packages.module.css";

// Packhouse: a warehouse with a counter. Every package has a shelf.

const PACKHOUSE = "packhouse.example";
const PACKHOUSE_EXTRAS = {
  upload: ["Upload", "Please bring your package to the back door, with a number on it. The number has to be higher than the last one."],
  lost: ["Lost packages", "Nothing is lost. Some things have only been withdrawn, and they know why."],
} as const;

export function Packhouse({ address, page, children }: SiteProps) {
  return (
    <div className={css.packhouse}>
      <header>
        <Link to={PACKHOUSE}>
          <svg viewBox="0 0 48 40" aria-hidden="true">
            <path d="M4 14L24 4l20 10v22H4z" fill="#f4e3c3" />
            <path d="M12 20h24v16H12z" fill="#7a5a34" />
            <path d="M12 25h24M12 30h24M24 20v16" stroke="#f4e3c3" strokeWidth="1.500" />
          </svg>
          Packhouse
        </Link>
        <nav>
          <Link to={`${PACKHOUSE}/help/updating`}>Help</Link>
          <Link to={`${PACKHOUSE}/upload`}>Upload</Link>
          <Link to={`${PACKHOUSE}/lost`}>Lost packages</Link>
        </nav>
      </header>
      <main>
        {page ? (
          <>
            <h1>{page.title}</h1>
            <p className={css.by}>{page.author}, {longDate(page.date)}</p>
            {children}
            <Comments page={page} title={(count) => `${count} notes at the counter`} />
          </>
        ) : <FrontPage address={address} extras={PACKHOUSE_EXTRAS} heading="Code in boxes, since 2010" missing="This shelf is empty. It might never have been full." />}
      </main>
      <footer>19,406 packages on 212 shelves. The ladder is from 2011.</footer>
    </div>
  );
}

// Rungs: one person, one package, and a drawing of a ladder.

const RUNGS = "rungs.example";
const CHAPTERS = [["releases", "Release notes"], ["docs/2", "Manual, version 2"], ["docs/1", "Manual, version 1"]] as const;

export function RungsManual({ address, page, children }: SiteProps) {
  return (
    <div className={css.rungs}>
      <nav>
        <Link to={RUNGS}>Rungs</Link>
        <ol>
          {CHAPTERS.map(([path, title]) => (
            <li key={path} aria-current={address === `${RUNGS}/${path}` ? "page" : undefined}><Link to={`${RUNGS}/${path}`}>{title}</Link></li>
          ))}
        </ol>
      </nav>
      <main>
        {address === `${RUNGS}/docs/1` && <p className={css.old}>This is the manual of an old version. The newest one is <Link to={`${RUNGS}/docs/2`}>version 2</Link>.</p>}
        {page ? <><h1>{page.title}</h1>{children}</> : <FrontPage address={address} heading="A number goes in, and a step comes out" missing="There is no rung here. I checked." />}
        <footer>Written by Odile Marchetti. I read every letter, and I answer the polite ones.</footer>
      </main>
    </div>
  );
}
