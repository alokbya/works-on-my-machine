// Every page of the invented web, from the files in pages/.

import { readWebPage, type WebPage } from "../shared/formats/web-page.ts";
import { hostOf } from "./addresses.ts";

const files = import.meta.glob<string>(
  ["./pages/*.md", "!./pages/example-greeting.md"],
  { query: "?raw", import: "default", eager: true },
);

export type { WebPage };
export const pages: readonly WebPage[] = Object.values(files).map(readWebPage);

const byAddress = new Map(pages.map((page) => [page.address, page]));
export const pageAt = (address: string): WebPage | undefined => byAddress.get(address);

/** The pages of one website, newest first. */
export const pagesOf = (host: string): readonly WebPage[] =>
  pages.filter(({ address }) => hostOf(address) === host).sort((a, b) => b.date.localeCompare(a.date));
