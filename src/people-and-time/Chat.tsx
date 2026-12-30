// Deskside: the chat window on the monitor. One conversation per coworker, and the player's own notes.

import { type CSSProperties, Fragment, useEffect, useRef, useState } from "react";
import { copyText } from "../shared/clipboard.ts";
import { useContextMenu } from "../shared/context-menu.ts";
import { useGame, useGameState, useOwnData } from "../shared/hooks.ts";
import type { OwnData } from "../shared/parts.ts";
import { PEOPLE, PERSON_IDS, type PersonId } from "../shared/people.ts";
import { REQUESTS_SITE } from "../shared/state.ts";
import { STAGES } from "../shared/story.ts";
import { formatTime } from "../shared/time.ts";
import styles from "./Chat.module.css";
import { askForCommand, askWhichPart, canAsk, canAskWhichPart } from "./commands.ts";
import { COLORS, firstName, presenceOf } from "./look.ts";
import { markRead, mostUrgent, openConversation } from "./messages.ts";
import type { ChatMessage, ConversationId, PeopleState } from "./state.ts";
import * as commandWords from "./words/commands.ts";

const MOTTOS: Readonly<Record<PersonId, string>> = {
  diane: "In a meeting, but do write",
  marcus: "Reading",
  gwen: "Testing something. Ask me about it!",
  sam: "Headphones on means busy",
};

import { useWork } from "../shared/hooks.ts";
import { subject } from "../shared/state.ts";
import { progressOption, reportProgress } from "./progress.ts";
import { StaffPhoto } from "../shared/StaffPhoto.tsx";

function Tile({ conversation }: { readonly conversation: ConversationId | "player" }) {
  const name = useGameState((state) => state.player.name);
  const look = useGameState(state => state.desk.look);
  const [letter, color] = conversation === "notes" ? ["✎", "#6d6252"]
    : conversation === "player" ? [name.charAt(0).toUpperCase() || "?", "#4a5568"]
    : [firstName(conversation).charAt(0), COLORS[conversation]];
  if (conversation === "player") return <StaffPhoto look={look} width={32}/>;
  return <span className={styles.tile} style={{ "--tile": color } as CSSProperties} aria-hidden="true">{letter}</span>;
}

/** Drawn again only when the text changes, not on every tick of the clock. */
function usePresence(person: PersonId) {
  const kind = useGameState((state) => presenceOf(state.people.whereabouts[person], state.clock.minutes).kind);
  const text = useGameState((state) => presenceOf(state.people.whereabouts[person], state.clock.minutes).text);
  return { kind, text };
}

function Light({ person }: { readonly person: PersonId }) {
  const { kind, text } = usePresence(person);
  return <span className={styles.presence}><span className={styles.light} data-kind={kind} aria-hidden="true" />{text}</span>;
}

interface EntryProps {
  readonly conversation: ConversationId;
  readonly messages: readonly ChatMessage[];
  readonly open: boolean;
  readonly onOpen: () => void;
}

function Entry({ conversation, messages, open, onOpen }: EntryProps) {
  const menu = useContextMenu();
  const last = messages.at(-1);
  const unread = messages.filter(({ read }) => !read).length;
  const asks = messages.some(({ replies }) => replies.length > 0);
  return (
    <li>
      <button
        type="button"
        className={styles.entry}
        aria-current={open}
        data-unread={unread > 0}
        onClick={onOpen}
        onContextMenu={(event) => menu.open(event, [
          { label: "Open", run: onOpen },
          { label: "Copy the last message", disabled: !last, run: () => last && void copyText(last.text.replace(/^\$ /gm, "")) },
        ])}
      >
        <Tile conversation={conversation} />
        <span className={styles.entryText}>
          <span className={styles.entryTop}>
            <strong>{conversation === "notes" ? "Notes to self" : PEOPLE[conversation].name}</strong>
            {last && <time>{formatTime(last.at)}</time>}
          </span>
          {conversation === "notes" ? <span className={styles.presence}>Ideas you had</span> : <Light person={conversation} />}
          {last && <span className={styles.preview}>{last.from === "player" && conversation !== "notes" && "You: "}{last.text.replace(/^\$ .+\n?/m, "")}</span>}
          {asks && <span className={styles.asks}>Waiting for your reply</span>}
        </span>
        {unread > 0 && <span className={styles.badge}><span className={styles.hidden}>Unread messages: </span>{unread}</span>}
      </button>
    </li>
  );
}

