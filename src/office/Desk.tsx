import { useEffect, useRef, useState } from "react";
import { mugs, pictures, emptyDesk, type DeskAction, type Section } from "../shared/desk.ts";
import { useGame, useGameState, useOwnData, useWork } from "../shared/hooks.ts";
import type { MissionId } from "../shared/missions.ts";
import { StaffPhoto } from "../shared/StaffPhoto.tsx";
import { isComputerDown, subject, TEST_SITE } from "../shared/state.ts";
import { cardStatus, short } from "../shared/work.ts";
import { look, type OfficeState, takeOut } from "./player.ts";
import { DeskStill } from "./DeskStill.tsx";
import css from "./Desk.module.css";

const labels: Record<Section, string> = {
  desk: "My desk",
  box: "Desk box",
  picture: "Picture",
  mug: "Mug",
  plant: "Plant",
  lamp: "Lamp",
  plate: "Nameplate",
  notes: "Next step",
  build: "Build slip",
  board: "Team board",
  printer: "Printer",
};
const objects: [Section, number, number, number, number][] = [
  ["plate", 108, 150, 190, 61],
  ["lamp", 92, 223, 112, 87],
  ["picture", 198, 329, 111, 97],
  ["build", 310, 166, 376, 214],
  ["notes", 708, 245, 143, 108],
  ["plant", 859, 256, 111, 144],
  ["mug", 772, 381, 85, 81],
];
function useAction() {
  const game = useGame();
  return (action: DeskAction) => game.send({ type: "desk/acted", action });
}

function Notes() {
  const game = useGame();
  const act = useAction();
  const automatic = useGameState(subject);
  const { drafts, pins } = useGameState((s) => s.desk);
  const today = useGameState((s) => s.today);
  const missions = useGameState((s) => s.missions);
  const ids = today.filter((id) => missions[id].status !== "waiting");
  const [chosen, choose] = useState(automatic ?? ids[0]);
  const [saved, setSaved] = useState(false);
  const [tooLong, setTooLong] = useState(false);
  if (!chosen) return <p>Your first ticket hasn’t arrived.</p>;
  const text = drafts[chosen] ?? pins[chosen] ?? "";
  const save = (value: string) => setSaved(act({ type: "pin", id: chosen, text: value }));
  return (
    <>
      <label>
        Note for
        <select
          value={chosen}
          onChange={(e) => {
            choose(e.target.value as MissionId);
            setSaved(false);
            setTooLong(false);
          }}
        >
          {ids.map((id) => (
            <option key={id} value={id}>
              {game.missions[id]?.ticket.number} · {game.missions[id]?.ticket.subject}
            </option>
          ))}
        </select>
      </label>
      {pins[chosen] && <blockquote>{pins[chosen]}</blockquote>}
      <label>
        One thought for when you come back
        <textarea
          rows={4}
          value={text}
          onChange={(e) => {
            setSaved(false);
            setTooLong(e.target.value.length > 400);
            act({ type: "draft", id: chosen, text: e.target.value });
          }}
          placeholder="What will you try next?"
        />
      </label>
      <small>{text.length} / 400 · One line. Only you can read it.</small>
      <button disabled={tooLong || !text.trim() || /[\r\n]/.test(text)} onClick={() => save(text)}>
        {pins[chosen] ? "Replace pin" : "Pin next step"}
      </button>
      {pins[chosen] && <button onClick={() => save("")}>Unpin</button>}
      <p role="status">
        {tooLong
          ? "That edit would exceed 400 characters. Try a shorter line."
          : saved
            ? pins[chosen]
              ? "Pinned to the desk."
              : "Pin removed."
            : /[\r\n]/.test(text)
              ? "Keep this to one line."
              : ""}
      </p>
    </>
  );
}

