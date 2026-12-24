import styles from "./Studio.module.css";

export function Welcome() {
  return (
    <div className={styles.welcome}>
      <h2>Lanternworks Studio</h2>
      <p>Open a file from the list on the left.</p>
      <dl>
        <div><dt>Build</dt><dd>checks that the code compiles. It runs nothing.</dd></div>
        <div><dt>Run tests</dt><dd>compiles, and then runs every test with your own copy of the database.</dd></div>
        <div><dt>Git</dt><dd>shows what you changed. Commit keeps it on this computer, and Push sends it to the server and to Build Mule.</dd></div>
        <div><dt>Ctrl+M</dt><dd>decides whether the Tab key indents the code or leaves the editor. For days without a mouse.</dd></div>
      </dl>
      <p className={styles.tip}>Tip of the day: tips can be turned off in a later version.</p>
    </div>
  );
}
