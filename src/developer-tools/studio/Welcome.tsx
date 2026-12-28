import styles from "./Studio.module.css";

export function Welcome() {
  return (
    <div className={styles.welcome}>
      <h2>Lanternworks Studio</h2>
      <p>Open a file from the folders on the left.</p>
      <dl>
        <div><dt>Build</dt><dd>checks that the code compiles. It runs nothing.</dd></div>
        <div><dt>Run tests</dt><dd>compiles, and then runs every test with your own copy of the database. A right click in a test, or on its result, offers to run only that one.</dd></div>
        <div><dt>Search</dt><dd>finds a word in all files. Ctrl+Shift+F goes there from anywhere in Studio.</dd></div>
        <div><dt>F12</dt><dd>goes to the place where the C# name under the cursor is defined, in whichever file that is. Ctrl and a click does the same.</dd></div>
        <div><dt>Shift+F12</dt><dd>lists every place that uses the name. Ctrl+F12 goes to the code behind an interface, and Alt+Home to the interface. A right click on a name offers all of these.</dd></div>
        <div><dt>Git</dt><dd>shows what you changed. Commit keeps it on this computer, and Push sends it to the server and to Build Mule.</dd></div>
        <div><dt>Packages</dt><dd>shows the code from other people that your project uses, and changes its version.</dd></div>
        <div><dt>Ctrl+M</dt><dd>decides whether the Tab key indents the code or leaves the editor. For days without a mouse.</dd></div>
      </dl>
      <p className={styles.tip}>Tip of the day: tips can be turned off in a later version.</p>
    </div>
  );
}