function Command({ command }: { readonly command: string }) {
  const menu = useContextMenu();
  const element = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);
  return (
    <div className={styles.command} onContextMenu={(event) => menu.open(event, [{ label: "Copy the command", run: () => void copyText(command) }])}>
      <code ref={element} tabIndex={0}>{command}</code>
      <button type="button" onClick={() => void copyText(command, element.current!).then(() => setCopied(true))} onBlur={() => setCopied(false)}>
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

/** PC-14: the address of a pull request opens in the browser. */
function Link({ address }: { readonly address: string }) {
  const game = useGame();
  const menu = useContextMenu();
  const open = () => {
    game.send({ type: "browser/navigated", address });
    game.send({ type: "computer/tool-opened", tool: "browser" });
  };
  return (
    <button
      type="button"
      className={styles.link}
      onClick={open}
      onContextMenu={(event) => menu.open(event, [{ label: "Open the link", run: open }, { label: "Copy the link's address", run: () => void copyText(address) }])}
    >
      {address}
    </button>
  );
}

const ADDRESS = new RegExp(`(${REQUESTS_SITE.replaceAll(".", "\\.")}/[\\w/-]+)`);
const withLinks = (text: string) => text.split(ADDRESS).map((part, index) => index % 2 === 1 ? <Link key={index} address={part} /> : part);

/** A message. A line that starts with "$ " is a command from somebody's terminal, and can be copied. */
function Text({ text }: { readonly text: string }) {
  return text.split(/^\$ (.+)\n?/m).map((part, index) => index % 2 === 1 ? <Command key={index} command={part} /> : part && <p key={index}>{withLinks(part.trimEnd())}</p>);
}

function Log({ conversation, messages }: { readonly conversation: ConversationId; readonly messages: readonly ChatMessage[] }) {
  const menu = useContextMenu();
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Only the log scrolls. scrollIntoView would also move the office around the monitor.
    const showNewest = () => log.current?.scrollTo({ top: log.current.scrollHeight });
    showNewest();
    // The three replies need room, so the log gets smaller when a question arrives.
    const observer = new ResizeObserver(showNewest);
    observer.observe(log.current!);
    return () => observer.disconnect();
  }, [conversation, messages.length]);
  return (
    <div ref={log} className={styles.log} role="log" aria-label="Messages" tabIndex={0}>
      {messages.length === 0 && <p className={styles.nothing}>No messages yet today.</p>}
      {messages.map((message, index) => {
        const before = messages[index - 1];
        const continues = before?.from === message.from && message.at - before.at < 3;
        return (
          <Fragment key={message.id}>
            <article
              className={styles.message}
              data-from={message.from === "player" ? "player" : "coworker"}
              data-continues={continues}
              onContextMenu={(event) => menu.open(event, [{ label: "Copy the message", run: () => void copyText(message.text.replace(/^\$ /gm, "")) }])}
            >
              {!continues && <Tile conversation={conversation === "notes" ? "notes" : message.from} />}
              <div>
                {!continues && (
                  <header>
                    <strong>{message.from === "player" ? "You" : firstName(message.from)}</strong>
                    <time>{formatTime(message.at)}</time>
                  </header>
                )}
                <Text text={message.text} />
              </div>
            </article>
            {message.note && <p className={styles.note}>{message.note}</p>}
          </Fragment>
        );
      })}
    </div>
  );
}

function Typing({ person, own }: { readonly person: PersonId; readonly own: OwnData<PeopleState> }) {
  const typing = useGameState(({ clock }) => own.getState().planned.some(({ kind, from, due }) =>
    (kind === "answer" || kind === "clue") && from === person && due - clock.minutes < 1));
  return (
    <p className={styles.typing} data-typing={typing}>
      {typing && <>{firstName(person)} is typing<span className={styles.dots} aria-hidden="true"><i /><i /><i /></span></>}
    </p>
  );
}

