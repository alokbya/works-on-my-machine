// The character's own notes from the training weeks (OFF-7). They say what each tool is for and in which order the work
// goes, but not where a button is, because the tools belong to other folders.

import type { ReactNode } from "react";
import css from "./Notebook.module.css";

export interface Note {
  /** Text on the tab at the edge of the book. Only the first page of a subject has one. */
  readonly tab?: string;
  readonly title: string;
  readonly date?: string;
  readonly body: ReactNode;
}

const Marked = ({ children }: { readonly children: ReactNode }) => <mark className={css.marker}>{children}</mark>;
const Aside = ({ children }: { readonly children: ReactNode }) => <p className={css.aside}>{children}</p>;
const Sticky = ({ children }: { readonly children: ReactNode }) => <div className={css.sticky}>{children}</div>;

const Arrow = () => (
  <svg className={css.arrow} viewBox="0 0 40 16" aria-hidden="true"><path d="M2 9c10-3 22-3 33-1M28 2l8 6-8 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
);

const Mule = () => (
  <svg className={css.doodle} viewBox="0 0 150 90" aria-hidden="true">
    <path d="M30 46c22-6 44-5 62-2 4-9 8-16 13-21l-3-14c5 2 8 7 10 12 1-6 3-10 7-13 1 6 0 11-2 16 7 3 11 9 15 15-3 5-8 6-14 4-5 0-8 6-9 13l-2 27M34 82l2-25M52 82l1-23M91 82l-2-22M30 47c-7 4-8 12-6 20M108 83l1-14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M44 44l2-19 34-1 1 19M62 25v18" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="116" cy="31" r="1.7" fill="currentColor" />
  </svg>
);

