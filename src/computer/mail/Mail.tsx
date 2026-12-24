import { useEffect, useState } from "react";
import { useOwnData } from "../../shared/hooks.ts";
import type { Named } from "../../shared/people.ts";
import { writeAbout } from "../../shared/player-text.ts";
import { formatTime } from "../../shared/time.ts";
import type { ComputerState } from "../state.ts";
import styles from "./Mail.module.css";
import { type MailMessage, useMail } from "./messages.ts";

const FOLDERS = ["Inbox", "Sent", "Signature"] as const;
type Folder = (typeof FOLDERS)[number];

/** The email signature that the player created before the first standup (DAY-3). */
function Signature({ player: { name, pronouns } }: { readonly player: Named }) {
  if (!name) {
    return <p className={styles.empty}>You have no signature yet.</p>;
  }
  return (
    <address className={styles.signature}>
      <strong>{name}</strong> <span>({pronouns.subject}/{pronouns.object})</span><br />
      Junior Developer<br />
      Third Prairie Savings Bank, 555-0100, extension 417<br />
      <small>This message may contain information. If it was not meant for you, please forget it.</small>
    </address>
  );
}

function sentAt({ at, sent }: MailMessage): string {
  return sent ?? `Tue ${formatTime(at)}`;
}

function Message({ message, player }: { readonly message: MailMessage; readonly player: Named }) {
  return (
    <article className={styles.message}>
      <header>
        <h3>{message.subject}</h3>
        <p><strong>{message.signed ? player.name : message.from}</strong> to {message.to ?? "you"}, {sentAt(message)}</p>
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
  const messages = folder === "Inbox" ? inbox : sent;
  const message = messages.find(({ id }) => id === chosen);
  const unread = inbox.filter(({ id }) => !readMail.includes(id)).length;

  useEffect(() => {
    if (message && !own.getState().readMail.includes(message.id)) {
      own.setState({ ...own.getState(), readMail: [...own.getState().readMail, message.id] });
    }
  }, [message, own]);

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
                >
                  <span className={styles.from}>{item.signed ? `To: ${item.to}` : item.from}</span>
                  <time>{sentAt(item)}</time>
                  <span className={styles.subject}>{item.subject}</span>
                </button>
              </li>
            ))}
            {messages.length === 0 && <li className={styles.empty}>Nothing here.</li>}
          </ul>
          <div className={styles.reader}>
            {message ? <Message message={message} player={player} /> : <p className={styles.empty}>Choose a message to read it.</p>}
          </div>
        </>
      )}
    </div>
  );
}