function ReplyTray({ person, question }: { readonly person: PersonId; readonly question: ChatMessage | undefined }) {
  const game = useGame();
  const free = useGameState((state) => STAGES[state.story.stage].free);
  const [, own] = useOwnData<PeopleState>("people-and-time");
  const desk = { game, own };
  const asks = useGameState(() => person === "marcus" && canAsk(desk));
  if (!question && !asks) {
    return <div className={styles.tray}><p>Nothing to answer right now.</p></div>;
  }
  return (
    <div className={styles.tray}>
      {question && (
        <div role="group" aria-label={`Reply to ${firstName(person)}`}>
          <p>Reply to {firstName(person)}:</p>
          <div className={styles.replies}>
            {question.replies.map(({ text }) => (
              <button key={text} type="button" disabled={!free} onClick={() => game.send({ type: "chat/replied", id: question.id, reply: text })}>
                {text}
              </button>
            ))}
          </div>
        </div>
      )}
      {asks && (
        <div role="group" aria-label={`Ask ${firstName(person)}`}>
          <p>Ask {firstName(person)}:</p>
          <div className={styles.replies}>
            {canAskWhichPart(desk) && <button type="button" onClick={() => askWhichPart(desk)}>{commandWords.askWhichPart}</button>}
            <button type="button" onClick={() => askForCommand(desk)}>{commandWords.ask}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function ReportButton() {
  const game = useGame();
  const [,own] = useOwnData<PeopleState>("people-and-time");
  useGameState(s=>Math.floor(s.clock.minutes));
  useGameState(s=>s.clock.paused);
  const desk={game,own};
  const option=progressOption(desk,useWork().builds);
  return option ? <button className={styles.report} type="button" disabled={option.disabled}
    onClick={()=>reportProgress(desk,option.number)}>{option.disabled ? "Waiting on build #"+option.number : option.text}</button> : null;
}

export function Chat() {
  const game = useGame();
  const [{ messages, open }, own] = useOwnData<PeopleState>("people-and-time");
  const name = useGameState((state) => state.player.name);
  const topic = useGameState(subject);
  const unreadOnTaskbar = useGameState((state) => state.people.unreadMessages);
  const visible = useGameState(({ player, computer }) =>
    player.place === "desk" && player.view === "monitor" && computer.openTool === "chat");

  useEffect(() => {
    if (visible) {
      openConversation({ game, own }, mostUrgent(own.getState().messages, own.getState().open));
    }
  }, [visible, game, own]);

  // The number on the task bar counts what is new since the player last looked at Deskside. The marks in the list stay
  // until the player opens that conversation.
  useEffect(() => {
    if (visible) {
      markRead({ game, own });
      if (unreadOnTaskbar > 0) {
        game.send({ type: "chat/read" });
      }
    }
  }, [visible, unreadOnTaskbar, messages, open, game, own]);

  const inConversation = (conversation: ConversationId) => messages.filter((message) => message.conversation === conversation);
  const shown = inConversation(open);
  const hasNotes = messages.some(({ conversation }) => conversation === "notes");
  const list: readonly ConversationId[] = [...PERSON_IDS, ...(hasNotes ? ["notes" as const] : [])];
  return (
    <section className={styles.deskside} aria-label="Deskside">
      <header className={styles.bar}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 20h9M8.5 20V13l6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M11.5 4.5 18 11l3-6-4-4z" fill="currentColor" />
        </svg>
        <h2>Deskside</h2>
        <span>{name}</span>
      </header>
      <nav aria-label="Conversations">
        <ul>
          {list.map((conversation) => (
            <Entry
              key={conversation}
              conversation={conversation}
              messages={inConversation(conversation)}
              open={conversation === open}
              onOpen={() => openConversation({ game, own }, conversation)}
            />
          ))}
        </ul>
      </nav>
      <div className={styles.conversation}>
        <header className={styles.about}>
          {open === "notes" ? <><h3>Notes to self</h3><p>Ideas from your breaks. Nobody else can see them.</p></> : (
            <>
              <h3>{PEOPLE[open].name}{open==="marcus" && topic && " · "+game.missions[topic]?.ticket.number}</h3>
              <p>{PEOPLE[open].role} · “{MOTTOS[open]}”</p>
            </>
          )}
        </header>
        {open==="diane" && <ReportButton/>}
        <Log conversation={open} messages={shown} />
        {open !== "notes" && (
          <>
            <Typing person={open} own={own} />
            <ReplyTray person={open} question={shown.findLast(({ replies }) => replies.length > 0)} />
          </>
        )}
      </div>
    </section>
  );
}