export const notes: readonly Note[] = [
  {
    tab: "Start",
    title: "Training notes",
    date: "Mon Nov 2 to Mon Nov 16",
    body: (
      <>
        <p>Two weeks of people showing me things quickly. This is what I managed to write down.</p>
        <p>I know the tools now. I know everybody's name. I know which chair not to take in the meeting room.</p>
        <p>What I have <u>not</u> done yet is write any code.</p>
        <Sticky>
          <b>Tuesday Nov 17</b><br />First real tickets!<br />Standup first. Say something normal.
        </Sticky>
        <Aside>If you found this notebook: it goes on the desk with the empty spot where a plant should be.</Aside>
      </>
    ),
  },
  {
    title: "From open to closed",
    body: (
      <>
        <p>Marcus drew this for me on a napkin. It is the <Marked>whole job</Marked>:</p>
        <ol className={css.steps}>
          <li><b>Tickets</b>: read it. Read it again.</li>
          <li><b>Test site</b>: see it go wrong with my own eyes</li>
          <li><b>Rowkeeper</b>: what is special about the data that breaks?</li>
          <li><b>Lookabout</b>: somebody had this before me</li>
          <li><b>Studio</b>: new branch, then a <u>small</u> change</li>
          <li><b>Build</b>, <b>run the tests</b>, look at it. Back to 5 until good</li>
          <li><b>Commit</b>, then <b>push</b> the branch</li>
          <li><b>Pull request</b>: opens by itself. Wait for two OKs, then <b>merge</b></li>
          <li><b>Test site</b> again: is it <u>really</u> fixed?</li>
          <li><b>Tickets</b>: closed? Breathe. Still open? Back to 2</li>
        </ol>
        <Aside>I asked what happens if you skip number 2. "Then you fix something else."</Aside>
      </>
    ),
  },
  {
    tab: "Tickets",
    title: "Tickets",
    date: "Tue Nov 3",
    body: (
      <>
        <p>A ticket is somebody's problem, in their own words. They know what they <u>see</u>. They do not know why. That part is me.</p>
        <p>Three things to look for:</p>
        <ul>
          <li>what is happening now</li>
          <li>what they want instead. <Marked>The exact words and numbers count.</Marked> If it says "Open", it means "Open"</li>
          <li>which customer or page, so I can go and look</li>
        </ul>
        <p>A ticket can only be closed when the fix is on the test site and really works. It checks. "It works on my machine" does not count, although everybody here has said it at least once.</p>
        <Aside>If the ticket has a number in it, somebody worked it out by hand. Trust the hand.</Aside>
      </>
    ),
  },
  {
    tab: "Test site",
    title: "The test site",
    date: "Wed Nov 4",
    body: (
      <>
        <p>The bank's own web app, but with pretend customers. I cannot break anything real here. (I asked twice.)</p>
        <p>It is an ordinary page in the Browser:</p>
        <p className={css.code}>test.thirdprairie.example</p>
        <ul>
          <li><span className={css.code}>/customers</span> everybody</li>
          <li><span className={css.code}>/customers/2</span> one customer</li>
          <li><span className={css.code}>/customers/2/statements/2015-10</span> a statement (this one is October)</li>
        </ul>
        <p>Change the number, get another customer. Try a few! One that breaks and one that does not.</p>
        <p>When it crashes, it shows the error. <Marked>Copy it.</Marked> It is the best clue I get for free.</p>
        <Aside>!! It shows the last version that Build Mule let through. For what I have in the editor: <span className={css.code}>localhost:5000</span>, on my own machine.</Aside>
      </>
    ),
  },
  {
    tab: "Rowkeeper",
    title: "Rowkeeper",
    date: "Thu Nov 5",
    body: (
      <>
        <p>For looking into the database. The page shows what the code <u>made</u> of the data. Rowkeeper shows what is <u>really there</u>.</p>
        <p>I can click through the tables, or ask for something in SQL.</p>
        <p>How Marcus does it:</p>
        <ol>
          <li>find a customer that breaks</li>
          <li>find one that does not</li>
          <li>put them next to each other and look for the difference</li>
        </ol>
        <p>He did this in about a minute and a half. I had not found the table yet.</p>
        <Aside>Changing the data here does not fix a ticket. It is the code that is wrong, not the customer.</Aside>
      </>
    ),
  },
  {
    title: "SQL I actually use",
    body: (
      <>
        <p className={css.code}>SELECT * FROM customers;</p>
        <p>Everything. The star is "all columns".</p>
        <p className={css.code}>SELECT * FROM customers<br />WHERE id = 2;</p>
        <p>Only some rows. Text goes in 'single quotes'.</p>
        <p className={css.code}>… WHERE town IS NULL;</p>
        <p>An empty cell is called <Marked>NULL</Marked>. It means nobody filled it in. Not zero! And <s>= NULL</s> never finds anything. It took me an hour to believe this.</p>
        <p className={css.code}>… ORDER BY name;</p>
        <p>Sorted. Good for finding the first and the last of something.</p>
        <Aside>Plain SQL (it is on Lookabout) has all of this on two pages.</Aside>
      </>
    ),
  },
  {
    tab: "Lookabout",
    title: "Lookabout",
    date: "Fri Nov 6",
    body: (
      <>
        <p>I thought that looking things up was cheating. Marcus has it open <u>all day</u>.</p>
        <p>What to type:</p>
        <ul>
          <li>the <Marked>whole error message</Marked>, pasted</li>
          <li>only the code, like CS0103</li>
          <li>what I want, in simple words: "c# add one day to a date"</li>
        </ul>
        <p>Nothing found? Take out the names from <u>our</u> code. Nobody else has them.</p>
        <p>Good places:</p>
        <ul>
          <li>the C# Handbook. Dull. Always right</li>
          <li>Heap Underflow. Never dull</li>
        </ul>
        <Aside>I do not know C# by heart. Neither does anybody else here, they just look it up faster.</Aside>
      </>
    ),
  },
  {
    title: "Who to believe",
    body: (
      <>
        <ul>
          <li>Votes = how many people were happy <u>that day</u>. Not the same as right!</li>
          <li>Look at the date. 2007 is a long time ago</li>
          <li><Marked>Read the comments.</Marked> The truth is often down there in small letters</li>
          <li>Read the second answer too</li>
          <li>Rude people can be right. Annoying</li>
        </ul>
        <p>Pasting is allowed. Pasting and <u>leaving</u> is not. Code from a stranger has:</p>
        <ul>
          <li>their names (ours are different)</li>
          <li>their words on the screen</li>
          <li>their idea of what should happen</li>
        </ul>
        <p>So: paste, change, build, test, <u>look</u>.</p>
        <Aside>Gwen: "It does exactly what the answer said. That is the bug."</Aside>
      </>
    ),
  },
  {
    tab: "Studio",
    title: "Lanternworks Studio",
    date: "Mon Nov 9",
    body: (
      <>
        <p>Where the code lives. It is a lot of folders. In <span className={css.code}>src/CustomerLookup.</span> there is</p>
        <ul>
          <li><span className={css.code}>Server</span> starts in <span className={css.code}>Program.cs</span>, says what goes on the page</li>
          <li><span className={css.code}>Data</span> asks the database</li>
          <li><span className={css.code}>Core</span> does the thinking</li>
          <li><span className={css.code}>Pages</span> React (<span className={css.code}>.tsx</span>): draws the page</li>
        </ul>
        <p>and <span className={css.code}>tests/</span> checks all of it. <Marked>I do not read it from top to bottom. Nobody does.</Marked> I <b>search</b> for a word that I saw on the page. <b>F12</b> on a name goes to where it comes from, <b>Shift+F12</b> shows who uses it.</p>
        <p>Red line under a word = the compiler does not understand it. Read the message. It is usually right, and it knows the line.</p>
        <p>C#: every line ends in <b>;</b> &nbsp;<s>total</s> is not Total. "Double quotes" for text. A <b>?</b> after a type = may be empty.</p>
        <Aside>An error message is an address with a complaint. Go to the address.</Aside>
      </>
    ),
  },
  {
    tab: "Tests",
    title: "Building and testing",
    date: "Tue Nov 10",
    body: (
      <>
        <p>Two different questions!!</p>
        <p><b>Build</b>: is this even C#?<br /><b>Run the tests</b>: does it do what it should?</p>
        <p>Zero errors only answers the first one.</p>
        <p>When a test fails it says:</p>
        <p className={css.code}>Expected: "blue"&nbsp; But was: "red"</p>
        <p>Expected = what the test wants.<br />But was = what my code did.</p>
        <p>Usually my code is wrong. But a test is also only code, and somebody wrote it on some Tuesday. <Marked>If the ticket and a test disagree, the ticket wins.</Marked> Then I change the test, and say so in the commit.</p>
        <Aside>If my code runs in circles forever, it gets stopped after a few seconds. I have tried it. By accident.</Aside>
      </>
    ),
  },
  {
    tab: "Git",
    title: "Git",
    date: "Wed Nov 11",
    body: (
      <>
        <p>Remembers every version of everything. It is in Studio.</p>
        <p className={css.flow}>my files <Arrow /> <b>commit</b> <Arrow /> <b>push</b> <Arrow /> the server</p>
        <ul>
          <li><b>Commit</b> = write down what I changed. Only on <u>my</u> computer!</li>
          <li><b>Push</b> = send it to the server. This is what wakes up Build Mule</li>
          <li><b>Pull</b> = get what the others did</li>
        </ul>
        <p>Look at the list of changes before a commit. I once committed a shopping list.</p>
        <p>The message says <u>why</u>:</p>
        <ul>
          <li><s>fix</s></li>
          <li><s>fix 2</s></li>
          <li>Show the phone number of new customers</li>
        </ul>
        <Aside><Marked>Committed is not pushed.</Marked> Committed is not pushed. Committed is not pushed.</Aside>
      </>
    ),
  },
  {
    title: "When Git says no",
    body: (
      <>
        <p><b>Push refused</b> = I was on master. Make a branch, push the branch. My commits come along.</p>
        <p><b>Conflicts with master</b> = somebody was faster than me. (Usually Sam.) Nothing is broken. <b>Update my branch from master.</b></p>
        <p>If we both changed the same lines, Git puts both versions in the file:</p>
        <p className={css.code}>&lt;&lt;&lt;&lt;&lt;&lt;&lt;<br />&nbsp;&nbsp;mine<br />=======<br />&nbsp;&nbsp;theirs<br />&gt;&gt;&gt;&gt;&gt;&gt;&gt;</p>
        <ol>
          <li>decide: mine, theirs, or <u>both</u>. Nearly always both!</li>
          <li>take out the three lines with the marks</li>
          <li>look for more of them further down</li>
          <li>build, test, commit, push</li>
        </ol>
        <Aside>Sam says a conflict just means that two people had a good idea on the same day.</Aside>
      </>
    ),
  },
  {
    tab: "Branches",
    title: "Branches",
    date: "Mon Nov 16, late",
    body: (
      <>
        <p><b>master</b> is what goes to the test site. Since tonight, <Marked>nobody pushes to it</Marked>. Not even Marcus. I asked.</p>
        <p className={css.flow}>master <Arrow /> <b>my branch</b> <Arrow /> <b>pull request</b> <Arrow /> master</p>
        <ul>
          <li>one branch for every ticket, with the number of the ticket as its name</li>
          <li>commits go to the branch that I am <u>on</u>. Studio shows it at the bottom. Look there first!</li>
          <li>somebody else was faster? Update from master, and I have their work too</li>
        </ul>
        <p>The same in Rash:</p>
        <p className={css.code}>git checkout -b TP-1234<br />git push -u origin TP-1234<br />git pull origin master</p>
        <p>Next ticket, and the old one is still in review? Start from master again:</p>
        <p className={css.code}>git checkout master && git pull</p>
        <Aside>Committed on master by accident? Make the branch now. The commits come along, and nobody ever knows.</Aside>
      </>
    ),
  },
  {
    title: "Pull requests",
    body: (
      <>
        <p>A page that says: please take this. <Marked>It opens by itself</Marked> when I push a branch:</p>
        <p className={css.code}>git.thirdprairie.example</p>
        <p>It wants three things before I can merge:</p>
        <ol>
          <li><b>Build Mule</b> has tested the branch</li>
          <li><b>one other developer</b> has approved it. That is Marcus, until 5. If he wants a change first: push one, or say why not</li>
          <li>no conflicts with master</li>
        </ol>
        <p>Then <u>I</u> press <b>Merge</b>. The ticket closes when the test site is right. Not right? It stays open.</p>
        <p>Something to change? Push to the same branch.</p>
        <p>I <u>can</u> review the others', too. Nobody waits for me.</p>
        <p>In Rash: <b>hitch help</b> knows all of it.</p>
        <Aside>Still open when I go home? Marcus reads it at seven and merges it. Red ones and conflicts stay mine.</Aside>
      </>
    ),
  },
  {
    tab: "Build Mule",
    title: "Build Mule",
    date: "Thu Nov 12",
    body: (
      <>
        <Mule />
        <p>Takes over after every push:</p>
        <p className={css.flow}>compiles <Arrow /> <b>all</b> the tests <Arrow /> test site</p>
        <p>A branch only gets the first two. Green on a branch: I can merge. Green on master: my fix is on the test site. Go and look at it.</p>
        <p>Red: it stopped, and <Marked>the test site still has the old version.</Marked> It does not mean that I broke the bank.</p>
        <p>Red again? Read the log. It says which step, which file or which test. First error first, the others are often only its echo.</p>
        <p>It runs every test, also the ones that I forgot to run. That is the point of it.</p>
        <Aside>Nobody knows who named it. It never complains and it never hurries.</Aside>
      </>
    ),
  },
  {
    tab: "Deskside",
    title: "Deskside",
    date: "Fri Nov 13",
    body: (
      <>
        <p>The chat. Everybody is on it, also the people who sit right behind me.</p>
        <p><b>Diane</b>, manager. Likes a quick update. An answer takes ten seconds. <Marked>No answer = she walks over</Marked>, and that takes a lot longer. She is nice about it. That makes it worse.</p>
        <p><b>Marcus</b>, senior developer. If I am stuck, I should <u>say</u> that I am stuck. He would rather hear it now than at 5.</p>
        <p><b>Gwen</b>, tester. Talks a lot. Listen anyway! About every fifth sentence is gold.</p>
        <p><b>Sam</b>, developer. Works in the same files as me. They say hi with a pull request.</p>
        <Aside>Some messages are only noise. The trouble is that you have to read them to know.</Aside>
      </>
    ),
  },
  {
    tab: "Lists",
    title: "Before I say \"done\"",
    date: "Mon Nov 16",
    body: (
      <>
        <ul className={css.boxes}>
          <li>read the ticket one more time</li>
          <li>the exact words? the exact number?</li>
          <li>what if there is <u>nothing</u> in it?</li>
          <li>ran the tests. All of them</li>
          <li>committed</li>
          <li>PUSHED</li>
          <li>pull request MERGED</li>
          <li>Build Mule is green</li>
          <li>looked at the page on the test site</li>
          <li>looked at another customer too</li>
          <li>the ticket is closed</li>
        </ul>
        <p>Then, and only then, tell Diane.</p>
        <Aside>Marcus on being stuck: "Get up. The answer is never on the screen, or you would have seen it." He means coffee, a walk past the windows, or the bathroom. I thought it was an excuse. It works. So does telling the duck. I don't know what to do with that information.</Aside>
      </>
    ),
  },
  {
    title: "Other useful things",
    body: (
      <>
        <ul>
          <li>Coffee machine: the left button makes coffee. The right button makes a noise</li>
          <li>As long as the coffee steams, the clock seems to go slower. The second cup does half of that. The third one is a walk to the bathroom</li>
          <li>My headphones work with the computer</li>
          <li>Dale's across the street. Go before 12</li>
          <li>The second stall has the good lock</li>
          <li>Around 4:40 the sun goes down behind the grain elevator. Best seen from the far windows</li>
          <li>Do not feed the goose on the way in</li>
          <li>Stock prices are blocked on our network. We are a bank</li>
        </ul>
        <p>Questions I still have:</p>
        <ul>
          <li>Why is the bank closed on the day after a holiday?</li>
          <li>Who waters the plant by the printer? <s>Nobody</s> <u>Everybody.</u> That is the problem</li>
          <li>When will I feel like I know what I am doing?</li>
        </ul>
        <p>Asked Marcus the last one. He looked at the ceiling for a while and said that he would let me know.</p>
      </>
    ),
  },
];
