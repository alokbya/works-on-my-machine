// The page of one pull request, the same for the player's own and for a coworker's (PC-11, PC-14):
//
//   title, state, branch, author
//   the checks, the buttons  │  Reviewers
//   and the comments         │  Ticket
//   the changed files, over the whole width
//   the commits
//
// In a narrow window, the reviewers and the ticket stand above the checks. The page measures itself and not the real
// browser, because the player can make the Browser window as small as they like.

import type { ReactNode } from "react";
import { MASTER } from "../branches.ts";
import { describeSeconds } from "../story-date.ts";
import styles from "./PullRequests.module.css";
import type { Reviewer } from "./reviewers.ts";

export const LOOKS = { planned: "Planned", open: "Open", merged: "Merged", closed: "Closed" } as const;

interface Props {
  readonly title: string;
  readonly number: number;
  readonly status: keyof typeof LOOKS;
  readonly branch: string;
  readonly author: string;
  /** Seconds since 1970, as in a commit. */
  readonly openedAt: number;
  readonly reviewers: readonly Reviewer[];
  /** More sections below the reviewers. */
  readonly about?: ReactNode;
  /** The checks, the buttons and the comments. */
  readonly children: ReactNode;
  /** What needs the whole width: the changed files, and the commits after them. */
  readonly change: ReactNode;
}

/** A section beside the checks. */
export const About = ({ title, children }: { readonly title: string; readonly children: ReactNode }) => (
  <section aria-label={title}><h2>{title}</h2>{children}</section>
);

const DID = { approved: styles.merged, asked: styles.open, nothing: styles.quiet };

export function RequestPage({ title, number, status, branch, author, openedAt, reviewers, about, children, change }: Props) {
  return (
    <>
      <h1>{title} <small>#{number}</small></h1>
      <p className={styles.way}><span className={styles[status]}>{LOOKS[status]}</span> <b>{branch}</b> → <b>{MASTER}</b>, opened by {author}, {describeSeconds(openedAt)}</p>
      <div className={styles.request}>
        <div className={styles.about}>
          <About title="Reviewers">
            <ul>{reviewers.map(({ name, did, says }) => <li key={name}><span>{name}</span> <span className={DID[did]}>{says}</span></li>)}</ul>
          </About>
          {about}
        </div>
        <div className={styles.talk}>{children}</div>
      </div>
      {change}
    </>
  );
}
