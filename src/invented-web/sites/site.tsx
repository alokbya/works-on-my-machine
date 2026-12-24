// What every website has in common: how it receives a page, lists its pages, and says that a page is gone.

import type { ComponentType, ReactNode } from "react";
import { hostOf } from "../addresses.ts";
import { longDate } from "../format.ts";
import { Inline } from "../Markdown.tsx";
import { Link } from "../navigation.tsx";
import { pagesOf, type WebPage } from "../pages.ts";

export interface SiteProps {
  readonly address: string;
  /** Null for the website's own front page, and for an address that it does not have. */
  readonly page: WebPage | null;
  /** The text of the page. */
  readonly children?: ReactNode;
}

export type SiteDesign = ComponentType<SiteProps>;

interface FrontPageProps {
  readonly address: string;
  /** Small pages without a file, such as "pricing": the path, a title and one line of text. */
  readonly extras?: Readonly<Record<string, readonly [title: string, text: string]>>;
  /** What this website says about an address that it does not have. */
  readonly missing: string;
  readonly heading?: string;
}

/** What a website shows for an address without a page of its own: its front page, an extra, or "not here". */
export function FrontPage({ address, extras = {}, missing, heading }: FrontPageProps) {
  const host = hostOf(address);
  const extra = extras[address.slice(host.length + 1)];
  if (extra) {
    return <><h1>{extra[0]}</h1><p>{extra[1]}</p></>;
  }
  if (address !== host) {
    return <><h1>Not here</h1><p>{missing}</p><p><Link to={host}>Go to the front page</Link></p></>;
  }
  return (
    <>
      {heading && <h1>{heading}</h1>}
      <ul data-list="posts">
        {pagesOf(host).map((page) => <li key={page.address}><Link to={page.address}>{page.title}</Link> <small>{longDate(page.date)}</small></li>)}
      </ul>
    </>
  );
}

/** Comments below a blog post. The design styles the list. */
export function Comments({ page, title }: { readonly page: WebPage; readonly title: (count: number) => string }) {
  const { comments = [] } = page;
  if (comments.length === 0) {
    return null;
  }
  return (
    <section data-part="comments">
      <h2>{title(comments.length)}</h2>
      <ol>{comments.map(({ author, text }, index) => <li key={index}><cite>{author}</cite><p><Inline>{text}</Inline></p></li>)}</ol>
    </section>
  );
}
