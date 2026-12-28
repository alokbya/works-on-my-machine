// The packages of the bank's code, on the left side of Studio. Another version changes the same files as pack in Rash.

import { useState } from "react";
import type { SourceFiles } from "../../shared/computer.ts";
import { useGame } from "../../shared/hooks.ts";
import { newestOf, type OfferedPackage, type UsedPackage, usedPackages, withVersion } from "../packages.ts";
import { fileName } from "../paths.ts";
import styles from "./PackagePanel.module.css";

interface Props {
  readonly files: SourceFiles;
  readonly onEdit: (path: string, text: string) => void;
  readonly onOpen: (path: string) => void;
}

function Used({ files, used: { offered, versions, projects }, onChange }: Pick<Props, "files"> & {
  readonly used: UsedPackage;
  readonly onChange: (offered: OfferedPackage, version: string) => void;
}) {
  const game = useGame();
  const newest = newestOf(offered).version;
  const [chosen, setChosen] = useState(newest);
  const visit = (address: string) => {
    game.send({ type: "browser/navigated", address });
    game.send({ type: "computer/tool-opened", tool: "browser" });
  };
  const isThere = Object.keys(withVersion(files, offered, chosen)).length === 0;
  return (
    <section aria-label={offered.id} className={styles.package}>
      <h3>{offered.id} <span>{versions.join(" and ")}</span></h3>
      <p>{offered.about}</p>
      <p className={styles.quiet}>By {offered.by}. Used by {projects.join(", ")}.</p>
      {offered.versions.length > 1
        ? (
          <div className={styles.change}>
            <select aria-label={`Version of ${offered.id}`} value={chosen} onChange={(event) => setChosen(event.target.value)}>
              {offered.versions.toReversed().map(({ version, released }) => (
                <option key={version} value={version}>{version} ({released}){version === newest ? ", newest" : ""}</option>
              ))}
            </select>
            <button type="button" disabled={isThere} onClick={() => onChange(offered, chosen)}>{isThere ? "In use" : `Change to ${chosen}`}</button>
          </div>
        )
        : <p className={styles.quiet}>There is no other version.</p>}
      {offered.page && (
        <p>
          <button type="button" className={styles.link} onClick={() => visit(offered.page!)}>Package page</button>
          {offered.releaseNotes && <button type="button" className={styles.link} onClick={() => visit(offered.releaseNotes!)}>Release notes</button>}
        </p>
      )}
    </section>
  );
}

export function PackagePanel({ files, onEdit, onOpen }: Props) {
  const [done, setDone] = useState<{ readonly text: string; readonly paths: readonly string[] } | null>(null);
  const used = usedPackages(files);
  const change = (offered: OfferedPackage, version: string) => {
    const changed = withVersion(files, offered, version);
    Object.entries(changed).forEach(([path, text]) => onEdit(path, text));
    setDone({ text: `${offered.id} is now at ${version}. These files have changed:`, paths: Object.keys(changed).sort() });
  };
  return (
    <div className={styles.panel}>
      {used.length === 0 && <p className={styles.quiet}>This solution uses no packages.</p>}
      {used.map((one) => <Used key={one.offered.id} files={files} used={one} onChange={change} />)}
      {done && (
        <div role="status" className={styles.done}>
          <p>{done.text}</p>
          {done.paths.map((path) => <button key={path} type="button" className={styles.link} title={path} onClick={() => onOpen(path)}>{fileName(path)}</button>)}
          <p>Your code is as it was. Run the tests to see what they think.</p>
        </div>
      )}
    </div>
  );
}
