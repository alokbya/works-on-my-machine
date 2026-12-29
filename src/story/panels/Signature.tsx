// The email signature (DAY-3, DAY-4): a settings window of the bank's mail program.

import { type FormEvent, useRef, useState } from "react";
import { BuildingPass } from "./BuildingPass.tsx";
import { StaffPhoto } from "../../shared/StaffPhoto.tsx";
import { useGame, useGameState, useOwnData } from "../../shared/hooks.ts";
import { type Pronouns, shortName } from "../../shared/people.ts";
import { writeAbout } from "../../shared/player-text.ts";
import { useFocus } from "../keys.ts";
import { LONGEST_NAME, LONGEST_PRONOUN, nameFrom, preferredFrom, pronounsFrom, signatureFrom } from "../signature.ts";
import type { PronounChoice, SignatureDraft, StoryState } from "../state.ts";
import styles from "./Signature.module.css";

const CHOICES: readonly { readonly id: PronounChoice; readonly label: string }[] = [
  { id: "she", label: "she/her" },
  { id: "he", label: "he/him" },
  { id: "they", label: "they/them" },
  { id: "custom", label: "Custom" },
];

const CUSTOM_FIELDS: readonly { readonly id: "subject" | "object" | "possessive"; readonly label: string; readonly example: string }[] = [
  { id: "subject", label: "… is here", example: "ze" },
  { id: "object", label: "ask …", example: "zir" },
  { id: "possessive", label: "… desk", example: "zir" },
];

export function Signature() {
  const game = useGame();
  const desk = useGameState(s => s.desk);
  const [{ signature: draft }, own] = useOwnData<StoryState>("story");
  const [error, setError] = useState<"name" | "pronouns" | null>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const firstCustomField = useRef<HTMLInputElement>(null);
  const fullName = nameFrom(draft);
  const name = preferredFrom(draft);
  const pronouns = pronounsFrom(draft);

  useFocus(nameField);

  function change(changes: Partial<SignatureDraft>): void {
    own.setState({ ...own.getState(), signature: { ...draft, ...changes } });
    setError(null);
  }
  const changeCustom = (changes: Partial<Pronouns>) => change({ custom: { ...draft.custom, ...changes } });

  if (desk.passDraft) return <div className={styles.shade}><BuildingPass name={name} draft={desk.passDraft} /></div>;

  function save(event: FormEvent): void {
    event.preventDefault();
    if (!fullName) {
      setError("name");
      nameField.current?.focus();
    } else if (!pronouns) {
      setError("pronouns");
      firstCustomField.current?.focus();
    } else {
      game.send({ type: "story/signature-created", name, fullName, pronouns });
    }
  }

  return (
    <div className={styles.shade}>
      <form className={styles.window} aria-label="Email signature" onSubmit={save} autoComplete="off" noValidate>
        <header className={styles.title}>Mail: Signature</header>
        <p className={styles.notice}>
          <strong>You have no signature yet.</strong> Bank policy: every employee needs one before sending email, including email about the signature policy.
        </p>
        <div className={styles.body}>
          <div className={styles.fields}>
            <div className={styles.names}>
              <label className={styles.name}>
                <span>Full name</span>
                <input
                  ref={nameField}
                  value={draft.name}
                  maxLength={LONGEST_NAME}
                  aria-invalid={error === "name"}
                  aria-describedby="signature-name-help"
                  spellCheck={false}
                  onChange={({ target }) => change({ name: target.value })}
                />
              </label>
              <label className={styles.name}>
                <span>Preferred name</span>
                <input
                  value={draft.preferred ?? ""}
                  placeholder={shortName(draft.name)}
                  maxLength={LONGEST_NAME}
                  aria-describedby="signature-preferred-help"
                  spellCheck={false}
                  onChange={({ target }) => change({ preferred: target.value })}
                />
              </label>
              <p id="signature-name-help" className={error === "name" ? styles.error : styles.help}>
                {error === "name" ? "Enter a name. The mail program insists." : "For your signature."}
              </p>
              <p id="signature-preferred-help" className={styles.help}>What coworkers call you.</p>
            </div>

            <fieldset className={styles.pronouns}>
              <legend>Pronouns</legend>
              {CHOICES.map(({ id, label }) => (
                <label key={id}>
                  <input type="radio" name="pronouns" checked={draft.choice === id} onChange={() => change({ choice: id })} />
                  {label}
                </label>
              ))}
              {draft.choice && <button type="button" className={styles.clear} onClick={() => change({ choice: null })}>Clear</button>}
            </fieldset>
            {draft.choice === "custom" && (
              <div className={styles.custom}>
                {CUSTOM_FIELDS.map(({ id, label, example }) => (
                  <label key={id}>
                    <span>{label}</span>
                    <input
                      ref={id === "subject" ? firstCustomField : undefined}
                      value={draft.custom[id]}
                      placeholder={example}
                      maxLength={LONGEST_PRONOUN}
                      aria-invalid={error === "pronouns" && draft.custom[id].trim() === ""}
                      autoCapitalize="none"
                      spellCheck={false}
                      onChange={({ target }) => changeCustom({ [id]: target.value })}
                    />
                  </label>
                ))}
                <label>
                  <span>Verb</span>
                  <select value={draft.custom.verbs} onChange={({ target }) => changeCustom({ verbs: target.value as Pronouns["verbs"] })}>
                    <option value="singular">{draft.custom.subject.trim() || "ze"} is</option>
                    <option value="plural">{draft.custom.subject.trim() || "ze"} are</option>
                  </select>
                </label>
              </div>
            )}
            <p className={error === "pronouns" ? styles.error : styles.help}>
              {error === "pronouns" ? "Fill in all three words, or leave all three blank." : "If you leave this blank, people will use they/them."}
            </p>
          </div>

          <section className={styles.preview} aria-label="Preview">
            <h2>Preview</h2>
            <div className={styles.email}>
              <p>Hi all,</p>
              <p>please ignore my last email.</p>
              <address>
                {signatureFrom(draft).map((line, index) => index === 0 ? <strong key={index}>{line}</strong> : <span key={index}>{line}</span>)}
                <small>This email may be confidential. If it is not for you, please unread it.</small>
              </address>
            </div>
            <p className={styles.sentence}>
              {pronouns
                ? writeAbout({ name: name || "…", pronouns }, "How it sounds: “{name} is new. {They} {is|are} at {their} desk, so go and say hi to {them}.”")
                : "How it sounds: fill in all three words first."}
            </p>
          </section>
        </div>
        <footer className={styles.buttons}>
          <button type="submit">Save signature</button>
          <button type="button" onClick={()=>game.send({type:"desk/acted",action:{type:"pass",draft:desk.look}})}>Building pass</button>
          <StaffPhoto look={desk.look} width={35}/>
          <span>Standup starts when you're done.</span>
        </footer>
      </form>
    </div>
  );
}
