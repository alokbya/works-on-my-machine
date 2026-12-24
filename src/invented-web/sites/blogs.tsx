// Eight blogs. They share nothing but the way they receive a post.

import { longDate, readDate } from "../format.ts";
import { Link } from "../navigation.tsx";
import css from "./blogs.module.css";
import { Comments, FrontPage, type SiteProps } from "./site.tsx";

// Gord's Code Attic, 2007: everything is glossy.

export function CodeAttic({ address, page, children }: SiteProps) {
  return (
    <div className={css.attic}>
      <header><h1><Link to="gordscodeattic.example">Gord's Code Attic</Link></h1><p>tips, tricks &amp; label printing</p></header>
      <div>
        <main>
          {page ? (
            <>
              <h2>{page.title}</h2>
              <p className={css.posted}>Posted by {page.author} on {longDate(page.date)} | Mood: chuffed</p>
              {children}
              <p className={css.posted}>Filed under: C#, dates, tricks, new theme</p>
              <Comments page={page} title={(count) => `${count} comments so far!`} />
            </>
          ) : <FrontPage address={address} heading="Latest posts" missing="Whoops! I moved some things when I changed the theme." />}
        </main>
        <aside>
          <h3>About me</h3>
          <p>Gord. Developer, dad, owner of three (3) label printers.</p>
          <h3>February 2007</h3>
          <pre aria-hidden="true">{"Mo Tu We Th Fr Sa Su\n          1  2  3  4\n 5  6  7  8  9 10 11\n12 13 14 15 16 17 18\n19 20 21 22 23 24 25\n26 27 28"}</pre>
          <h3>Coming soon</h3>
          <ul><li>Printing labels, part 2</li><li>Printing labels, part 3</li><li>Why I am leaving printing</li></ul>
          <p className={css.counter}>You are visitor <b>004,118</b></p>
        </aside>
      </div>
    </div>
  );
}

// Semicolons & Sourdough: one person, one oven.

export function Sourdough({ address, page, children }: SiteProps) {
  return (
    <div className={css.sourdough}>
      <header>
        <svg viewBox="0 0 120 64" aria-hidden="true">
          <path d="M10 46c0-24 22-38 50-38s50 14 50 38c0 9-10 12-50 12S10 55 10 46z" fill="#c98d4b" stroke="#6b4522" strokeWidth="3" />
          <path d="M34 22l12 14M54 15l12 16M76 17l11 15" stroke="#f3dcb8" strokeWidth="6" strokeLinecap="round" />
        </svg>
        <Link to="semicolonsandsourdough.example">Semicolons <em>&amp;</em> Sourdough</Link>
        <p>Every Sunday. In principle.</p>
      </header>
      <main>
        {page ? (
          <>
            <h1>{page.title}</h1>
            {children}
            <p className={css.signed}>{page.author}, {longDate(page.date)}</p>
            <Comments page={page} title={() => "Left on the counter"} />
          </>
        ) : <FrontPage address={address} missing="I must have eaten it." />}
      </main>
    </div>
  );
}

// Northwharf Consulting: insights.

const NORTHWHARF = "northwharf-consulting.example";
const NORTHWHARF_EXTRAS = {
  services: ["Our services", "We listen. We align. We send an invoice. Not always in this order."],
  careers: ["Careers", "We are always looking for people who are passionate about slides."],
  contact: ["Contact us", "Thank you for your interest in Northwharf Consulting! A member of our team will reach out to you shortly."],
} as const;

export function Northwharf({ address, page, children }: SiteProps) {
  return (
    <div className={css.northwharf}>
      <header>
        <Link to={NORTHWHARF}><b>NORTHWHARF</b> consulting</Link>
        <nav>
          <Link to={`${NORTHWHARF}/services`}>Services</Link><Link to={NORTHWHARF}>Insights</Link>
          <Link to={`${NORTHWHARF}/careers`}>Careers</Link><Link to={`${NORTHWHARF}/contact`}>Contact</Link>
        </nav>
      </header>
      <div className={css.hero}><p>Insights</p><h1>{page?.title ?? "Thinking about thinking ahead"}</h1></div>
      <div className={css.halves}>
        <main>
          {page ? <>{children}<Comments page={page} title={(count) => `Join the conversation (${count})`} /></> : (
            <FrontPage address={address} extras={NORTHWHARF_EXTRAS} missing="This insight has been retired." />
          )}
        </main>
        <aside>
          {page && <section><i aria-hidden="true">BT</i><b>Bradley Thornquist</b><p>Senior Principal. Bradley has led more than forty month-ends. Published {longDate(page.date)}.</p></section>}
          <section><b>Ready for change?</b><p>So are we, at our usual rates.</p><Link to={`${NORTHWHARF}/contact`} className={css.button}>Contact a Principal</Link></section>
        </aside>
      </div>
    </div>
  );
}

// Rows and Regrets: a database administrator keeps a ledger.

