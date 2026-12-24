// Heap Underflow: questions, answers and votes from strangers.

import { type ReactNode, useState } from "react";
import { count, numberFrom, shortDate } from "../format.ts";
import { Inline, Markdown } from "../Markdown.tsx";
import { Link } from "../navigation.tsx";
import { pageAt, pagesOf, type WebPage } from "../pages.ts";
import css from "./HeapUnderflow.module.css";
import type { SiteProps } from "./site.tsx";

const HOST = "heapunderflow.example";
const questions = pagesOf(HOST);

/** "c#" cannot stand in an address, so its page is called c-sharp. */
const tagAddress = (tag: string) => `${HOST}/tags/${tag.replace("#", "-sharp").replace(/[^a-z0-9]+/g, "-")}`;

// Members who answer everything have earned it. Everybody else gets a small number that stays the same.
const STANDING: Readonly<Record<string, number>> = {
  old_mainframe: 214_003, prefect_of_queries: 88_120, mr_semicolon: 41_077, the_long_answer: 30_655, hollis_k: 9_310, nightshift_nora: 6_204,
};

function Author({ name, action, date }: { readonly name: string; readonly action: string; readonly date: string }) {
  const number = numberFrom(name);
  return (
    <p className={css.author}>
      <span className={css.picture} style={{ background: `hsl(${number % 360} 38% 46%)` }} aria-hidden="true">{name.charAt(0)}</span>
      <strong>{name}</strong>
      <span title="Standing">{(STANDING[name] ?? 11 + number % 1900).toLocaleString("en-US")}</span>
      {action} {shortDate(date)}
    </p>
  );
}

function Votes({ votes }: { readonly votes: number }) {
  const [refused, setRefused] = useState(false);
  return (
    <div className={css.votes}>
      <strong>{votes > 0 ? `+${votes.toLocaleString("en-US")}` : votes === 0 ? "0" : `−${-votes}`}</strong>
      <span>{Math.abs(votes) === 1 ? "vote" : "votes"}</span>
      <span>
        <button type="button" aria-label="Vote up" onClick={() => setRefused(true)}>+</button>
        <button type="button" aria-label="Vote down" onClick={() => setRefused(true)}>−</button>
      </span>
      {refused && <em role="status">You need 50 standing to vote. You have 1.</em>}
    </div>
  );
}

function CommentList({ comments = [] }: Pick<WebPage, "comments">) {
  return comments.length === 0 ? null : (
    <ul className={css.comments}>
      {comments.map(({ author, text }, index) => <li key={index}><Inline>{text}</Inline> <cite>{author}</cite></li>)}
    </ul>
  );
}

const Tags = ({ tags = [] }: Pick<WebPage, "tags">) => (
  <p className={css.tags}>{tags.map((tag) => <Link key={tag} to={tagAddress(tag)}>{tag}</Link>)}</p>
);

function Question({ page, children }: { readonly page: WebPage; readonly children: ReactNode }) {
  const original = page.duplicateOf ? pageAt(page.duplicateOf) : undefined;
  return (
    <>
      <h1>{page.title}</h1>
      {original && (
        <div className={css.closed}>
          <strong>Closed, because it has been asked before:</strong> <Link to={original.address}>{original.title}</Link>
          <small>Closed by old_mainframe and 4 other members, 9 minutes after it was asked. A closed question cannot be answered.</small>
        </div>
      )}
      <article className={css.post}>
        <Votes votes={page.votes ?? 0} />
        <Author name={page.author} action="asked on" date={page.date} />
        {children}
        <Tags tags={page.tags} />
        <CommentList comments={page.comments} />
      </article>
      <h2 className={css.count}>{count(page.answers.length, "answer")}</h2>
      {page.answers.map((answer, index) => (
        <article key={index} className={css.post} data-accepted={answer.accepted} data-unpopular={answer.votes < 0 || undefined}>
          {answer.accepted && <p className={css.accepted}>✓ {page.author} says that this worked</p>}
          <Votes votes={answer.votes} />
          <Author name={answer.author} action="answered on" date={answer.date} />
          <Markdown>{answer.body}</Markdown>
          <CommentList comments={answer.comments} />
        </article>
      ))}
    </>
  );
}

