// The rest of the web: a sandwich shop, a pigeon club, the county. They have nothing to do with the player's work.

import { longDate, shortDate } from "../format.ts";
import { Inline } from "../Markdown.tsx";
import { Link } from "../navigation.tsx";
import { FrontPage, type SiteProps } from "./site.tsx";
import css from "./small-sites.module.css";

export function PigeonClub({ address, page, children }: SiteProps) {
  return (
    <div className={css.pigeons}>
      <header>
        <svg viewBox="0 0 90 70" aria-hidden="true">
          <path d="M8 44c14-4 20-16 34-18 6-10 18-12 24-4l12 5-11 4c0 16-14 27-32 26l-6 9-4-9c-8-2-13-7-17-13z" fill="#5a6f8c" />
          <path d="M30 40c10-9 22-9 30-2-6 10-18 13-30 2z" fill="#93a7c0" /><circle cx="64" cy="25" r="2.4" fill="#fff" />
        </svg>
        <div><Link to="tricountypigeons.example">Tri-County Pigeon Fanciers</Link><p>Founded 1931. They always come back.</p></div>
      </header>
      <main>
        {page ? <><h1>{page.title}</h1><p className={css.pigeonDate}>{longDate(page.date)}, edited by {page.author}</p><div>{children}</div></> : (
          <FrontPage address={address} heading="Newsletters" missing="It has not come home yet. Leave the loft open." />
        )}
      </main>
    </div>
  );
}

export function DalesSandwiches({ address, page, children }: SiteProps) {
  return (
    <div className={css.dales}>
      <div>
        <header><p>★ since 1988 ★</p><Link to="dalessandwiches.example">Dale's</Link><p>sandwiches</p></header>
        <main>{page ? children : <FrontPage address={address} missing="We are out of that." />}</main>
      </div>
    </div>
  );
}

const SIGNATURES: Readonly<Record<string, string>> = {
  ThockMaster: "104 keys and zero regrets",
  BucklingSpringer: "If they can't hear you, are you even working?",
  quietgirl88: "shh",
  admin: "Use the search function. It is broken, but use it.",
};
const RANKS: Readonly<Record<string, string>> = { ThockMaster: "New key", BucklingSpringer: "Space bar", quietgirl88: "Shift", admin: "Escape" };

export function Clackforum({ address, page, children }: SiteProps) {
  const posts = page ? [{ author: page.author, body: children }, ...(page.comments ?? []).map(({ author, text }) => ({ author, body: <p><Inline>{text}</Inline></p> }))] : [];
  return (
    <div className={css.forum}>
      <header><Link to="clackforum.example">CLACK<b>FORUM</b></Link><p>Board index » General noise » Work</p></header>
      {page ? (
        <>
          <h1>{page.title}</h1>
          {posts.map(({ author, body }, index) => (
            <article key={index}>
              <aside><b>{author}</b><span>{RANKS[author]}</span><i aria-hidden="true">{author.charAt(0)}</i></aside>
              <div><small>#{index + 1}, {shortDate(page.date)}</small>{body}<footer>{SIGNATURES[author]}</footer></div>
            </article>
          ))}
          <p className={css.locked}>This thread is locked.</p>
        </>
      ) : <main><FrontPage address={address} heading="General noise" missing="Thread not found. It was probably about rubber rings." /></main>}
    </div>
  );
}

export function TrailConditions({ address, page, children }: SiteProps) {
  return (
    <div className={css.trail}>
      <header>
        <svg viewBox="0 0 800 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <path d="M0 0h800v120H0z" fill="#cfe0b8" /><path d="M0 90Q200 40 420 84T800 60V120H0z" fill="#7d9c5a" />
          <path d="M330 120q60-30 130-34t150-26h16q-70 26-130 36t-70 24z" fill="#e8d6a8" />
          {[60, 120, 185, 640, 700, 760].map((x) => <path key={x} d={`M${x} 88l-18 0 10-20-6 0 14-28 14 28-6 0 10 20z`} fill="#44632f" />)}
        </svg>
        <Link to="hollowcreektrail.example">Hollow Creek Trail</Link>
      </header>
      <main>{page ? <><h1>{page.title}</h1>{children}</> : <FrontPage address={address} heading="The trail, today" missing="You have left the trail. Turn around." />}</main>
      <footer>Friends of the Hollow Creek Trail. 14 members, 11 rakes.</footer>
    </div>
  );
}

