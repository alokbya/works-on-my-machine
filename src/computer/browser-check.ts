// Plays mission 1 from the open ticket to the closed one, with the same clicks and keys as a person.
//   npm run check -- folders computer

import assert from "node:assert/strict";
import type { RunFolderCheck } from "../../checks/folder-browser.ts";
import { BANK } from "../../checks/bank-files.ts";
import { BUILD_MS, DOCUMENT_START, DOCUMENT_END, clickIntoCode, commitAndPush, openFile, openRequest, openTool, replaceFile, ticketCloses } from "../../checks/play.ts";
import { holdClock, send, startWork, state, waitForCrash, waitForGame, waitForStart } from "../../checks/window-game.ts";
import { LOCAL_SITE, TEST_SITE } from "../shared/state.ts";
import { checkMenus } from "./fenestra/browser-check.ts";

const CRASH = "InvalidOperationException: Nullable object must have a value.";

const run: RunFolderCheck = async (first) => {
  await Promise.all([wholeMission(first), checkMenus(first)]);
};

const wholeMission: RunFolderCheck = async ({ page, check, site }) => {
  const reload = async () => {
    await page.reload();
    await waitForGame(page);
  };
  const bankPage = page.getByRole("region", { name: "Browser" }).frameLocator("iframe");
  const goTo = async (address: string) => {
    const browser = await openTool(page, "Browser");
    await browser.getByLabel("Address").fill(address);
    await browser.getByLabel("Address").press("Enter");
    return browser;
  };

  await check("The desktop opens Mail, and a message counts as read", async () => {
    await page.getByRole("button", { name: "Open Mail" }).click(); // The icon on the desktop.
    const mail = page.getByRole("region", { name: "Mail", exact: true });
    const unread = page.getByRole("navigation", { name: "Task bar" }).getByRole("button", { name: /Mail, \d+ unread/ });
    const before = await unread.getAttribute("aria-label");
    await mail.getByRole("button", { name: /Your first day with real tickets/ }).click();
    await mail.getByText("so today you write code").waitFor();
    await page.waitForFunction((old) => !document.querySelector(`[aria-label="${old}"]`), before);
  });
  await check("Mail shows the player's signature", async () => {
    const mail = page.getByRole("region", { name: "Mail", exact: true });
    await mail.getByRole("button", { name: "Sent" }).click();
    await mail.getByRole("button", { name: /Signature test/ }).click();
    assert.match(await mail.getByRole("article").innerText(), /Alex \(they\/them\)\s+Junior Developer/);
  });
  await check("In Mail the player can still choose a full name for the signature, and another one for coworkers", async () => {
    const mail = page.getByRole("region", { name: "Mail", exact: true });
    await mail.getByRole("button", { name: "Signature", exact: true }).click();
    await mail.getByRole("button", { name: "Change names" }).click();
    await mail.getByLabel("Full name").fill("Alexandra Rivera");
    await mail.getByLabel("Preferred name").fill("");
    await mail.getByLabel("Preferred name").press("Enter"); // Blank: the first name.
    await mail.getByText("Coworkers call you Alexandra.").waitFor();
    await mail.getByRole("button", { name: "Change names" }).click();
    await mail.getByLabel("Preferred name").fill("Alex");
    await mail.getByRole("button", { name: "Save" }).click();
    await mail.getByText("Coworkers call you Alex.").waitFor();
    assert.match(await mail.getByRole("article").innerText(), /Alexandra Rivera \(they\/them\)\s+Junior Developer/);
    const { name, fullName } = (await state(page)).player;
    assert.deepEqual([name, fullName], ["Alex", "Alexandra Rivera"]);
  });

  await check("The ticket cannot be closed yet, and says why", async () => {
    const tickets = await openTool(page, "Tickets");
    await tickets.getByRole("heading", { name: "Customer page crashes for some customers" }).waitFor();
    await tickets.getByRole("button", { name: "Close ticket", exact: true }).click();
    await tickets.getByText("the problem is still there").waitFor();
    assert.equal((await state(page)).missions["mission-1"].status, "open");
  });
  await check("A link in the ticket opens the customer page, and the page crashes", async () => {
    await page.getByRole("region", { name: "Tickets" }).getByRole("link", { name: "Walter Lindqvist" }).click();
    const browser = page.getByRole("region", { name: "Browser" });
    // The compiler may still be starting. Every other error on the test site has a heading of this level too.
    const error = browser.getByRole("alert").getByRole("heading", { level: 2 });
    const asked = Date.now();
    await error.waitFor({ timeout: 60_000 });
    console.log(`      first page of the test site: ${Date.now() - asked} ms`);
    assert.equal(await error.textContent(), CRASH);
    await browser.getByText("AccountRow.cs:line 23").first().waitFor();
    assert.equal(await browser.getByLabel("Address").inputValue(), `${TEST_SITE}/customers/2`);
  });
  await check("Another customer's page works, and Back returns to the crash", async () => {
    const browser = await goTo(`http://${TEST_SITE}/customers/1/`);
    await bankPage.getByRole("heading", { name: "Ruth Adeyemi" }).waitFor();
    await browser.getByRole("button", { name: "Back" }).click();
    await browser.getByRole("heading", { name: CRASH }).waitFor();
    await goTo(`${TEST_SITE}/nothing-here`);
    await browser.getByRole("heading", { name: "404: there is no page here" }).waitFor();
  });

  await check("Links between the bank's pages work, and use the address bar and the Back button", async () => {
    const browser = page.getByRole("region", { name: "Browser" });
    await browser.getByRole("button", { name: "Go to all customers" }).click();
    await bankPage.getByRole("link", { name: "Harold Nyberg" }).click();
    await bankPage.getByRole("heading", { name: "Harold Nyberg" }).waitFor();
    assert.equal(await browser.getByLabel("Address").inputValue(), `${TEST_SITE}/customers/4`);
    await bankPage.getByRole("main").getByRole("link", { name: "October 2015" }).click();
    await bankPage.getByRole("heading", { name: "Statement for October 2015" }).waitFor();
    await browser.getByRole("button", { name: "Back" }).click();
    await bankPage.getByRole("heading", { name: "Harold Nyberg" }).waitFor();
  });

  await check("Rowkeeper shows accounts without a closing date", async () => {
    const rowkeeper = await openTool(page, "Rowkeeper");
    await rowkeeper.getByRole("button", { name: "Table accounts" }).click();
    await rowkeeper.getByRole("cell", { name: "NULL" }).first().waitFor();
    await rowkeeper.getByLabel("SQL").fill("SELECT count(*) AS still_open FROM accounts WHERE closed_on IS NULL AND customer_id = 2");
    await rowkeeper.getByRole("button", { name: "Run query" }).click();
    await rowkeeper.getByRole("columnheader", { name: "still_open" }).waitFor();
  });
  await check("Rowkeeper changes data, and shows SQLite's own message for a mistake", async () => {
    const rowkeeper = page.getByRole("region", { name: "Rowkeeper" });
    await rowkeeper.getByLabel("SQL").fill("UPDATE customers SET city = 'Testville' WHERE id = 1");
    await rowkeeper.getByLabel("SQL").press("Control+Enter");
    await rowkeeper.getByText("Done. 1 row changed").waitFor();
    await rowkeeper.getByLabel("SQL").fill("SELECT closing_date FROM accounts");
    await rowkeeper.getByRole("button", { name: "Run query" }).click();
    await rowkeeper.getByText("no such column: closing_date").waitFor();
  });

  const studio = await openTool(page, "Lanternworks Studio");
  await check("Run tests shows the failing test, and its stack trace leads to the line", async () => {
    await studio.getByRole("button", { name: "Run tests" }).click();
    await studio.getByRole("status").getByText("Tests failed").waitFor({ timeout: 20_000 });
    await studio.getByRole("button", { name: "AccountRow.cs:line 23" }).first().click();
    await studio.getByText("Line 23, column 1").waitFor();
  });
  await check("A mistake in the code is reported while the player types", async () => {
    await page.keyboard.press("End");
    await page.keyboard.press("Shift+Home");
    await page.keyboard.type("return account.ClosedOn?.ToString(\"MMM d, yyyy\") ?? Open;");
    await studio.getByText("1 error in the code").waitFor();
    await studio.getByRole("tab", { name: /^Problems/ }).click();
    await studio.getByText("The name 'Open' does not exist in the current context").waitFor();
    await studio.getByRole("button", { name: "Build", exact: true }).click();
    await studio.getByRole("status").getByText("Build failed").waitFor();
  });
  await check("After the fix, the build and the tests pass", async () => {
    await studio.locator(".monaco-editor .view-line").filter({ hasText: "?? Open" }).click();
    await page.keyboard.press("End");
    await page.keyboard.press("Shift+Home");
    await page.keyboard.type("return account.ClosedOn?.ToString(\"MMM d, yyyy\") ?? \"Open\";");
    await studio.getByText("No errors in the code").waitFor();
    await studio.getByRole("button", { name: "Build", exact: true }).click();
    await studio.getByRole("status").getByText("Build passed").waitFor();
    await studio.getByRole("button", { name: "Run tests" }).click();
    await studio.getByRole("status").getByText("All tests passed").waitFor();
  });
  await check("A reload keeps the edited code, the open windows and the last test results", async () => {
    await reload();
    await studio.getByRole("status").getByText("All tests passed").waitFor();
    await clickIntoCode(studio);
    await page.keyboard.press(DOCUMENT_END);
    await studio.locator(".monaco-editor .view-line").filter({ hasText: "?? \"Open\"" }).waitFor();
    assert.equal((await state(page)).computer.openTool, "studio");
  });
  await check("Git shows the changed lines", async () => {
    await studio.getByRole("tab", { name: "Git" }).click();
    await studio.getByRole("button", { name: `Show the changes in ${BANK.accountRow}` }).click();
    await studio.locator(".monaco-diff-editor .modified .view-line").filter({ hasText: "?? \"Open\"" }).waitFor();
    await studio.locator(".monaco-diff-editor .original .view-line").filter({ hasText: "ClosedOn.Value" }).waitFor();
  });
  await check("The player's own machine runs the code in the editor, before anybody else has it", async () => {
    const browser = await goTo(`${LOCAL_SITE}/customers/2`);
    await bankPage.getByRole("cell", { name: "Open", exact: true }).waitFor();
    await goTo(`${TEST_SITE}/customers/2`);
    await browser.getByRole("heading", { name: CRASH }).waitFor();

    const files = await page.evaluate(() => window.game!.services.repository.workingFiles());
    const list = files[BANK.customerList]!;
    assert.ok(list.includes('title="Customers"'));
    await replaceFile(page, BANK.customerList, list.replace('title="Customers"', 'title="Everybody"'));
    await openTool(page, "Browser");
    await browser.getByRole("button", { name: "Customer lookup (your machine)" }).click();
    await bankPage.getByRole("heading", { name: "Everybody" }).waitFor();
    await bankPage.getByRole("link", { name: "Harold Nyberg" }).click();
    await bankPage.getByRole("heading", { name: "Harold Nyberg" }).waitFor();
    assert.equal(await browser.getByLabel("Address").inputValue(), `${LOCAL_SITE}/customers/4`);

    // The program that made the page says so in its own window.
    await browser.getByText("CustomerLookup.Server.exe").click();
    assert.equal(await browser.getByLabel("What the server printed").innerText(), "Customer lookup is listening on http://localhost:5000/\nGET /customers/4 200");
    await goTo(`${TEST_SITE}/customers`);
    await bankPage.getByRole("heading", { name: "Customers" }).waitFor();
    assert.equal(await browser.getByText("CustomerLookup.Server.exe").count(), 0);
    await browser.getByRole("button", { name: "Customer lookup (your machine)" }).click();
    await bankPage.getByRole("heading", { name: "Everybody" }).waitFor();

    await replaceFile(page, BANK.customerList, list.replace('title="Customers"', "title={nobody}"));
    await openTool(page, "Browser");
    await browser.getByRole("button", { name: "Reload" }).click();
    await browser.getByRole("heading", { name: "The code does not compile" }).waitFor();
    await browser.getByText("Cannot find name 'nobody'.").waitFor();
    await replaceFile(page, BANK.customerList, list);
  });
  await check("Commit and push start a build in Build Mule", async () => {
    assert.match(await commitAndPush(page, "TP-1042: Show \"Open\" for accounts without a closing date"), /^Pushed 1 commit/);
    const mule = await openTool(page, "Build Mule");
    await mule.getByRole("heading", { name: "Build #1188 of TP-1042 Building" }).waitFor();
  });
  await check("A reload during the build does not lose the build, and a branch does not go to the test site", async () => {
    await reload();
    const mule = page.getByRole("region", { name: "Build Mule" });
    await mule.getByRole("heading", { name: "Build #1188 of TP-1042 Passed" }).waitFor({ timeout: BUILD_MS });
    await mule.getByText("PASS  CustomerPageTests.OpenAccountShowsOpen").waitFor();
    await mule.getByText("On the test site: build #1186").waitFor();
  });
  await check("After the merge of the pull request, Build Mule puts master on the test site, also after a reload", async () => {
    const browser = await openRequest(page);
    await browser.getByRole("button", { name: "Merge into master" }).click({ timeout: BUILD_MS });
    await browser.getByRole("region", { name: "After the merge" }).waitFor();
    await reload();
    const mule = await openTool(page, "Build Mule");
    await mule.getByText("On the test site: build #1189").waitFor({ timeout: BUILD_MS });
  });
  await check("The customer page on the test site is fixed", async () => {
    await goTo(`${TEST_SITE}/customers/2`);
    await bankPage.getByRole("heading", { name: "Walter Lindqvist" }).waitFor();
    await bankPage.getByRole("cell", { name: "Open", exact: true }).waitFor();
  });
  await check("Now the ticket is closed, without a click, and everything is still there after a reload", async () => {
    const tickets = await openTool(page, "Tickets");
    // The next ticket arrives at once and takes the closed one's place on the screen.
    const seeClosedTicket = async () => {
      await tickets.getByRole("button", { name: "TP-1042" }).click();
      await tickets.getByText(/^Closed at \d+:\d\d/).waitFor();
    };
    await ticketCloses(page, "mission-1");
    await seeClosedTicket();
    const before = await state(page);
    assert.equal(before.missions["mission-1"].status, "closed");
    await reload();
    await seeClosedTicket();
    assert.deepEqual((await state(page)).computer, before.computer);
    const rowkeeper = await openTool(page, "Rowkeeper");
    await rowkeeper.getByLabel("SQL").fill("SELECT city FROM customers WHERE id = 1");
    await rowkeeper.getByRole("button", { name: "Run query" }).click();
    await rowkeeper.getByRole("cell", { name: "Testville" }).waitFor();
  });

  await check("Windows move, come to the front with a click, and close", async () => {
    const mail = await openTool(page, "Mail");
    const before = (await mail.boundingBox())!;
    await page.mouse.move(before.x + 200, before.y + 12);
    await page.mouse.down();
    await page.mouse.move(before.x + 260, before.y + 52, { steps: 4 });
    await page.mouse.up();
    const after = (await mail.boundingBox())!;
    assert.ok(Math.abs(after.x - before.x - 60) < 3 && Math.abs(after.y - before.y - 40) < 3, JSON.stringify({ before, after }));
    await mail.getByRole("button", { name: "Close Mail" }).click();
    await mail.waitFor({ state: "detached" });
    assert.equal((await state(page)).computer.openTool, "rowkeeper");
  });
  const bar = page.getByRole("navigation", { name: "Task bar" });
  const inBar = page.getByRole("list", { name: "Open windows" }).getByRole("button");
  await check("A minimized window waits in the task bar with everything in it, also after a reload (PC-7)", async () => {
    const rowkeeper = await openTool(page, "Rowkeeper");
    await rowkeeper.getByLabel("SQL").fill("SELECT 'half a thought'");
    const names = await inBar.allTextContents();
    await rowkeeper.getByRole("button", { name: "Minimize Rowkeeper" }).click();
    await rowkeeper.waitFor({ state: "hidden" });
    assert.notEqual((await state(page)).computer.openTool, "rowkeeper");
    assert.deepEqual(await inBar.allTextContents(), names);
    await reload();
    assert.deepEqual(await inBar.allTextContents(), names);
    assert.equal(await rowkeeper.isVisible(), false);
    const button = inBar.filter({ hasText: "Rowkeeper" });
    await button.click();
    await rowkeeper.waitFor();
    assert.equal(await rowkeeper.getByLabel("SQL").inputValue(), "SELECT 'half a thought'");
    await button.click(); // The window is in front now, so this click puts it away again.
    await rowkeeper.waitFor({ state: "hidden" });
    await button.click();
    await rowkeeper.getByRole("button", { name: "Close Rowkeeper" }).click();
    await rowkeeper.waitFor({ state: "detached" });
    assert.deepEqual(await inBar.allTextContents(), names.filter((name) => name !== "Rowkeeper"));
  });
  const menu = page.getByRole("dialog", { name: "Fenestra" });
  await check("The start menu has the applications from A to Z and the date, and closes with Escape or a click outside (PC-7)", async () => {
    const start = bar.getByRole("button", { name: "Fenestra" });
    await start.click();
    const names = await menu.getByRole("navigation", { name: "Applications" }).getByRole("button").allTextContents();
    assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)));
    for (const name of ["Blotter", "Browser", "Build Mule", "Deskside", "Files", "Lanternworks Studio", "Mail", "Rash", "Rowkeeper", "Tickets"]) {
      assert.ok(names.includes(name), `${name} is not in the start menu.`);
    }
    await menu.getByRole("heading", { name: "Tuesday" }).waitFor();
    await menu.getByText(/^November 17, 2015 \d+:\d\d am$/).waitFor();
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "detached" });
    await start.click();
    await page.getByTestId("monitor").click({ position: { x: 700, y: 60 } });
    await menu.waitFor({ state: "detached" });
    await start.click();
    await start.click();
    await menu.waitFor({ state: "detached" });
  });
  await check("The news, the horoscope and the stocks are blocked on the work network (PC-7)", async () => {
    for (const [link, category] of [[/water tower/, "News and current events"], [/Scorpio/, "Fortune telling"], [/LANTRN/, "Money and finance"]] as const) {
      await bar.getByRole("button", { name: "Fenestra" }).click();
      await menu.getByRole("button", { name: link }).click();
      const browser = page.getByRole("region", { name: "Browser", exact: true });
      await browser.getByRole("heading", { name: "This website is not available on the work network" }).waitFor();
      await browser.getByText(category, { exact: true }).waitFor();
      await menu.waitFor({ state: "detached" });
    }
  });
  await check("A chat message shows a notice while another window is open, and the notice opens Deskside", async () => {
    await send(page, { type: "chat/message-received", id: "check-1", from: "gwen", text: "Did you read the ticket?" });
    await bar.getByRole("button", { name: /^Deskside, \d+ unread$/ }).waitFor();
    await page.getByRole("button", { name: /Gwen Larkin.*Did you read the ticket/ }).click();
    await bar.getByRole("button", { name: "Deskside, nothing unread" }).waitFor();
    assert.equal((await state(page)).computer.openTool, "chat");
  });

  await check("Text goes from the chat into Blotter, and Tab and Ctrl+Z work there", async () => {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    const deskside = page.getByRole("region", { name: "Deskside", exact: true });
    await deskside.getByRole("navigation").getByRole("button", { name: /Gwen/ }).click();
    await deskside.getByRole("log").getByText("Did you read the ticket?").click({ clickCount: 3 });
    await page.keyboard.press("ControlOrMeta+c");
    const blotter = await openTool(page, "Blotter");
    const paper = blotter.getByLabel("Notes");
    await page.keyboard.press("ControlOrMeta+v"); // The paper is ready without a click.
    assert.equal((await paper.inputValue()).trim(), "Did you read the ticket?");
    await page.keyboard.press(DOCUMENT_START);
    await page.keyboard.press("Tab");
    assert.match(await paper.inputValue(), /^ {4}Did you/);
    await page.keyboard.press("ControlOrMeta+z");
    assert.match(await paper.inputValue(), /^Did you/);
    await blotter.getByRole("button", { name: "Did you read the ticket?", exact: true }).waitFor();
    await page.keyboard.press("Shift+Tab");
    assert.equal(await paper.evaluate((field) => field === document.activeElement), false);
  });
  await check("A query is put together in Blotter, and runs in Rowkeeper", async () => {
    const blotter = await openTool(page, "Blotter");
    await blotter.getByRole("button", { name: "New sheet" }).click();
    await page.keyboard.type("SELECT city\nFROM customers\nWHERE id = 2");
    await blotter.getByText("Line 3, column 13").waitFor();
    await page.keyboard.press("Backspace");
    await page.keyboard.type("1");
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("ControlOrMeta+c");
    const rowkeeper = await openTool(page, "Rowkeeper");
    await rowkeeper.getByLabel("SQL").click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("ControlOrMeta+v");
    assert.equal(await rowkeeper.getByLabel("SQL").inputValue(), "SELECT city\nFROM customers\nWHERE id = 1");
    await rowkeeper.getByRole("button", { name: "Run query" }).click();
    await rowkeeper.getByRole("cell", { name: "Testville" }).waitFor();
  });
  await check("The sheets stay after a reload, and one with text is only thrown away after a question", async () => {
    const blotter = await openTool(page, "Blotter");
    await blotter.getByRole("button", { name: "Close Blotter" }).click();
    await reload();
    await openTool(page, "Blotter");
    const paper = blotter.getByLabel("Notes");
    assert.match(await paper.inputValue(), /^SELECT city\n/);
    await blotter.getByRole("button", { name: "Throw away SELECT city" }).click();
    await blotter.getByRole("button", { name: "Keep" }).click();
    assert.match(await paper.inputValue(), /^SELECT city\n/);
    await blotter.getByRole("button", { name: "Throw away SELECT city" }).click();
    await blotter.getByRole("alert").getByRole("button", { name: "Throw away" }).click();
    assert.match(await paper.inputValue(), /^Did you/);
    await blotter.getByRole("button", { name: "New sheet" }).click();
    await blotter.getByRole("button", { name: "Throw away Empty sheet" }).click();
    assert.match(await paper.inputValue(), /^Did you/);
  });

  await check("A note from Blotter is in Files, on the desktop and in Rash, and each of them can change it (PC-8)", async () => {
    const blotter = await openTool(page, "Blotter");
    const paper = blotter.getByLabel("Notes");
    const picker = blotter.getByRole("dialog", { name: "Save as" });
    await blotter.getByRole("button", { name: "New sheet" }).click();
    await page.keyboard.type("Ask Gwen: which date?");
    await page.keyboard.press("Control+s");
    assert.equal(await picker.getByLabel("Name").inputValue(), "ask-gwen-which.txt");
    await picker.getByRole("button", { name: "Home" }).click();
    await picker.getByRole("button", { name: "Desktop", exact: true }).dblclick();
    await picker.getByRole("button", { name: "New folder" }).click();
    await page.keyboard.type("Questions");
    await page.keyboard.press("Enter");
    await picker.getByRole("navigation").getByRole("button", { name: "Questions" }).waitFor();
    await page.keyboard.type("gwen"); // The name is ready to be replaced.
    await page.keyboard.press("Enter");
    await blotter.getByText("~/Desktop/Questions/gwen.txt").waitFor();
    await page.keyboard.type(" And who?"); // The paper is ready again.
    await blotter.getByRole("button", { name: "Not saved: gwen.txt" }).waitFor();
    await page.keyboard.press("Control+s");
    await blotter.getByRole("button", { name: "gwen.txt", exact: true }).waitFor();

    const rash = await openTool(page, "Rash");
    const type = async (line: string) => {
      await rash.getByLabel("Command").fill(line);
      await page.keyboard.press("Enter");
    };
    await type("cat ~/Desktop/Questions/gwen.txt");
    await rash.getByText("Ask Gwen: which date? And who?").waitFor();
    await type("echo 'From Rash' > ~/Desktop/Questions/gwen.txt; mkdir ~/Ideas; echo done $((40 + 2))");
    await rash.getByText("done 42").waitFor();
    await blotter.getByRole("button", { name: "Close Blotter" }).click();
    await rash.getByRole("button", { name: "Close Rash" }).click();

    await page.getByRole("button", { name: "Open Questions" }).press("Enter"); // A window covers it.
    const files = page.getByRole("region", { name: "Files", exact: true });
    await files.getByRole("button", { name: "gwen.txt", exact: true }).dblclick();
    assert.equal(await paper.inputValue(), "From Rash\n");
    await blotter.getByRole("button", { name: "Close gwen.txt" }).click(); // It is saved, so there is no question.
    await blotter.getByRole("button", { name: "gwen.txt", exact: true }).waitFor({ state: "detached" });
    await blotter.getByRole("button", { name: "Close Blotter" }).click();
    await files.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "Home" }).click();
    await files.getByRole("button", { name: "Ideas", exact: true }).waitFor();
  });
  await check("Files renames, deletes after a question, opens code in Studio, and all of that stays after a reload (PC-8)", async () => {
    const files = await openTool(page, "Files");
    const entry = (name: string) => files.getByRole("list").getByRole("button", { name, exact: true });
    const tools = files.getByRole("toolbar");
    await entry("Ideas").click();
    await page.keyboard.press("F2");
    await page.keyboard.type("Better ideas");
    await page.keyboard.press("Enter");
    await entry("Better ideas").waitFor();
    await tools.getByRole("button", { name: "Rename" }).click();
    await page.keyboard.type("Documents");
    await page.keyboard.press("Enter");
    await files.getByRole("alert").getByText("There is already a folder called Documents.").waitFor();
    await entry("Desktop").dblclick();
    await entry("Questions").click();
    await page.keyboard.press("Delete");
    await files.getByRole("alert").getByText("Delete Questions and the file in it?").waitFor();
    await files.getByRole("alert").getByRole("button", { name: "Delete" }).click();
    await files.getByText("This folder is empty.").waitFor();
    assert.equal(await page.getByRole("button", { name: "Open Questions" }).count(), 0);

    await files.getByRole("navigation", { name: "Places" }).getByRole("button", { name: "customer-lookup" }).click();
    await tools.getByRole("button", { name: "New folder" }).click();
    await page.keyboard.press("Enter");
    await entry("New folder").waitFor();
    await reload();
    await entry("New folder").waitFor();
    await files.getByRole("navigation", { name: "Folder" }).getByRole("button", { name: "Home" }).click();
    await entry("Better ideas").waitFor();
    await entry("customer-lookup").dblclick();
    await entry("README.md").dblclick();
    const studio = page.getByRole("region", { name: "Lanternworks Studio", exact: true });
    await studio.getByRole("tab", { name: "README.md", selected: true }).waitFor();
  });
  await check("A note in the bank's folder is a new file for Git, and Blotter asks before it replaces something (PC-8)", async () => {
    const blotter = await openTool(page, "Blotter");
    const picker = blotter.getByRole("dialog", { name: "Save as" });
    const saveIn = async (folder: string, name: string) => {
      await blotter.getByRole("button", { name: "Save as" }).click();
      await picker.getByRole("button", { name: "Home" }).click();
      await picker.getByRole("button", { name: folder, exact: true }).dblclick();
      await picker.getByLabel("Name").fill(name);
      await picker.getByRole("button", { name: "Save", exact: true }).click();
    };
    await blotter.getByRole("button", { name: "New sheet" }).click();
    await page.keyboard.type("Mine");
    await saveIn("customer-lookup", "README.md");
    await picker.getByText("There is already a README.md. Replace it?").waitFor();
    await picker.getByRole("button", { name: "Keep it" }).click();
    await picker.getByLabel("Name").fill("todo");
    await page.keyboard.press("Enter");
    await blotter.getByText("~/customer-lookup/todo.txt").waitFor();
    const working = await page.evaluate(() => window.game!.services.repository.workingFiles());
    assert.equal(working["todo.txt"], "Mine");
    assert.notEqual(working["README.md"], "Mine");

    const rash = await openTool(page, "Rash");
    await rash.getByLabel("Command").fill("git status");
    await page.keyboard.press("Enter");
    await rash.getByText(/Untracked files:[^]*todo\.txt/).waitFor();
    await rash.getByLabel("Command").fill("rm todo.txt; git status");
    await page.keyboard.press("Enter");
    await rash.getByText("nothing to commit").waitFor();
    await openTool(page, "Blotter"); // The file is gone, and what was on the paper is not.
    await blotter.getByRole("button", { name: "Not saved: todo.txt" }).waitFor();
    assert.equal(await blotter.getByLabel("Notes").inputValue(), "Mine");
  });

  await check("The computer sleeps, shuts down and starts again, and the player at the desk turns it on (PC-9)", async () => {
    const { page: other, problems } = await site.visit();
    other.setDefaultTimeout(20_000);
    await other.goto(site.url);
    await waitForGame(other);
    await holdClock(other);
    await startWork(other);
    await send(other, { type: "player/moved-to", place: "desk" });
    const monitor = other.getByTestId("monitor");
    const bar = monitor.getByRole("navigation", { name: "Task bar" });
    const choose = async (option: string) => {
      await bar.getByRole("button", { name: "Fenestra" }).click();
      await monitor.getByRole("button", { name: "Power" }).click();
      await monitor.getByRole("button", { name: option, exact: true }).click();
    };
    const blotter = await openTool(other, "Blotter");
    await blotter.getByLabel("Notes").fill("Ask Marcus");
    const rash = await openTool(other, "Rash");
    const type = async (line: string) => {
      await rash.getByLabel("Command").fill(line);
      await other.keyboard.press("Enter");
    };
    await type("NOTE=here && echo kept > ~/Documents/kept.txt && echo saved $NOTE");
    await rash.getByText("saved here", { exact: true }).waitFor();

    await choose("Sleep");
    await monitor.getByRole("button", { name: "Wake the computer" }).waitFor();
    assert.equal(await bar.count(), 0, "The task bar is still there while the computer sleeps.");
    await other.keyboard.press("a");
    await rash.waitFor();
    await blotter.waitFor();

    await choose("Sleep");
    await other.getByRole("button", { name: "Look around" }).click();
    await other.getByRole("button", { name: "Look at the monitor" }).click();
    await other.keyboard.press("Space");
    await rash.waitFor();

    await choose("Shut down");
    const turnOn = monitor.getByRole("button", { name: "Turn on the computer" });
    await turnOn.waitFor();
    await other.keyboard.press("a");
    await other.reload();
    await waitForGame(other);
    await holdClock(other);
    const click = (name: string) => other.getByRole("button", { name }).click();
    await click("Look around");
    await click("The coffee machine");
    await click("Back to your desk"); // PC-9: a dark monitor is no reason to stand.
    await turnOn.click();
    await monitor.getByRole("heading", { name: "Starting Fenestra" }).waitFor();
    await click("Look around");
    await other.getByText(/^Your desk: starting again, \d+%\.$/).waitFor();
    await waitForStart(other);
    await other.getByText("Your desk: the computer is ready.", { exact: true }).waitFor();
    await click("Look at the monitor");
    await bar.waitFor();
    assert.equal(await monitor.getByRole("region").count(), 0, "A window is still open.");
    await openTool(other, "Rash");
    await type("cat ~/Documents/kept.txt; echo now $NOTE.");
    await rash.getByText("kept\nnow .", { exact: true }).waitFor();
    await openTool(other, "Blotter");
    assert.equal(await blotter.getByLabel("Notes").inputValue(), "Ask Marcus");

    await choose("Restart");
    await monitor.getByRole("progressbar", { name: "Restart" }).waitFor();
    await waitForStart(other);
    await bar.waitFor();
    assert.equal(await monitor.getByRole("region").count(), 0, "A window is still open.");
    assert.deepEqual(problems, []);
    await other.context().close();
  });

  await check("A crash takes the open windows and none of the work, and the player knows when the computer is back (PC-6)", async () => {
    const { page: other, problems } = await site.visit();
    other.setDefaultTimeout(20_000);
    await other.addInitScript(() => { window.todaysCrash = 9 * 60 + 8; });
    await other.goto(site.url);
    await waitForGame(other);
    await holdClock(other);
    await startWork(other);
    await send(other, { type: "player/moved-to", place: "desk" });
    const path = BANK.customersController;
    const code = await other.evaluate(async (name) => (await window.game!.services.repository.workingFiles())[name]!, path);
    await replaceFile(other, path, `${code}// Not finished yet`);
    const rash = await openTool(other, "Rash");
    await rash.getByRole("textbox").fill("echo still here");
    await other.keyboard.press("Enter");
    await rash.getByText("still here", { exact: true }).waitFor();
    const rowkeeper = await openTool(other, "Rowkeeper");
    await rowkeeper.getByLabel("SQL").fill("SELECT city FROM customers");
    const blotter = await openTool(other, "Blotter");
    await blotter.getByLabel("Notes").fill("Ask Marcus");

    await waitForCrash(other, "blue");
    const monitor = other.getByTestId("monitor");
    await monitor.getByRole("heading", { name: "This computer has stopped." }).waitFor();
    assert.equal(await monitor.getByRole("button").count(), 0, "Something on the blue screen can be clicked.");
    await other.keyboard.type("Hello?");
    await waitForCrash(other, "restarting");
    await monitor.getByRole("progressbar", { name: "Restart" }).waitFor();

    const click = (name: string) => other.getByRole("button", { name }).click();
    await click("Look around");
    await other.getByText(/^Your desk: starting again, \d+%\.$/).waitFor();
    await click("The restroom");
    await click("Take out your phone");
    await other.getByText(/^Your desk: starting again/).last().waitFor();
    await waitForCrash(other, "ready");
    await other.getByText("Your desk: the computer is ready", { exact: true }).waitFor();
    await click("Put the phone away");
    await other.getByText("Your desk: the computer is ready.", { exact: true }).waitFor();
    await click("Back to your desk");

    await monitor.getByRole("navigation", { name: "Task bar" }).waitFor();
    assert.deepEqual([await monitor.getByRole("region").count(), (await state(other)).computer.crash?.phase], [0, "over"]);
    await openTool(other, "Blotter");
    assert.equal(await blotter.getByLabel("Notes").inputValue(), "Ask Marcus");
    await openTool(other, "Rowkeeper");
    assert.equal(await rowkeeper.getByLabel("SQL").inputValue(), "SELECT city FROM customers");
    await openTool(other, "Rash");
    await rash.getByText("still here", { exact: true }).waitFor();
    await openFile(other, path);
    const now = await other.evaluate(async (name) => (await window.game!.services.repository.workingFiles())[name]!, path);
    assert.equal(now, `${code}// Not finished yet`);
    assert.deepEqual(problems, []);
    await other.context().close();
  });
};

export default run;
