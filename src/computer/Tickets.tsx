import { useState } from "react";
import Markdown from "react-markdown";
import { copyText } from "../shared/clipboard.ts";
import { type MenuItem, useContextMenu } from "../shared/context-menu.ts";
import { useGame, useGameState, useOwnData } from "../shared/hooks.ts";
import { canCloseEarly, describeStatus, type MissionId, type MissionProgress } from "../shared/missions.ts";
import { PEOPLE } from "../shared/people.ts";
import { writeAbout } from "../shared/player-text.ts";
import { currentMission } from "../shared/state.ts";
import { CLOSED_EARLY, closeTicket } from "../shared/tickets.ts";
import { formatTime } from "../shared/time.ts";
import type { ComputerState } from "./state.ts";
import styles from "./Tickets.module.css";

function useTicketItems(): (id: MissionId) => readonly MenuItem[] {
  const { missions } = useGame();
  return (id) => {
    const { number, subject } = missions[id]!.ticket;
    return [
      { label: "Copy the ticket number", run: () => void copyText(number) },
      { label: "Copy the number and the subject", run: () => void copyText(`${number} ${subject}`) },
    ];
  };
}

function Status({ of }: { readonly of: MissionProgress }) {
  const status = describeStatus(of);
  return <span className={status === "Closed" ? styles.closed : styles.open}>{status}</span>;
}

function Ticket({ id, stay }: { readonly id: MissionId; readonly stay: () => void }) {
  const game = useGame();
  const topic = useGameState(state=>state.desk.focus);
  const { ticket } = game.missions[id]!;
  const progress = useGameState((state) => state.missions[id]);
  const player = useGameState((state) => state.player);
  const deployed = useGameState((state) => state.computer.deployed);
  const [{ closedAt }] = useOwnData<ComputerState>("computer");
  const [refused, setRefused] = useState<string | null>(null);
  const menu = useContextMenu();
  const ticketItems = useTicketItems();

  const openLink = (address: string) => {
    game.send({ type: "browser/navigated", address });
    game.send({ type: "computer/tool-opened", tool: "browser" });
  };

  const closed = `Closed${closedAt[id] !== undefined ? ` at ${formatTime(closedAt[id])}` : ""}.`;

  return (
    <article className={styles.ticket} onContextMenu={(event) => menu.open(event, ticketItems(id))}>
      <header>
        <p className={styles.number}>{ticket.number}</p>
        <h3>{ticket.subject}</h3>
        <dl>
          <div><dt>Status</dt><dd><Status of={progress} /></dd></div>
          <div><dt>Reported by</dt><dd>{PEOPLE[ticket.from].name}</dd></div>
          <div><dt>Assigned to</dt><dd>{player.fullName}</dd></div>
        </dl>
      </header>
      {progress.status==="open" && <button type="button" aria-pressed={topic===id}
        onClick={()=>game.send({type:"desk/acted",action:{type:"focus",id: topic===id ? null : id}})}>About this ticket</button>}
      <div className={styles.text}>
        <Markdown
          urlTransform={(url) => url}
          components={{
            a: ({ href = "", children }) => (
              <a
                href={href}
                onClick={(event) => { event.preventDefault(); openLink(href); }}
                onContextMenu={(event) => menu.open(event, [
                  { label: "Open the link", run: () => openLink(href) },
                  { label: "Copy the link's address", run: () => void copyText(href) },
                ])}
              >
                {children}
              </a>
            ),
          }}
        >
          {writeAbout(player, ticket.body)}
        </Markdown>
      </div>
      <footer>
        {progress.status === "closed" ? <p className={styles.done}>{closed} Nobody will thank you, but it works.</p>
        : progress.closedEarly ? <p className={styles.done}>{closed} Your fix is not on the test site yet. {CLOSED_EARLY}</p>
        : (
          <>
            <button
              type="button"
              onClick={() => {
                if (canCloseEarly(progress)) {
                  stay(); // The next ticket would take the place of what this one says about the merge.
                }
                setRefused(closeTicket(game, id));
              }}
            >
              Close ticket
            </button>
            {canCloseEarly(progress) && <p>This ticket has a pull request. After the merge, it closes by itself when the test site is right. You can also close it now.</p>}
            <p>{deployed ? <>The test site runs commit <code>{deployed.slice(0, 7)}</code>.</> : "The test site is starting."}</p>
            {/* Below a long ticket, the answer would otherwise appear where nobody sees it. */}
            {refused && <p role="alert" className={styles.refused} key={refused} ref={(line) => { line?.scrollIntoView({ block: "nearest" }); }}>{refused}</p>}
          </>
        )}
      </footer>
    </article>
  );
}

export function Tickets() {
  const game = useGame();
  const today = useGameState((state) => state.today);
  const missions = useGameState((state) => state.missions);
  const ids = today.filter((id) => game.missions[id] && missions[id].status !== "waiting");
  const menu = useContextMenu();
  const ticketItems = useTicketItems();
  const [chosen, setChosen] = useState<MissionId | null>(null);
  const current = useGameState(currentMission);
  // The ticket to work on is on the screen at first.
  const shown = chosen ?? current ?? ids.at(-1);
  return (
    <div className={styles.tickets}>
      <nav aria-label="Your tickets">
        <h3>Assigned to you</h3>
        {ids.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === shown}
            onClick={() => setChosen(id)}
            onContextMenu={(event) => menu.open(event, [{ label: "Open", run: () => setChosen(id) }, ...ticketItems(id)])}
          >
            <Status of={missions[id]} />
            <strong>{game.missions[id]!.ticket.number}</strong>
            <span>{game.missions[id]!.ticket.subject}</span>
          </button>
        ))}
        {ids.length === 0 && <p>No tickets yet. Enjoy it.</p>}
      </nav>
      <div className={styles.detail}>{shown && <Ticket key={shown} id={shown} stay={() => setChosen(shown)} />}</div>
    </div>
  );
}