export function VernsWeather({ address, page, children }: SiteProps) {
  return (
    <div className={css.vern}>
      <main>
        {page ? <><h1>{page.title}</h1><div className={css.rainbow} />{children}</> : <FrontPage address={address} heading="VERN'S WEATHER PAGE" missing="THIS PAGE HAS BLOWN AWAY!! That is a weather joke." />}
        <div className={css.rainbow} />
        <p>You are visitor number <span className={css.digits}>0002207</span></p>
        <p><small>This page is under construction and always will be.</small></p>
      </main>
    </div>
  );
}

export function BracketeerShop({ address, page, children }: SiteProps) {
  return (
    <div className={css.bracketeer}>
      <header>
        <Link to="bracketeer.example">{"{ Bracketeer }"}</Link>
        <svg viewBox="0 0 520 150" role="img" aria-label="A wooden frame with rods and beads">
          <path d="M10 10h500v130H10zM26 26v98h468V26z" fill="#fff" fillRule="evenodd" />
          {[48, 75, 102].map((y, row) => (
            <g key={y}>
              <path d={`M26 ${y}h468`} stroke="#fff" strokeWidth="3" />
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((bead) => {
                const left = bead < [3, 1, 0][row]!;
                return <ellipse key={bead} cx={left ? 44 + bead * 22 : 476 - (9 - bead) * 22} cy={y} rx="10" ry="12" fill={left ? "#ffcf4d" : "#0b3b46"} />;
              })}
            </g>
          ))}
        </svg>
      </header>
      <main>{page ? children : <FrontPage address={address} missing="} expected. This page was opened and never closed." />}</main>
      <footer>© 2015 Bracketeer, Inc. {"(all rights reserved)"}</footer>
    </div>
  );
}

const NEXT_UP = [
  "She put her keys in a bowl. What happened next is a bowl of keys",
  "11 chairs that look like your boss",
  "This man has not updated his software since 2003. His neighbors HATE him",
  "Which printer error are you?",
];

export function Clickorama({ address, page, children }: SiteProps) {
  return (
    <div className={css.clicks}>
      <header><Link to="clickorama.example">CLICK<b>ORAMA!</b></Link><p>wow · whoa · aww · what</p></header>
      <div>
        <main>{page ? <><h1>{page.title}</h1><p className={css.shares}><b>48.2K</b> shares <b>3</b> regrets</p>{children}</> : <FrontPage address={address} heading="Everybody Is Looking At This" missing="You Will Not Believe How Gone This Page Is" />}</main>
        <aside><h2>You also need to see</h2>{NEXT_UP.map((title, index) => <p key={title}><i aria-hidden="true" data-color={index} />{title}</p>)}</aside>
      </div>
    </div>
  );
}

export function CountyElevators({ address, page, children }: SiteProps) {
  return (
    <div className={css.county}>
      <header>
        <svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="28" fill="#fff" stroke="#c8a94a" strokeWidth="3" /><path d="M18 14h24v32H18zM30 14v32" fill="none" stroke="#1d3557" strokeWidth="3" /><path d="M24 26l-3 5h6zM36 34l-3-5h6z" fill="#1d3557" /></svg>
        <div>DUNMORE COUNTY<Link to="elevators.dunmorecounty.example">Office of Vertical Transportation</Link></div>
      </header>
      <p className={css.crumb}>County home &gt; Departments &gt; Up and down &gt; Notices</p>
      <main>{page ? <><h1>{page.title}</h1><p>Date of issue: {longDate(page.date)}</p>{children}</> : <FrontPage address={address} heading="Notices" missing="The document you requested is on another floor." />}</main>
      <footer>To view this website in a larger size, please move closer.</footer>
    </div>
  );
}

export function DunmoreLedger({ address, page, children }: SiteProps) {
  return (
    <div className={css.ledger}>
      <header>
        <Link to="dunmoreledger.example">The Dunmore Ledger</Link>
        <p><span>Serving three counties</span><span>{page ? longDate(page.date) : "November 17, 2015"}</span><span>75 cents, free on this screen</span></p>
      </header>
      <main>
        {page ? <><h1>{page.title}</h1><p className={css.reporter}>By {page.author}, staff reporter and photographer. The photographer was ill.</p><div className={css.print}>{children}</div></> : (
          <FrontPage address={address} heading="Today" missing="This story ran on page 6 and has since been used to wrap a fish." />
        )}
      </main>
    </div>
  );
}
