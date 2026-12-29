import { useState } from "react";
import { type Look, skin, hair, shirts, styles } from "../../shared/desk.ts";
import { StaffPhoto } from "../../shared/StaffPhoto.tsx";
import { useGame, useGameState } from "../../shared/hooks.ts";
import css from "./BuildingPass.module.css";

export function BuildingPass({ name, draft }: { name: string; draft: Look }) {
  const game = useGame();
  const saved = useGameState((state) => state.desk.remember);
  const [remember, setRemember] = useState(saved);
  const set = (change: Partial<Look>) => game.send({ type: "desk/acted", action: { type: "pass", draft: { ...draft, ...change } } });
  const cancel = () => game.send({ type: "desk/acted", action: { type: "pass", draft: null } });
  function swatches(key: "hair" | "shirt" | "skin", label: string, colors: string[], names: string[]) {
    return (
      <div className={css.swatches} role="group" aria-label={label}>
        <span>{label}</span>
        {colors.map((color, i) => (
          <button
            type="button"
            key={color}
            aria-label={names[i]}
            title={names[i]}
            aria-pressed={draft[key] === i}
            style={{ backgroundColor: color }}
            onClick={() => set({ [key]: i })}
          >
            {draft[key] === i ? "✓" : ""}
          </button>
        ))}
      </div>
    );
  }
  return (
    <section
      className={css.pass}
      aria-label="Building pass"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          cancel();
        }
      }}
    >
      <header>
        Third Prairie Savings Bank <span>Personnel · Building pass</span>
      </header>
      <div className={css.body}>
        <div>
          <div className={css.card}>
            <b>
              Third Prairie <small>STAFF</small>
            </b>
            <div>
              <StaffPhoto look={draft} width={109} />
              <div>
                <small>TEMPORARY</small>
                <strong>{name || "New developer"}</strong>Developer
                <i />
              </div>
            </div>
          </div>
          <p>Facilities asks that you look as much like your photograph as possible.</p>
          <label>
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember my look and desk on this
            browser
          </label>
        </div>
        <div>
          <label>
            <input type="checkbox" autoFocus checked={draft.silhouette} onChange={() => set({ silhouette: !draft.silhouette })} /> Use a
            silhouette
          </label>
          <fieldset disabled={draft.silhouette}>
            <label>
              Face{" "}
              <select aria-label="Face" value={Number(draft.round)} onChange={(e) => set({ round: !!+e.target.value })}>
                <option value="1">Round</option>
                <option value="0">Angular</option>
              </select>
            </label>
            <label>
              Hair{" "}
              <select aria-label="Hair" value={draft.style} onChange={(e) => set({ style: +e.target.value })}>
                {styles.map((v, i) => (
                  <option key={v} value={i}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            {swatches("skin", "Skin", skin, ["Ivory", "Peach", "Honey", "Copper", "Umber", "Deep brown"])}
            {swatches("hair", "Hair color", hair, ["Black", "Brown", "Auburn", "Wheat", "Silver"])}
            {swatches("shirt", "Shirt", shirts, ["Pine", "Rust", "Denim", "Ochre", "Plum"])}
            <label>
              <input type="checkbox" checked={draft.glasses} onChange={() => set({ glasses: !draft.glasses })} /> Glasses
            </label>
            <label>
              <input type="checkbox" checked={draft.beard} onChange={() => set({ beard: !draft.beard })} /> Beard
            </label>
          </fieldset>
        </div>
      </div>
      <footer>
        <button type="button" onClick={() => game.send({ type: "desk/acted", action: { type: "apply", remember } })}>
          Apply to signature
        </button>
        <button type="button" onClick={cancel}>
          Cancel
        </button>
        <small>Time stands still for the photograph.</small>
      </footer>
    </section>
  );
}