function Board() {
  const game = useGame();
  const act = useAction();
  const current = useGameState(subject);
  const work = useWork();
  const today = useGameState((s) => s.today);
  const missions = useGameState((s) => s.missions);
  const focus = useGameState((s) => s.desk.focus);
  return (
    <>
      <p>Choose a subject for your notes, the duck or a question for Marcus.</p>
      {today
        .filter((id) => missions[id].status !== "waiting")
        .map((id) => {
          const ticket = game.missions[id]?.ticket;
          return (
            <article className={css.card} key={id}>
              <small>
                {ticket?.number} · {cardStatus(id, missions[id], work)}
              </small>
              <strong>{ticket?.subject}</strong>
              {work.requests
                .filter((r) => r.ticket === id)
                .map((r) => (
                  <small key={r.number}>
                    #{r.number} · {r.status} · {short(r.head)}
                    {r.read && (r.read === r.head ? " · read" : " · earlier version read")}
                  </small>
                ))}
              {missions[id].status === "open" && (
                <button aria-pressed={current === id} onClick={() => act({ type: "focus", id })}>
                  {current === id ? "Current subject" : "About this ticket"}
                </button>
              )}
            </article>
          );
        })}
      {focus && <button onClick={() => act({ type: "focus", id: null })}>Choose automatically</button>}
    </>
  );
}

