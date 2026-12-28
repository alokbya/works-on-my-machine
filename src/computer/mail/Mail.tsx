import { type FormEvent, useEffect, useState } from "react";
import { copyText } from "../../shared/clipboard.ts";
import { useContextMenu } from "../../shared/context-menu.ts";
import { useGame, useOwnData } from "../../shared/hooks.ts";
import { shortName } from "../../shared/people.ts";
import { writeAbout } from "../../shared/player-text.ts";
import type { GameState } from "../../shared/state.ts";
import { formatTime } from "../../shared/time.ts";
import type { ComputerState } from "../state.ts";
import styles from "./Mail.module.css";
import { type MailMessage, useMail } from "./messages.ts";

const FOLDERS = ["Inbox", "Sent", "Signature"] as const;
type Folder = (typeof FOLDERS)[number];
type Player = GameState["player"];

const LONGEST_NAME = 60;

/** The email signature that the player created before the first standup (DAY-3). */
function Signature({ player: { fullName, pronouns } }: { readonly player: Player }) {
  if (!fullName) {
    return <p className={styles.empty}>You have no signature yet.</p>;
  }
  return (
    <address className={styles.signature}>
      <strong>{fullName}</strong> <span>({pronouns.subject}/{pronouns.object})</span><br />
      Junior Developer, Internal Applications<br />
      Third Prairie Savings Bank<br />
      <small>This email may be confidential. If it is not for you, please unread it.</small>
    </address>
  );
}

/** Both names of the player, which can still change after the first standup. */
function Names({ player: { name, fullName } }: { readonly player: Player }) {
  const game = useGame();
  const [draft, setDraft] = useState<{ readonly name: string; readonly fullName: string } | null>(null);
  if (!fullName) {
    return null;
  }
  if (!draft) {
    return (
      <div className={styles.names}>
        <p>Coworkers call you <strong>{name}</strong>.</p>
        <button type="button" onClick={() => setDraft({ name, fullName })}>Change names</button>
      </div>
    );
  }
  function save(event: FormEvent): void {
    event.preventDefault();
    if (draft && game.send({ type: "story/names-changed", fullName: draft.fullName, name: draft.name.trim() || shortName(draft.fullName) })) {
      setDraft(null);
    }
  }
  return (
    <form className={styles.names} aria-label="Your names" autoComplete="off" onSubmit={save}>
      <label>
        Full name, for your signature
        <input autoFocus value={draft.fullName} maxLength={LONGEST_NAME} spellCheck={false} onChange={({ target }) => setDraft({ ...draft, fullName: target.value })} />
      </label>
      <label>
        Preferred name, for your coworkers
        <input value={draft.name} placeholder={shortName(draft.fullName)} maxLength={LONGEST_NAME} spellCheck={false} onChange={({ target }) => setDraft({ ...draft, name: target.value })} />
      </label>
      <button type="submit" disabled={!draft.fullName.trim()}>Save</button>
      <button type="button" onClick={() => setDraft(null)}>Cancel</button>
    </form>
  );
}

function sentAt({ at, sent }: MailMessage): string {
  return sent ?? `Tue ${formatTime(at)}`;
}

function Message({ message, player }: { readonly message: MailMessage; readonly player: Player }) {
  return (
    <article className={styles.message}>
      <header>
        <h3>{message.subject}</h3>
        <p><strong>{message.signed ? player.fullName : message.from}</strong> to {message.to ?? "you"}, {sentAt(message)}</p>
      </header>
      <div className={styles.text}>{writeAbout(player, message.body)}</div>
      {message.signed && <Signature player={player} />}
    </article>
  );
}

export function Mail() {
  const [{ readMail }, own] = useOwnData<ComputerState>("computer");
  const { inbox, sent, player } = useMail();
  const [folder, setFolder] = useState<Folder>("Inbox");
  const [chosen, setChosen] = useState<string | null>(null);
  const menu = useContextMenu();
  const messages = folder === "Inbox" ? inbox : sent;
  const message = messages.find(({ id }) => id === chosen);
  const unread = inbox.filter(({ id }) => !readMail.includes(id)).length;

  useEffect(() => {
    if (message && !own.getState().readMail.includes(message.id)) {
      own.setState({ ...own.getState(), readMail: [...own.getState().readMail, message.id] });
    }
  }, [message, own]);

  const copy = ({ subject, body }: MailMessage) => void copyText(`${subject}\n\n${writeAbout(player, body)}`);
  /** A message that is open counts as read, so it closes first. */
  const markUnread = (id: string) => {
    if (id === chosen) {
      setChosen(null);
    }
    own.setState({ ...own.getState(), readMail: own.getState().readMail.filter((other) => other !== id) });
  };
  return (
    <div className={styles.mail}>
      <nav className={styles.folders} aria-label="Mail folders">
        {FOLDERS.map((name) => (
          <button key={name} type="button" aria-pressed={name === folder} onClick={() => { setFolder(name); setChosen(null); }}>
            {name}{name === "Inbox" && unread > 0 && <span className={styles.unread}>{unread}</span>}
          </button>
        ))}
      </nav>
      {folder === "Signature" ? (
        <div className={styles.reader}>
          <article className={styles.message}>
            <header><h3>Your signature</h3><p>Goes below every message that you send.</p></header>
            <Signature player={player} />
            <Names player={player} />
          </article>
        </div>
      ) : (
        <>
          <ul className={styles.list} aria-label={folder}>
            {messages.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={item.id === chosen}
                  className={folder === "Inbox" && !readMail.includes(item.id) ? styles.new : ""}
                  onClick={() => setChosen(item.id)}
                  onContextMenu={(event) => menu.open(event, [
                    { label: "Open", run: () => setChosen(item.id) },
                    folder === "Inbox" && { label: "Mark as unread", disabled: !readMail.includes(item.id), run: () => markUnread(item.id) },
                    { label: "Copy the message", run: () => copy(item) },
                  ])}
                >
                  <span className={styles.from}>{item.signed ? `To: ${item.to}` : item.from}</span>
                  <time>{sentAt(item)}</time>
                  <span className={styles.subject}>{item.subject}</span>
                </button>
              </li>
            ))}
            {messages.length === 0 && <li className={styles.empty}>Nothing here.</li>}
          </ul>
          <div className={styles.reader} onContextMenu={(event) => menu.open(event, [message && { label: "Copy the message", run: () => copy(message) }])}>
            {message ? <Message message={message} player={player} /> : <p className={styles.empty}>Choose a message to read it.</p>}
          </div>
        </>
      )}
    </div>
  );
}
