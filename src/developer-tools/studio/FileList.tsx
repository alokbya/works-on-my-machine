import type { Diagnostic, SourceFiles } from "../../shared/computer.ts";
import { TESTS_FOLDER } from "../../shared/formats/mission.ts";
import type { changedFiles } from "../state.ts";
import styles from "./Studio.module.css";

const GROUPS: readonly { readonly name: string; has(path: string): boolean }[] = [
  { name: "Server (C#)", has: (path) => path.endsWith(".cs") && !path.startsWith(TESTS_FOLDER) },
  { name: "Pages (React)", has: (path) => /\.tsx?$/.test(path) },
  { name: "Tests", has: (path) => path.startsWith(TESTS_FOLDER) },
  { name: "Database", has: (path) => path.endsWith(".sql") },
];

export function FileList({ files, active, changes, problems, onOpen }: {
  readonly files: SourceFiles;
  readonly active: string | null;
  readonly changes: ReturnType<typeof changedFiles>;
  readonly problems: readonly Diagnostic[];
  readonly onOpen: (path: string) => void;
}) {
  const paths = Object.keys(files).sort((a, b) => a.localeCompare(b));
  return (
    <nav className={styles.files} aria-label="Files">
      {GROUPS.map(({ name, has }) => (
        <section key={name}>
          <h3>{name}</h3>
          {paths.filter(has).map((path) => {
            const broken = problems.some(({ file, severity }) => file === path && severity === "error");
            const changed = changes.some((change) => change.path === path);
            return (
              <button key={path} type="button" aria-current={path === active} onClick={() => onOpen(path)}>
                <span className={broken ? styles.brokenFile : ""}>{path.replace(TESTS_FOLDER, "")}</span>
                {broken && <span className={styles.mark} title="Has errors">!</span>}
                {changed && <span className={styles.changedMark} title="Changed since the last commit">•</span>}
              </button>
            );
          })}
        </section>
      ))}
    </nav>
  );
}