function BuildSlip() {
  const game = useGame();
  const work = useWork();
  const current = useGameState(subject);
  const deployed = useGameState((s) => s.computer.deployed);
  const down = useGameState(isComputerDown);
  const seated = useGameState((s) => s.player.place === "desk");
  const open = (tool: "studio" | "browser" | "build-mule", number?: number) => {
    if (!look(game, "monitor")) return;
    if (tool === "browser") game.send({ type: "browser/navigated", address: TEST_SITE });
    game.send({ type: "computer/tool-opened", tool, number });
  };
  const { local } = work;
  const jobs = [...work.builds].reverse();
  return (
    <>
      <h3>Working copy</h3>
      <p>
        {local
          ? local.scope + " · " + local.outcome + (local.current ? " · current files" : " · files changed since")
          : "No local result yet."}
      </p>
      <h3>On the test site</h3>
      <p>{short(deployed)}</p>
      {seated && !down && (
        <>
          <button onClick={() => open("studio")}>Open Studio</button>
          <button onClick={() => open("browser")}>Visit test site</button>
        </>
      )}
      <h3>Build Mule · newest first</h3>
      {!jobs.length && <p>No jobs yet.</p>}
      {jobs.map((b) => (
        <article key={b.number} className={css.card}>
          <small>
            {b.mission ? game.missions[b.mission]?.ticket.number : "Repository"}
            {b.mission && current === b.mission ? " · current subject" : ""}
          </small>
          <strong>
            #{b.number} · {b.branch ?? "master"} · {short(b.commit)}
          </strong>
          <div>
            {b.status}
            {b.deployed ? (b.commit === deployed ? " · on test" : " · previously deployed") : b.branch ? " · branch only" : ""}
          </div>
          {seated && !down && <button onClick={() => open("build-mule", b.number)}>Open build #{b.number}</button>}
        </article>
      ))}
    </>
  );
}

function Printer({ plate }: { plate: boolean }) {
  const act = useAction();
  const d = useGameState((s) => s.desk);
  const name = useGameState((s) => s.player.name);
  const gwen = useGameState(
    (s) =>
      s.story.stage === "work" &&
      s.people.whereabouts.gwen.place === "own-desk" &&
      s.people.whereabouts.gwen.arrivesAt <= s.clock.minutes,
  );
  const [cyan, setCyan] = useState(false);
  return (
    <>
      {d.strip === "absent" ? (
        <>
          <p>Facilities has ordered your nameplate. You can print a temporary one.</p>
          <div className={css.strip}>
            {name}
            <small>New developer</small>
          </div>
          <button onClick={() => setCyan(true)}>Color</button>
          <button onClick={() => act({ type: "print" })}>Print in black and white</button>
          {cyan && <p role="status">It is out of cyan. Your name will look just as good in black.</p>}
        </>
      ) : d.strip === "tray" ? (
        <>
          <p>One strip in the tray. {d.due && "Facilities will bring it over on the next round."}</p>
          {plate ? (
            <button onClick={() => act({ type: "view", section: "printer" })}>Check the printer</button>
          ) : (
            <button onClick={() => act({ type: "collect" })}>Collect name strip</button>
          )}
        </>
      ) : d.strip === "carrying" ? (
        <p>Take your strip back to your desk.</p>
      ) : (
        <div className={css.strip}>
          {name}
          <small>{d.crossed ? <s>New</s> : "New"} developer</small>
        </div>
      )}
      {!plate && (
        <>
          <h3>Lost and found</h3>
          {d.lost === "printer" && <button onClick={() => act({ type: "inspect" })}>Look under the blue mug</button>}
          {d.lost === "read" && (
            <>
              <p>“GWEN” in permanent marker. The word “permanent” appears to have been optimistic.</p>
              {gwen && <button onClick={() => act({ type: "return" })}>Give it back to Gwen</button>}
              <button onClick={() => act({ type: "counter" })}>Leave on the counter</button>
            </>
          )}
          {d.lost === "counter" && <p>The mug is waiting on the counter.</p>}
          {d.lost === "gwen" && <p>Resolved. Please stop bringing me blue mugs.</p>}
        </>
      )}
    </>
  );
}

function Detail({ section }: { section: Section }) {
  const game = useGame();
  const d = useGameState((s) => s.desk);
  const name = useGameState((s) => s.player.name);
  const id = useGameState(subject);
  const work = useWork();
  const act = useAction();
  const decor = d.decor;
  const set = (patch: Partial<typeof decor>) => act({ type: "decorate", decor: { ...decor, ...patch } });
  const go = (key: Section) => act({ type: "view", section: key });
  const job = work.builds.findLast((b) => b.mission === id) ?? work.builds.at(-1);
  switch (section) {
    case "desk":
      return (
        <>
          <div className={css.id}>
            <StaffPhoto width={78} look={d.look} />
            <div>
              <small>STAFF · TEMPORARY</small>
              <strong>{name}</strong>Developer
            </div>
          </div>
          {!d.unpacked && (
            <>
              <p>Facilities left a box under the desk.</p>
              <button onClick={() => go("box")}>Open desk box</button>
            </>
          )}
          {d.strip === "absent" && <button onClick={() => go("plate")}>Print a name strip</button>}
          {id && d.pins[id] && <blockquote>{d.pins[id]}</blockquote>}
          <h3>Build Mule</h3>
          <p>
            {job
              ? (job.mission ? game.missions[job.mission]?.ticket.number + " · " : "Repository · ") +
                "#" +
                job.number +
                " · " +
                (job.branch ?? "master") +
                " · " +
                job.status
              : "Waiting for the first job."}
          </p>
          <button onClick={() => go("notes")}>Pin a thought</button>
          <button onClick={() => go("build")}>Check versions</button>
          {d.remember && <button onClick={() => act({ type: "forget" })}>Forget my look for future days</button>}
        </>
      );
    case "box":
      return (
        <>
          <p>A postcard, a small plant and a mug. The packing slip says “Some assembly discouraged.”</p>
          <button
            onClick={() => {
              set({ photo: 1, plant: true, mug: 1 });
              go("desk");
            }}
          >
            Unpack
          </button>
          <button onClick={() => go("desk")}>Later</button>
          <button
            onClick={() => {
              set(emptyDesk);
              go("desk");
            }}
          >
            Leave it empty
          </button>
        </>
      );
    case "lamp":
      return (
        <>
          <p>Property of Third Prairie Savings Bank. Return to basement upon retirement.</p>
          <button onClick={() => set({ lamp: !decor.lamp })}>Switch {decor.lamp ? "off" : "on"}</button>
        </>
      );
    case "picture":
      return (
        <>
          <p>One place for a favorite photograph.</p>
          {pictures.map((p, i) => (
            <button key={p} aria-pressed={decor.photo === i} onClick={() => set({ photo: i })}>
              {p}
            </button>
          ))}
          {decor.photo === 3 && <p>The duck insisted on a bow tie.</p>}
        </>
      );
    case "plant":
      return (
        <>
          <p>{decor.turned ? "It’s getting used to the view." : "A fortnight without water. Still here."}</p>
          <button onClick={() => set({ plant: !decor.plant })}>{decor.plant ? "Put away" : "Place the plant"}</button>
          {decor.plant && <button onClick={() => set({ turned: !decor.turned })}>Turn the pot</button>}
        </>
      );
    case "mug":
      return (
        <>
          <p>Choose a cup. Fresh coffee is in the kitchen.</p>
          {mugs.map((p, i) => (
            <button key={p} aria-pressed={decor.mug === i} onClick={() => set({ mug: i })}>
              {p}
            </button>
          ))}
          {decor.mug === 2 && <p>Yours has a gold emblem. Gwen’s doesn’t.</p>}
        </>
      );
    case "board":
      return <Board />;
    case "notes":
      return <Notes />;
    case "build":
      return <BuildSlip />;
    case "plate":
    case "printer":
      return <Printer plate={section === "plate"} />;
  }
}

export function Desk({ section }: { section: Section }) {
  const game = useGame();
  const act = useAction();
  const [office] = useOwnData<OfficeState>("office");
  const seated = useGameState((s) => s.player.place === "desk");
  const paused = useGameState((s) => s.clock.paused);
  const home = useRef<HTMLButtonElement>(null);
  const area = useRef<HTMLElement>(null);
  const close = () => act({ type: "view", section: null });
  const go = (section: Section) => act({ type: "view", section });
  useEffect(() => {
    document.exitPointerLock?.();
    home.current?.focus();
  }, []);
  useEffect(() => {
    if (area.current) area.current.scrollTop = 0;
  }, [section]);
  return (
    <div
      className={css.scrim}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || paused) return;
        e.stopPropagation();
        if (e.key === "Escape") {
          e.preventDefault();
          close();
        }
        if (e.key === "Tab") {
          const items = e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled),textarea,select");
          if (e.shiftKey && document.activeElement === items[0]) {
            e.preventDefault();
            items[items.length - 1]?.focus();
          } else if (!e.shiftKey && document.activeElement === items[items.length - 1]) {
            e.preventDefault();
            items[0]?.focus();
          }
        }
      }}
    >
      <div role="dialog" aria-label="Office details" aria-modal="true" className={css.frame} data-seated={seated}>
        <header>
          <strong>
            Third Prairie <span>·</span> {seated ? "Your desk" : "Fourth floor"}
          </strong>
          <button type="button" ref={home} onClick={close}>
            Back <kbd>Esc</kbd>
          </button>
        </header>
        <div className={seated ? css.spread : css.station}>
          {seated && (
            <div className={css.illustration}>
              <div className={css.art}>
                <DeskStill cup={office.cup === "desk"} />
                {objects.map(([key, x, y, w, h]) => (
                  <button
                    type="button"
                    key={key}
                    title={labels[key]}
                    aria-label={"Inspect " + labels[key]}
                    className={css.hit}
                    style={{ left: x / 10 + "%", top: y / 6 + "%", width: w / 10 + "%", height: h / 6 + "%" }}
                    onClick={() => go(key)}
                  />
                ))}
                <button
                  className={css.hit}
                  style={{ left: "65%", top: "63%", width: "9%", height: "10%" }}
                  aria-label="Talk to the desk duck"
                  title="Talk to the duck"
                  onClick={() => takeOut(game, "duck")}
                />
                <button
                  className={css.hit}
                  style={{ left: "9%", top: "76%", width: "17%", height: "16%" }}
                  aria-label="Read training notes"
                  title="Read training notes"
                  onClick={() => takeOut(game, "notebook")}
                />
              </div>
              <nav>
                {(Object.keys(labels) as Section[]).map((key) => (
                  <button key={key} aria-pressed={key === section} onClick={() => go(key)}>
                    {labels[key]}
                  </button>
                ))}
                <button onClick={() => takeOut(game, "duck")}>Duck</button>
                <button onClick={() => takeOut(game, "notebook")}>Notebook</button>
              </nav>
            </div>
          )}
          <aside ref={area}>
            <h2>{labels[section]}</h2>
            <Detail key={section} section={section} />
          </aside>
        </div>
      </div>
    </div>
  );
}