export function RowsAndRegrets({ address, page, children }: SiteProps) {
  return (
    <div className={css.regrets}>
      <header>
        <Link to="rowsandregrets.example">Rows and Regrets</Link>
        <dl><dt>Years with this database</dt><dd>19</dd><dt>Days since somebody asked me about BETWEEN</dt><dd>0</dd></dl>
      </header>
      <main>
        {page ? (
          <>
            <p className={css.entry}><span>{page.date}</span><span>{page.tags?.join(", ")}</span></p>
            <h1>{page.title}</h1>
            {children}
            <p className={css.entry}><span>carried forward</span><span>Ingrid Vance</span></p>
            <Comments page={page} title={(count) => `${count} replies`} />
          </>
        ) : <FrontPage address={address} heading="Everything I have written down" missing="No rows returned." />}
      </main>
    </div>
  );
}

// Frontend Weather: large letters and a gradient, because it is 2015.

export function FrontendWeather({ address, page, children }: SiteProps) {
  return (
    <div className={css.weather}>
      <header>
        <Link to="frontendweather.example">Frontend Weather</Link>
        <h1>{page?.title ?? "The outlook"}</h1>
        <p>{page ? <>{page.author} · {longDate(page.date)} · 2 min read</> : "Changeable, with new frameworks from the west"}</p>
      </header>
      <main>
        {page ? <>{children}<Comments page={page} title={() => "Responses"} /></> : <FrontPage address={address} missing="Blown away." />}
      </main>
    </div>
  );
}

// null terminated: a log, not a blog.

export function NullTerminated({ address, page, children }: SiteProps) {
  return (
    <div className={css.terminal}>
      <p><Link to="nullterminated.example">~/nullterminated</Link> $ {page ? `cat log/${address.split("/").at(-1)}` : address.includes("/") ? `cat ${address.split("/").slice(1).join("/")}` : "ls -t log"}</p>
      <main>
        {page ? (
          <>
            <h1>{page.title}</h1>
            <p className={css.dim}>{page.date} {page.author}</p>
            {children}
            <Comments page={page} title={(count) => `${count} replies. closed, i do not have time`} />
          </>
        ) : <FrontPage address={address} missing="no such file or directory" />}
      </main>
      <p>~/nullterminated $ <span className={css.cursor}> </span></p>
    </div>
  );
}

// The Cozy Ladle: the recipe is at the bottom.

export function CozyLadle({ address, page, children }: SiteProps) {
  return (
    <div className={css.ladle}>
      <header><Link to="thecozyladle.example">The Cozy Ladle</Link><p>Food · Family · Curtains</p></header>
      <div>
        <main>
          {page ? (
            <>
              <h1>{page.title}</h1>
              <p className={css.pinkDate}>{longDate(page.date)} by {page.author}</p>
              <svg viewBox="0 0 640 230" role="img" aria-label="A bowl of chili on a checkered cloth">
                <path d="M0 0h640v230H0z" fill="#f7e3d6" />
                <path d="M0 130h640v100H0z" fill="#d9605a" /><path d="M0 130h640v20H0zM0 172h640v20H0zM0 214h640v16H0z" fill="#fff6" />
                {[40, 120, 200, 280, 360, 440, 520, 600].map((x) => <path key={x} d={`M${x} 130h36v100h-36z`} fill="#fff6" />)}
                <ellipse cx="320" cy="98" rx="140" ry="30" fill="#fffaf2" /><ellipse cx="320" cy="98" rx="120" ry="22" fill="#94331f" />
                <path d="M180 98c6 70 60 96 140 96s134-26 140-96c-6 24-70 34-140 34s-134-10-140-34z" fill="#fffaf2" />
                {[250, 290, 330, 372, 400].map((x, index) => <ellipse key={x} cx={x} cy={92 + index % 2 * 11} rx="9" ry="6" fill="#5c1f14" />)}
                <path d="M300 88q18-12 36 2" stroke="#6fa04e" strokeWidth="7" fill="none" strokeLinecap="round" />
              </svg>
              {children}
              <Comments page={page} title={(count) => `${count} lovely comments`} />
            </>
          ) : <FrontPage address={address} heading="Fresh from my kitchen" missing="This recipe is resting." />}
        </main>
        <aside><h2>Hi, I'm Tammy!</h2><p>Mom of three boys and a gecko. I believe in butter.</p><h2>As seen in</h2><p>My sister's kitchen</p></aside>
      </div>
    </div>
  );
}

// Peak Chadwick: a man and his mornings.

export function PeakChadwick({ address, page, children }: SiteProps) {
  return (
    <div className={css.chadwick}>
      <p className={css.offer}>FREE: my 41-step morning routine. <b>Step 1: be awake.</b></p>
      <header><Link to="peakchadwick.example">PEAK<br />CHADWICK</Link></header>
      <main>
        {page ? (
          <>
            <h1>{page.title}</h1>
            <p>{readDate(page.date).month} {readDate(page.date).year}. Reading time: one squat.</p>
            {children}
            <Comments page={page} title={() => "Feedback is a gift"} />
          </>
        ) : <FrontPage address={address} heading="Win. Rest. Win." missing="You are early. I respect that." />}
      </main>
    </div>
  );
}