function QuestionList({ title, list }: { readonly title: string; readonly list: readonly WebPage[] }) {
  return (
    <>
      <h1>{title}</h1>
      <ul className={css.list}>
        {list.map(({ address, answers, author, date, duplicateOf, tags, title: question, votes }) => (
          <li key={address}>
            <span className={css.numbers}><b>{votes?.toLocaleString("en-US")}</b> {Math.abs(votes ?? 0) === 1 ? "vote" : "votes"}<br />{duplicateOf ? "closed" : count(answers.length, "answer")}</span>
            <div><Link to={address}>{question}</Link><Tags tags={tags} /><small>{author}, {shortDate(date)}</small></div>
          </li>
        ))}
      </ul>
    </>
  );
}

function Listing({ address }: { readonly address: string }) {
  const byVotes = [...questions].sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0));
  if (address === HOST || address === `${HOST}/questions`) {
    return <QuestionList title="Newest questions" list={questions} />;
  }
  if (address === `${HOST}/top`) {
    return <QuestionList title="Most votes" list={byVotes} />;
  }
  if (address === `${HOST}/ask`) {
    return (
      <>
        <h1>Ask a question</h1>
        <p>New members can ask their first question after one full day. You joined this morning.</p>
        <p>Until then, please look around. In our experience, 94% of all questions have been asked before, and the other 6% are closed for being too specific.</p>
      </>
    );
  }
  const tag = questions.flatMap(({ tags = [] }) => tags).find((name) => tagAddress(name) === address);
  if (tag) {
    return <QuestionList title={`Questions about ${tag}`} list={byVotes.filter(({ tags }) => tags?.includes(tag))} />;
  }
  return (
    <>
      <h1>This question is gone</h1>
      <p>It was deleted, or it never existed, or somebody thought it was too broad. <Link to={HOST}>Newest questions</Link></p>
    </>
  );
}

/** Questions that share a tag with this one, the best match first. */
function similarTo(page: WebPage): WebPage[] {
  const shared = (other: WebPage) => (other.tags ?? []).filter((tag) => page.tags?.includes(tag)).length;
  return questions.filter((other) => other !== page && shared(other) > 0)
    .sort((a, b) => shared(b) - shared(a) || (b.votes ?? 0) - (a.votes ?? 0))
    .slice(0, 5);
}

export function HeapUnderflow({ address, page, children }: SiteProps) {
  const similar = page ? similarTo(page) : [];
  return (
    <div className={css.site}>
      <header>
        <Link to={HOST} className={css.logo}>
          <svg viewBox="0 0 44 40" aria-hidden="true">
            <path d="M4 33l36-3v7H4z" fill="#f4e9d8" /><path d="M7 24l29 2-1 6-28-2z" fill="#e59a5b" />
            <path d="M12 17l25-3 1 6-25 3z" fill="#f4e9d8" /><path d="M11 9l20 2-1 5-20-2z" fill="#e59a5b" /><path d="M19 3l13-2 1 5-13 2z" fill="#f4e9d8" />
          </svg>
          heap <b>underflow</b>
        </Link>
        <nav>
          <Link to={HOST}>Newest</Link>
          <Link to={`${HOST}/top`}>Most votes</Link>
          <Link to={`${HOST}/ask`}>Ask</Link>
        </nav>
      </header>
      <div className={css.columns}>
        <main>{page ? <Question page={page}>{children}</Question> : <Listing address={address} />}</main>
        <aside>
          {similar.length > 0 && (
            <section>
              <h3>Similar questions</h3>
              <ul>{similar.map((other) => <li key={other.address}><b>{other.votes?.toLocaleString("en-US")}</b><Link to={other.address}>{other.title}</Link></li>)}</ul>
            </section>
          )}
          <section>
            <h3>House rules</h3>
            <p>Say what you tried. Say what happened. Say what you expected. Somebody will still ask what you tried.</p>
          </section>
        </aside>
      </div>
      <footer>Heap Underflow. Answers are given by strangers and may contain traces of being right.</footer>
    </div>
  );
}
