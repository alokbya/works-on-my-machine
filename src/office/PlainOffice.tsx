// The office without 3D: the same places and breaks as plain buttons. For browsers without WebGL, and for a player
// who does not want to wait for the 3D scene.

import { computerSign } from "../shared/computer-sign.ts";
import { useGame, useGameState, useOwnData } from "../shared/hooks.ts";
import { PEOPLE, PERSON_IDS } from "../shared/people.ts";
import { coffeeHelps } from "../shared/state.ts";
import styles from "./Office.module.css";
import { approach, coffeeStep, hasAttention, HEADPHONES_LABEL, look, type OfficeState, sitDown, standUp, takeOut, useCoffeeMachine, useHeadphones } from "./player.ts";

const HERE = {
  "outside": "Outside",
  "desk": "Your desk",
  "walking": "Between the cubicles",
  "standup-area": "The standup area",
  "coffee-machine": "The coffee machine",
  "window-loop": "The windows",
  "bathroom-stall": "A quiet stall",
} as const;

export function PlainOffice({ note }: { readonly note: string }) {
  const game = useGame();
  const [ownState, own] = useOwnData<OfficeState>("office");
  const place = useGameState((state) => state.player.place);
  const active = useGameState(hasAttention);
  const talking = useGameState((state) => state.people.visitor?.arrived === true && state.player.place === "desk");
  const step = useGameState((state) => coffeeStep(ownState, state.clock.minutes));
  const people = useGameState((state) => state.people.whereabouts);
  const steaming = useGameState(coffeeHelps);
  const headphones = useGameState((state) => state.player.headphones ? "on" : "off");
  const computer = useGameState(computerSign);
  const button = (label: string, run: () => unknown) => <button key={label} type="button" onClick={run}>{label}</button>;
  const goTo = (to: "coffee-machine" | "window-loop") => {
    standUp(game, own);
    game.send({ type: "player/moved-to", place: to });
  };

  return (
    <div className={styles.plain}>
      <section>
        <p className={styles.note} role="status">{note}</p>
        <h2>{HERE[place]}</h2>
        {steaming && ownState.cup === "desk" && place === "desk" && <p className={styles.note}>Your coffee is steaming.</p>}
        {computer && <p className={styles.note} role="status">Your desk: {computer}.</p>}
        {active && !talking && (
          <>
            <div className={styles.choices}>
              {place === "desk" && button("Look at the monitor", () => look(game, "monitor"))}
              {place === "desk" && button("My desk", () => game.send({type:"desk/acted",action:{type:"view",section:"desk"}}))}
              {button("Check the printer", () => game.send({type:"desk/acted",action:{type:"view",section:"printer"}}))}
              {button("Read the team board", () => game.send({type:"desk/acted",action:{type:"view",section:"board"}}))}
              {place === "desk" && button("Open the notebook", () => takeOut(game, "notebook"))}
              {place === "desk" && button("Talk to the duck", () => takeOut(game, "duck"))}
              {place === "desk" && button(HEADPHONES_LABEL[headphones], () => useHeadphones(game))}
              {place === "coffee-machine" && step === "start" && button("Make a coffee", () => useCoffeeMachine(game, own))}
              {place === "coffee-machine" && step === "wait" && <p>The coffee machine is thinking about it.</p>}
              {place === "coffee-machine" && step === "take" && button("Take your coffee", () => useCoffeeMachine(game, own))}
              {place === "window-loop" && button("Walk all the way around", () => {
                game.send({ type: "player/moved-to", place: "walking" });
                game.send({ type: "break/finished", kind: "window-loop" });
              })}
              {button("Take out your phone", () => takeOut(game, "phone"))}
              {place === "bathroom-stall" && button("Leave the stall", () => standUp(game, own))}
            </div>
            <h3>Go somewhere else</h3>
            <div className={styles.choices}>
              {place !== "desk" && button("Back to your desk", () => sitDown(game, own, "desk"))}
              {place !== "coffee-machine" && button("The coffee machine", () => goTo("coffee-machine"))}
              {place !== "window-loop" && button("The windows", () => goTo("window-loop"))}
              {place !== "bathroom-stall" && button("The restroom", () => sitDown(game, own, "bathroom-stall"))}
            </div>
            {PERSON_IDS.some((id) => people[id].place !== "gone-home") && (
              <>
                <h3>Talk to someone</h3>
                <div className={styles.choices}>
                  {PERSON_IDS.filter((id) => people[id].place !== "gone-home").map((id) => button(PEOPLE[id].name, () => approach(game, id)))}
                </div>
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}

