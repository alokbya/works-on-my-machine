// What can go wrong for the player: wrong answers, code that never ends, a refused push, conflicts, and a reload at a bad
// moment. Also the suggestions while typing.
// The whole of mission 1 as a person plays it is in src/computer/browser-check.ts.
//   npm run check -- folders developer-tools

import assert from "node:assert/strict";
import type { Locator, Page } from "playwright-core";
import { filesWithAnswer, readAnswers } from "../../checks/answers.ts";
import { readFolder } from "../../checks/files.ts";
import type { FolderCheck, RunFolderCheck } from "../../checks/folder-browser.ts";
import { BANK } from "../../checks/bank-files.ts";
import { BUILD_MS, DOCUMENT_START, DOCUMENT_END, MAC, commitAndPush, mergeAndDeploy, openFile, openRequest, openTool, replaceFile, runInRash, seeFile, ticketCloses } from "../../checks/play.ts";
import { makeOldDay, send, startWork, state, waitForGame } from "../../checks/window-game.ts";
import type { GameEvent } from "../shared/events.ts";
import type { Mission } from "../shared/formats/mission.ts";
import { TEST_SITE } from "../shared/state.ts";

const content = readFolder("content");
const FILE = BANK.accountRow;
const REPOSITORY = BANK.customerRepository;
const answer = (id: string) => filesWithAnswer(content, "mission-1", id)[FILE]!;

/** Fails if the page stops reacting while the action runs. Returns the longest time between two frames. */
async function watchFrames(page: Page, action: () => Promise<unknown>): Promise<void> {
  await page.evaluate(() => {
    const watch = { last: performance.now(), longest: 0, running: true };
    Object.assign(window, { frameWatch: watch });
    const next = () => {
      const now = performance.now();
      watch.longest = Math.max(watch.longest, now - watch.last);
      watch.last = now;
      if (watch.running) {
        requestAnimationFrame(next);
      }
    };
    requestAnimationFrame(next);
  });
  await action();
  const longest = await page.evaluate(() => {
    const { frameWatch } = window as unknown as { frameWatch: { longest: number; running: boolean } };
    frameWatch.running = false;
    return frameWatch.longest;
  });
  assert.ok(longest < 1500, `The page did not react for ${Math.round(longest)} ms`);
}

async function wrongAnswers({ page, check }: FolderCheck): Promise<void> {
  const wrong = readAnswers(content, "mission-1").answers.filter(({ kind }) => kind === "wrong");
  const statuses = { "tests failed": "Tests failed", "stopped": "Stopped", "did not compile": "Did not compile", "passed": "Passed" };
  const before = (await state(page)).computer.deployed;
  await check("Every wrong answer of mission 1 can be pushed, and waits in the queue", async () => {
    for (const { id } of wrong) {
      await replaceFile(page, FILE, answer(id));
      assert.match(await commitAndPush(page, `Try: ${id}`), /^Pushed/);
    }
  });
  const mule = await openTool(page, "Build Mule");
  for (const { id, label, build } of wrong) {
    await check(`${label}: Build Mule says "${statuses[build.outcome]}"`, async () => {
      const entry = mule.getByRole("navigation", { name: "Builds" }).getByRole("button", { name: `Try: ${id}` });
      await watchFrames(page, () => entry.getByText(statuses[build.outcome], { exact: true }).waitFor({ timeout: BUILD_MS }));
      await entry.click();
      const log = await mule.getByLabel(/^Log of build/).innerText();
      for (const text of build.shows ?? []) {
        assert.ok(log.includes(text), `"${text}" is not in the log:\n${log}`);
      }
    });
  }
  await check("After the wrong answers, the test site is as before, and a closed ticket still waits for a merge that solves it", async () => {
    const { computer, missions } = await state(page);
    assert.equal(computer.deployed, before);
    assert.equal(missions["mission-1"].solved, false);
    const tickets = await openTool(page, "Tickets");
    await tickets.getByRole("button", { name: "Close ticket", exact: true }).click(); // Its pull request is open (PC-11).
    await tickets.getByText("If it isn't, the ticket opens again.").waitFor();
    const { status, closedEarly } = (await state(page)).missions["mission-1"];
    assert.deepEqual([status, closedEarly], ["open", true]);
  });
}

async function endlessLoops({ page, check }: FolderCheck): Promise<void> {
  await check("An endless loop does not freeze Studio, and the next run works", async () => {
    await replaceFile(page, FILE, answer("endless-loop"));
    const studio = await openTool(page, "Lanternworks Studio");
    await watchFrames(page, async () => {
      await studio.getByRole("button", { name: "Run tests" }).click();
      await studio.getByText("still running after 3 seconds").waitFor({ timeout: 30_000 });
    });
    await replaceFile(page, FILE, answer("fix"));
    await studio.getByRole("button", { name: "Run tests" }).click();
    await studio.getByRole("status").getByText("All tests passed").waitFor({ timeout: 30_000 });
  });
  await check("An endless loop that no test finds does not freeze the test site", async () => {
    const list = content[`codebases/bank/code/${BANK.customersController}`]!;
    const loop = list.replace("            return View(\"CustomerList\"", "            while (true) { }\n            return View(\"CustomerList\"");
    assert.notEqual(loop, list);
    await replaceFile(page, BANK.customersController, loop);
    assert.match(await commitAndPush(page, "Add a loop"), /^Pushed/);
    await mergeAndDeploy(await openRequest(page));
    const browser = await openTool(page, "Browser");
    await watchFrames(page, async () => {
      await browser.getByRole("button", { name: "Customer lookup (test site)" }).click();
      await browser.getByRole("heading", { name: "The page took too long" }).waitFor({ timeout: 30_000 });
    });
    await browser.getByLabel("Address").fill(`${TEST_SITE}/customers/1`);
    await browser.getByLabel("Address").press("Enter");
    await browser.frameLocator("iframe").getByRole("heading", { name: "Ruth Adeyemi" }).waitFor({ timeout: 30_000 });
    assert.equal((await state(page)).missions["mission-1"].solved, true); // The ticket is about another page.
  });
}

const workingFiles = (page: Page) => page.evaluate(() => window.game!.services.repository.workingFiles());

/** The list of suggestions, once it holds a name. */
async function suggestions(page: Page, name: string): Promise<Locator> {
  const list = page.locator(".suggest-widget.visible");
  await list.locator(".monaco-list-row").filter({ hasText: name }).first().waitFor();
  return list;
}

async function completion({ page, check }: FolderCheck): Promise<void> {
  const studio = await openTool(page, "Lanternworks Studio");
  const status = studio.getByRole("status");
  const type = (text: string) => page.keyboard.type(text, { delay: 40 });
  /** Takes the marked suggestion, after making sure that it is the wanted one. */
  const take = async (name: string, key: "Enter" | "Tab") => {
    const list = await suggestions(page, name);
    await list.locator(".monaco-list-row.focused").filter({ hasText: name }).waitFor();
    await page.keyboard.press(key);
    await list.waitFor({ state: "hidden" });
  };

  await check("The fix of mission 1 can be written with the suggestions, from the failed test to the push", async () => {
    await studio.getByRole("button", { name: "Run tests" }).click();
    await status.getByText("Tests failed", { exact: true }).waitFor({ timeout: 30_000 });
    await studio.getByRole("button", { name: /AccountRow\.cs:line 23$/ }).click(); // Puts the cursor into the broken line.
    await page.keyboard.press("Home");
    await page.keyboard.press("Shift+End");
    await type("return acc");
    await take("account", "Enter");
    await type(".");
    await suggestions(page, "ClosedOn");
    await type("Clo");
    await page.locator(".suggest-details").getByText("DateTime? Account.ClosedOn").first().waitFor(); // The declaration
    await take("ClosedOn", "Tab");
    await type(".Has");
    await take("HasValue", "Tab");
    await type(" ? account.ClosedOn.Val");
    await take("Value", "Enter");
    await type(".ToStr"); // "ToS" also fits ToShortDateString.
    await take("ToString", "Enter");
    await type("(");
    await page.locator(".parameter-hints-widget.visible").getByText("string format").first().waitFor();
    await type('"MMM d, yyyy") : "Open";');
    await status.getByText("Tests failed, before your last change").waitFor();
    assert.ok((await workingFiles(page))[FILE]!.includes('            return account.ClosedOn.HasValue ? account.ClosedOn.Value.ToString("MMM d, yyyy") : "Open";\n'));
    await studio.getByRole("button", { name: "Run tests" }).click();
    await status.getByText("All tests passed", { exact: true }).waitFor({ timeout: 30_000 });
    assert.match(await commitAndPush(page, "Show Open for open accounts"), /^Pushed/);
    await mergeAndDeploy(await openRequest(page));
    await page.waitForFunction(() => window.game!.getState().missions["mission-1"].solved, undefined, { timeout: BUILD_MS });
  });
  await check("What the code prints is under the test that printed it", async () => {
    const quiet = (await workingFiles(page))[FILE]!;
    const printing = quiet.replace("            return account.", '            System.Console.WriteLine("Account " + account.Id);\n            System.Console.WriteLine(account.ClosedOn);\n            return account.');
    assert.notEqual(printing, quiet);
    await replaceFile(page, FILE, printing);
    await studio.getByRole("button", { name: "Run tests" }).click();
    await status.getByText("All tests passed", { exact: true }).waitFor({ timeout: 30_000 });
    const tests = studio.getByRole("region", { name: "Results" }).getByRole("listitem");
    assert.match(await tests.filter({ hasText: "OpenAccountShowsOpen" }).innerText(), /printed:\s+Account \d+\n\(empty line\)$/);
    assert.doesNotMatch(await tests.filter({ hasText: "OctoberTotalMatchesTheStatement" }).innerText(), /printed/);
  });
  await check("The menu of a right click can be read, and marks the line under the mouse", async () => {
    await studio.locator(".view-line").filter({ hasText: "ClosingDate" }).last().click({ button: "right" });
    const menu = page.locator(".monaco-menu");
    await menu.getByText("Paste", { exact: true }).hover();
    const colorOf = (part: Locator) => part.evaluate((element) => {
      const see = (at: Element | null): string => at === null ? "" : /^rgba\(.*, 0\)$/.test(getComputedStyle(at).backgroundColor) ? see(at.parentElement) : getComputedStyle(at).backgroundColor;
      return see(element);
    });
    assert.equal(await colorOf(menu), "rgb(251, 250, 246)");
    const keys = (await menu.getByRole("menuitem").allInnerTexts()).slice(0, 4).map((entry) => entry.split("\n").join(": "));
    assert.deepEqual(keys, MAC
      ? ["Go to Definition: F12", "Go to Implementation: ⌘F12", "Go to Base or Interface: ⌥Home", "Find All References: ⇧F12"]
      : ["Go to Definition: F12", "Go to Implementation: Ctrl+F12", "Go to Base or Interface: Alt+Home", "Find All References: Shift+F12"]);
    assert.equal(await colorOf(menu.locator(".focused .action-menu-item")), "rgb(220, 212, 238)");
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "detached" });

    // In a corner of the monitor, all of it can still be seen, and also the menu that opens from it.
    const [code, window] = [(await studio.locator(".monaco-editor").first().boundingBox())!, (await studio.boundingBox())!];
    await page.mouse.click(code.x + code.width - 25, code.y + code.height - 25, { button: "right" });
    await menu.getByText("Peek", { exact: true }).hover();
    await menu.getByText("Peek Definition", { exact: true }).waitFor();
    assert.equal(await menu.count(), 2);
    for (const { x, y, width, height } of await Promise.all([menu.first(), menu.last()].map(async (one) => (await one.boundingBox())!))) {
      assert.ok(x >= window.x && y >= window.y && x + width <= window.x + window.width && y + height <= window.y + window.height);
    }
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await menu.first().waitFor({ state: "detached" });
  });
  await check("Typing very fast gives exactly what was typed, and the page keeps up", async () => {
    await openFile(page, REPOSITORY);
    await page.keyboard.press(DOCUMENT_START);
    const typed = "// x\nusing System.Collections.Generic;using System.Linq;using System.Text;using System;";
    await watchFrames(page, () => page.keyboard.type(typed));
    await page.waitForTimeout(500); // A late list must not change the text either.
    const text = (await workingFiles(page))[REPOSITORY]!;
    assert.equal(text.slice(0, typed.length), typed);
  });
  await check("Suggestions work in a file with a missing brace, and after an endless loop", async () => {
    await replaceFile(page, FILE, answer("endless-loop"));
    await studio.getByRole("button", { name: "Run tests" }).click();
    await studio.getByText("still running after 3 seconds").waitFor({ timeout: 30_000 });
    await replaceFile(page, REPOSITORY, "using System;\npublic static class CustomerRepository\n{\n    public static int Year()\n    {\n        var today = DateTime.Today;\n        ");
    await page.keyboard.press(DOCUMENT_END);
    await type("today.AddD");
    await take("AddDays", "Enter");
    assert.ok((await workingFiles(page))[REPOSITORY]!.endsWith("        today.AddDays"));
  });
  await check("Without a mouse, a file opens with the cursor in the code, and Ctrl+M lets the Tab key out again", async () => {
    await studio.getByRole("tab", { name: "Files" }).click();
    await seeFile(studio, BANK.statement);
    await studio.getByRole("navigation", { name: "Files" }).getByTitle(BANK.statement, { exact: true }).press("Enter");
    const code = studio.getByRole("tab", { name: "Statement.cs", selected: true });
    await code.waitFor();
    const inCode = () => page.evaluate(() => document.activeElement?.closest(".monaco-editor") !== null);
    await page.waitForFunction(() => document.activeElement?.closest(".monaco-editor") !== null);
    await page.keyboard.press(DOCUMENT_START);
    await page.keyboard.press("Shift+ArrowDown");
    await page.keyboard.press("F9");
    await page.getByTestId("monitor").waitFor({state:"detached"});
    await send(page, {type:"player/looked-at",view:"monitor"});
    await page.waitForFunction(() => document.activeElement?.closest(".monaco-editor") != null);
    const original = (await workingFiles(page))[BANK.statement]!;
    await page.keyboard.insertText("test-selection");
    assert.equal((await workingFiles(page))[BANK.statement], "test-selection" + original.slice(original.indexOf("\n")+1));
    await page.keyboard.press("ControlOrMeta+z");
    assert.equal((await workingFiles(page))[BANK.statement], original);
    await page.keyboard.press(MAC ? "Control+Shift+m" : "Control+m");
    await studio.getByText("The Tab key leaves the editor").waitFor();
    await page.keyboard.press("Tab");
    assert.equal(await inCode(), false);
    assert.equal((await workingFiles(page))[BANK.statement], content[`missions/mission-2/problem/${BANK.statement}`]);
  });
}

async function solution({ page, check }: FolderCheck): Promise<void> {
  const studio = await openTool(page, "Lanternworks Studio");
  const files = studio.getByRole("navigation", { name: "Files" });
  const see = (path: string) => files.getByTitle(path, { exact: true });
  const openTab = (name: string) => studio.getByRole("tab", { name, selected: true }).waitFor();
  const seeLine = (line: number) => studio.getByText(new RegExp(`^Line ${line}, column \\d+$`)).waitFor();
  /** The first letter of a word in the first line with a text. Null while the editor is drawing that line. */
  const find = (line: string, word: string) =>
    studio.locator(".view-line").filter({ hasText: new RegExp(line.replaceAll(/[.*()]/g, "\\$&").replaceAll(" ", "\\s")) }).first().evaluate((element, [text, wanted]) => {
      const code = element.textContent.replaceAll("\u00a0", " ");
      let start = code.indexOf(wanted, code.indexOf(text));
      const pieces = document.createTreeWalker(element, NodeFilter.SHOW_TEXT); // The editor often puts several words into one element.
      while (pieces.nextNode() && start >= pieces.currentNode.textContent!.length) {
        start -= pieces.currentNode.textContent!.length;
      }
      const range = document.createRange();
      range.setStart(pieces.currentNode, start);
      range.setEnd(pieces.currentNode, start + 1);
      const { left, top, width, height } = range.getBoundingClientRect();
      const [x, y] = [left + width / 2, top + height / 2];
      return document.elementFromPoint(x, y)?.closest(".view-line") === element ? [x, y] as const : null;
    }, [line, word] as const);
  /** Where the mouse finds a word. An editor that has just opened a file replaces its lines and scrolls, so the word has to stay in its place first. */
  const pointAt = async (line: string, word: string) => {
    let before = await find(line, word);
    for (let tries = 0; tries < 100; tries++) {
      await page.waitForTimeout(100);
      const now = await find(line, word);
      if (now && before && now[0] === before[0] && now[1] === before[1]) {
        return now;
      }
      before = now;
    }
    return assert.fail(`The mouse cannot reach ${word}`);
  };

  await check("The bank's code is in folders, which open, close, and stay that way after a reload", async () => {
    await see("CustomerLookup.sln").waitFor();
    assert.equal(await see(BANK.program).count(), 0);
    await see("src/CustomerLookup.Server").click();
    await see(BANK.program).click();
    await openTab("Program.cs");
    await see("tests").click();
    assert.equal(await see("tests/CustomerLookup.Tests").count(), 0);
    await page.reload();
    await waitForGame(page);
    await see(BANK.program).and(files.locator("[aria-current=true]")).waitFor();
    assert.equal(await see("tests/CustomerLookup.Tests").count(), 0);
  });
  await check("F12 and Ctrl with a click go to where a name is defined, in another file too", async () => {
    const goToText = async (text: string, path: string) => {
      await page.keyboard.press("Control+Shift+F");
      await page.keyboard.type(text);
      await studio.getByRole("region", { name: `Lines in ${path}` }).getByRole("button").click(); // The cursor goes to the word.
    };
    await goToText("Startup>(", BANK.program);
    await openTab("Program.cs");
    await page.keyboard.press("F12");
    await openTab("Startup.cs");
    const { [BANK.startup]: startup = "" } = await workingFiles(page);
    await seeLine(startup.split("\n").findIndex((line) => line.includes("class Startup")) + 1);
    await goToText("ControllerFactory(database)", BANK.startup);
    await studio.locator(".view-line span").filter({ hasText: /^\s?ControllerFactory$/ }).last().click({ modifiers: ["ControlOrMeta"] });
    await openTab("ControllerFactory.cs");
    await studio.getByRole("tab", { name: "Files" }).click();
    await see(BANK.controllerFactory).waitFor(); // Its folder opened by itself.
  });
  await check("Back returns to the file and the line where the player was, and Forward goes there again", async () => {
    const [back, forward] = [studio.getByRole("button", { name: "Back" }), studio.getByRole("button", { name: "Forward" })];
    await back.click();
    await openTab("Startup.cs");
    const [, line] = /^Line (\d+),/.exec(await studio.getByText(/^Line \d+, column \d+$/).innerText())!;
    assert.match((await workingFiles(page))[BANK.startup]!.split("\n")[Number(line) - 1]!, /ControllerFactory\(database\)/);
    await back.click(); // The search had jumped inside this file.
    await openTab("Startup.cs");
    await back.click();
    await openTab("Program.cs");
    await forward.click();
    await openTab("Startup.cs");
    // The buttons on the side of a mouse do the same, and the browser stays in the game.
    const mouse = await page.context().newCDPSession(page);
    const { x, y } = (await studio.locator(".monaco-editor").first().boundingBox())!;
    const press = async (button: "back" | "forward") => {
      for (const type of ["mousePressed", "mouseReleased"] as const) {
        await mouse.send("Input.dispatchMouseEvent", { type, button, x: x + 200, y: y + 60, clickCount: 1 });
      }
    };
    await press("back");
    await openTab("Program.cs");
    await press("forward");
    await openTab("Startup.cs");
    await studio.getByRole("button", { name: `Close ${BANK.startup}` }).click();
    await back.click();
    await openTab("Startup.cs");
    // Another file: from here, there is nothing in front anymore.
    await openFile(page, BANK.controllerFactory);
    assert.ok(await forward.isDisabled());
    await page.reload();
    await waitForGame(page);
    await openTab("ControllerFactory.cs");
    await back.click();
    await openTab("Startup.cs");
  });
  await check("The menu and the keys find all references, the implementation, and the interface", async () => {
    const results = studio.getByRole("region", { name: "Results" });
    const message = page.locator(".monaco-editor-overlaymessage");
    const code = await workingFiles(page);
    const lineOf = (path: string, text: string) => code[path]!.split("\n").findIndex((line) => line.includes(text)) + 1;
    const choose = async (line: string, word: string, entry: string) => {
      await page.keyboard.press("Control+Shift+F");
      await page.keyboard.type(line);
      await studio.getByRole("region", { name: `Lines in ${BANK.customersController}` }).getByRole("button").first().click(); // Scrolls to the line.
      await openTab("CustomersController.cs");
      await page.mouse.click(...await pointAt(line, word), { button: "right" });
      const chosen = page.locator(".monaco-menu").getByText(entry, { exact: true });
      await chosen.hover();
      await page.waitForTimeout(300); // A new menu ignores a click that comes at once.
      await chosen.click();
    };
    await choose("_accounts.ForCustomer", "ForCustomer", "Find All References");
    await results.getByText("3 references to ForCustomer", { exact: true }).waitFor();
    assert.ok(await results.getByRole("tab", { name: "Find results", selected: true }).isVisible());
    assert.deepEqual((await results.getByRole("listitem").allInnerTexts()).map((row) => /^(\w+)\.cs, line (\d+)/.exec(row)?.slice(1).join(" ") + (row.endsWith("definition") ? "*" : "")), [
      `CustomersController ${lineOf(BANK.customersController, "ForCustomer")}`,
      `CustomerPageTests ${lineOf(BANK.customerPageTests, "ForCustomer(1)")}`,
      `CustomerPageTests ${lineOf(BANK.customerPageTests, "ForCustomer(2)")}`,
      `IAccountRepository ${lineOf("src/CustomerLookup.Core/Accounts/IAccountRepository.cs", "ForCustomer")}*`,
      `AccountRepository ${lineOf(BANK.accountRepository, "ForCustomer")}*`,
    ]);
    await results.getByRole("button", { name: "IAccountRepository.cs" }).click();
    await openTab("IAccountRepository.cs");
    await seeLine(lineOf("src/CustomerLookup.Core/Accounts/IAccountRepository.cs", "ForCustomer"));

    // The cursor is on the interface's method now. From there to the class, and back again.
    await page.keyboard.press("ControlOrMeta+F12");
    await openTab("AccountRepository.cs");
    await seeLine(lineOf(BANK.accountRepository, "ForCustomer"));
    await page.keyboard.press("Alt+Home");
    await openTab("IAccountRepository.cs");
    await studio.getByRole("button", { name: "Back" }).click();
    await openTab("AccountRepository.cs");
    await seeLine(lineOf(BANK.accountRepository, "ForCustomer"));
    await page.keyboard.press("ControlOrMeta+F12");
    await message.getByText("This is the only implementation of 'ForCustomer'").waitFor();

    await choose(": Controller", "Controller", "Go to Implementation");
    await results.getByText("6 implementations of Controller", { exact: true }).waitFor();
    await choose("class CustomersController", "CustomersController", "Go to Base or Interface");
    await message.getByText("'CustomersController' is based on 'Controller', which is not in the bank's code").waitFor();
    await page.reload();
    await waitForGame(page);
    await results.getByText("6 implementations of Controller", { exact: true }).waitFor();

    // Only C# has these. In a page of the site, the menu does not offer them.
    await openFile(page, BANK.customerList);
    await page.mouse.click(...await pointAt("customers", "customers"), { button: "right" });
    await page.locator(".monaco-menu").getByText("Paste", { exact: true }).waitFor();
    assert.equal(await page.locator(".monaco-menu").getByText("Find All References").count(), 0);
    await page.keyboard.press("Escape");
  });
  await check("Search finds a word in all files, and leads to the line", async () => {
    await page.keyboard.press("Control+Shift+F");
    const box = studio.getByRole("searchbox", { name: "Search in all files" });
    await page.keyboard.type("closingdate(account");
    assert.equal(await box.inputValue(), "closingdate(account");
    await studio.getByText("2 lines in 1 file").waitFor();
    await studio.getByRole("region", { name: `Lines in ${BANK.accountRow}` }).getByRole("button").last().click();
    await openTab("AccountRow.cs");
    await seeLine(21);
    await studio.getByRole("tab", { name: "Search" }).click();
    await page.keyboard.type("schema");
    await studio.getByRole("region", { name: "Files with this name" }).getByRole("button", { name: "schema.sql" }).click();
    await openTab("schema.sql");
    await studio.getByRole("tab", { name: "Search" }).click();
    await page.keyboard.type("blockchain");
    await studio.getByText(/^Nothing found/).waitFor();
  });
  await check("The build names every project, and a file outside of C# has its own language", async () => {
    await studio.getByRole("button", { name: "Build", exact: true }).click();
    await studio.getByText("CustomerLookup.Server -> CustomerLookup.Server.exe").waitFor({ timeout: 30_000 });
    for (const [path, language] of [[BANK.serverProject, "XML"], ["README.md", "Markdown"], ["src/CustomerLookup.Pages/package.json", "JSON"], ["CustomerLookup.sln", "Plain text"]] as const) {
      await openFile(page, path);
      await studio.getByText(language, { exact: true }).waitFor();
    }
  });
  await check("The mouse over a name shows its type, in C# and in TypeScript", async () => {
    const popup = page.locator(".monaco-hover:visible");
    /** Holds the mouse over a word in the first line that has it. */
    const hover = async (word: string, nudge = 0) => {
      const [x, y] = await pointAt(word, word);
      await page.mouse.move(x + nudge, y, { steps: 3 });
    };
    /** If the editor draws the code again just then, it forgets the popup until the mouse moves. A hand is never as still as this mouse. */
    const hoverUntil = async (word: string, type: string | RegExp) => {
      for (let tries = 0; tries < 15; tries++) {
        await hover(word, tries % 2);
        if (await popup.getByText(type).waitFor({ timeout: 2000 }).then(() => true, () => false)) {
          return;
        }
      }
      assert.fail(`The mouse over ${word} does not show ${type}`);
    };
    const leave = async () => {
      await page.keyboard.press("Escape");
      await studio.getByRole("status").hover();
      await popup.waitFor({ state: "hidden" });
    };
    await openFile(page, BANK.startup);
    await hoverUntil("WebApplication", "class ThirdPrairie.Web.WebApplication");
    await popup.getByText("An application on a server: its addresses, its controllers and its pages.").waitFor();
    await leave();
    await openFile(page, BANK.customerList);
    await hoverUntil("customers", /customers: Customer\[\]/);
    await leave();
    // For the editor, JSON is a kind of TypeScript. It has no types.
    await openFile(page, "src/CustomerLookup.Pages/package.json");
    await hover('"name"');
    await page.waitForTimeout(1000);
    assert.equal(await popup.count(), 0);
  });
}

/** A small file where both sides change the same four places. */
const hours = (monday: string, friday: string, holidays: readonly string[], phone: string) => `/// <summary>When the branches are open.</summary>
public static class BranchHours
{
    /// <summary>The first day of the week.</summary>
    public const string Monday = "${monday}";

    /// <summary>The last day of the week.</summary>
    public const string Friday = "${friday}";

    /// <summary>The days when nobody is there.</summary>
    public static readonly string[] Holidays =
    {
        "January 1",
${holidays.map((day) => `        "${day}",\n`).join("")}    };

    /// <summary>The number for everything else.</summary>
    public const string Phone = "${phone}";
}
`;

/** On a day from before branches (PC-11): everybody pushes to master. The screen for conflicts is the same on every day. */
async function coworkers({ page, check }: FolderCheck): Promise<void> {
  const studio = await openTool(page, "Lanternworks Studio");
  const say = (text: string | RegExp) => studio.getByText(text).waitFor();
  const push = () => studio.getByRole("button", { name: /^Push/ }).click();
  const pull = () => studio.getByRole("button", { name: "Pull" }).click();
  const pushAsSam = async (folder: string, files: Record<string, string>) => {
    await page.evaluate(([name, changed]) => {
      const mission = window.game!.missions["mission-1"]! as { -readonly [Key in keyof Mission]: Mission[Key] };
      mission.coworkerCommits = [
        { folder: name, author: "sam", message: `Work on ${name}`, when: { after: "mission/started", minutes: 0 }, files: changed },
      ];
    }, [folder, files] as const);
    const builds = await page.evaluate(() => window.game!.getState().clock.minutes);
    await page.waitForFunction((minutes) => Math.floor(window.game!.getState().clock.minutes) > Math.floor(minutes), builds, { timeout: 15_000 });
    const mule = await openTool(page, "Build Mule");
    await mule.getByRole("navigation", { name: "Builds" }).getByText(`Work on ${folder}`).waitFor();
    await openTool(page, "Lanternworks Studio");
  };

  await check("Git explains why there is nothing to push, and what a commit needs", async () => {
    await studio.getByRole("tab", { name: "Git" }).click();
    await push();
    await say("There is nothing to push. The server already has all your commits.");
    await replaceFile(page, FILE, answer("fix"));
    await studio.getByRole("tab", { name: "Git" }).click();
    await push();
    await say(/Your changes are not committed yet/);
    await studio.getByRole("button", { name: "Commit", exact: true }).click();
    await say(/Write a commit message first/);
  });
  await check("The server refuses a push when a coworker was faster, and Studio says so in plain words", async () => {
    await pushAsSam("a comment", { [BANK.layout]: `// Reviewed by Sam.\n${content[`codebases/bank/code/${BANK.layout}`]}` });
    assert.match(await commitAndPush(page, "Show Open"), /^The server refused your push, because it has 1 commit by Sam Whitfield/);
  });
  await check("After a pull, the push goes through with both changes", async () => {
    await pull();
    await say(/^Pulled 1 commit by Sam Whitfield, and merged them with yours/);
    await push();
    await say(/^Pushed 2 commits/);
    const files = await workingFiles(page);
    assert.ok(files[BANK.layout]!.startsWith("// Reviewed by Sam."));
    assert.equal(files[FILE], answer("fix"));
  });
  await check("A conflict can be solved by hand in the editor, also after a reload", async () => {
    await pushAsSam("the same line", { [FILE]: answer("pasted-na") });
    await replaceFile(page, FILE, answer("fix-with-has-value"));
    assert.match(await commitAndPush(page, "Use HasValue"), /^The server refused your push/);
    await pull();
    await say(/you both changed the same lines in AccountRow\.cs/);
    await page.reload();
    await waitForGame(page);
    await say("Merge in progress");
    await studio.getByLabel("Commit message").fill("Merge");
    await studio.getByRole("button", { name: "Commit", exact: true }).click();
    await say(/still has conflict markers/);
    await replaceFile(page, FILE, answer("fix"));
    assert.match(await commitAndPush(page, "Merge Sam's change, and keep Open"), /^Pushed 2 commits/);
  });

  const conflict = (number: number) => studio.getByRole("region", { name: `Conflict ${number} of 4` });
  const decide = (number: number, button: string) => conflict(number).getByRole("button", { name: button }).click();
  const HOURS = "src/CustomerLookup.Core/Branches/BranchHours.cs";
  await check("A pull with conflicts opens a screen with both versions side by side, and with who wrote them", async () => {
    await pushAsSam("the hours", { [HOURS]: hours("9 to 5", "9 to 5", [], "555-0100") });
    await pull();
    await say(/^Pulled 1 commit by Sam Whitfield/);
    await pushAsSam("later hours", { [HOURS]: hours("10 to 5", "9 to 6", ["July 4"], "555-0100, extension 2") });
    await replaceFile(page, HOURS, hours("8 to 5", "9 to 4", ["December 25"], "555-0199"));
    assert.match(await commitAndPush(page, "Correct the hours"), /^The server refused your push/);
    await pull();
    await studio.getByRole("heading", { name: `You and Sam changed the same part of BranchHours.cs` }).waitFor();
    await conflict(1).getByText("You and Sam both changed this line.").waitFor();
    await conflict(3).getByText("You and Sam both added something here.").waitFor();
    const text = await conflict(1).innerText();
    for (const part of ["Correct the hours", "Work on later hours", "9 to 5", "8 to 5", "10 to 5", "Not decided"]) {
      assert.ok(text.includes(part), `"${part}" is missing in:\n${text}`);
    }
  });
  await check("Every conflict can be decided in one of four ways, also after a reload in the middle", async () => {
    await decide(1, "Keep Sam's");
    await say("1 of 4 decided.");
    await studio.getByRole("button", { name: "Start this file over" }).click();
    await studio.getByRole("button", { name: /^Really\?/ }).click();
    await say("0 of 4 decided.");
    await decide(1, "Keep Sam's");
    await decide(1, "Keep yours"); // A decision can be changed.
    await decide(2, "Keep Sam's");
    await decide(4, "Edit by hand");
    await conflict(4).getByLabel("Your own version of conflict 4").fill('    public const string Phone = "555-0199, extension 2";');
    await say("3 of 4 decided.");
    await page.reload();
    await waitForGame(page);
    await say("3 of 4 decided.");
    await conflict(1).getByRole("button", { name: "Keep yours", pressed: true }).waitFor();
    assert.equal(await conflict(4).getByRole("textbox").inputValue(), '    public const string Phone = "555-0199, extension 2";');
    await studio.getByRole("button", { name: "Go to the next one" }).click();
    await decide(3, "Keep both");
    assert.equal((await workingFiles(page))[HOURS], hours("8 to 5", "9 to 6", ["December 25", "July 4"], "555-0199, extension 2"));
  });
  await check("After the last decision, Studio leads to the test, the commit and the push", async () => {
    await say("Every conflict is decided. Now see whether the two halves get along.");
    assert.equal(await studio.getByText("you both changed the same lines").count(), 0); // That is settled now.
    await studio.getByRole("button", { name: "Test the result" }).click();
    await studio.getByRole("button", { name: "Go to the commit" }).click({ timeout: 30_000 });
    await page.keyboard.type(", with later hours");
    await studio.getByRole("button", { name: "Commit", exact: true }).click();
    await say(/^Committed [0-9a-f]{7}/);
    await push();
    await say(/^Pushed 2 commits/);
    const mule = await openTool(page, "Build Mule");
    await mule.getByRole("navigation", { name: "Builds" }).getByText("Merge branch 'master' of the server, with later hours").waitFor();
  });
}

async function pause({ page, check }: FolderCheck): Promise<void> {
  await check("Build Mule waits while the game is paused, and goes on afterwards", async () => {
    await replaceFile(page, FILE, answer("fix"));
    assert.match(await commitAndPush(page, "Show Open"), /^Pushed/);
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    const passed = () => page.getByRole("region", { name: "Build Mule", exact: true }).getByRole("navigation", { name: "Builds" }).getByRole("button", { name: "Show Open" }).getByText("Passed", { exact: true });
    await page.waitForTimeout(13_000); // Longer than a build takes.
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await openTool(page, "Build Mule");
    assert.equal(await passed().count(), 0);
    await passed().waitFor({ timeout: BUILD_MS });
  });
}

/** Makes the Browser window this many pixels wide, or puts it back to where it was. */
const resizeBrowser = (page: Page, width: number | null): Promise<void> => page.evaluate((wanted) => {
  interface Places { readonly places: Readonly<Record<string, object>> }
  const own = (window.game as unknown as { ownData(id: string): { getState(): Places; setState(state: Places): void } }).ownData("computer");
  const { browser: _, ...places } = own.getState().places;
  const desk = document.querySelector("section[aria-label=Browser], [role=region][aria-label=Browser]")!.parentElement!.clientWidth;
  own.setState({ ...own.getState(), places: wanted === null ? places : { ...places, browser: { x: 0.01, y: 0.01, width: wanted / desk, height: 0.9, full: false } } });
}, width);

/** PC-11 with the buttons of Studio. The missions check does every ticket with the commands of Rash. */
async function branches({ page, check }: FolderCheck): Promise<void> {
  const studio = await openTool(page, "Lanternworks Studio");
  const browser = page.getByRole("region", { name: "Browser", exact: true });
  const picture = (name: string) => page.screenshot({ path: `dist-checks/branches/${name}.png` });
  const say = (text: string | RegExp) => studio.getByText(text).first().waitFor();
  const click = (name: string | RegExp) => studio.getByRole("button", { name, exact: true }).click();
  const branch = async () => (await studio.getByText(/^Branch: /).innerText()).slice("Branch: ".length);
  const goToGit = async () => {
    await openTool(page, "Lanternworks Studio");
    await studio.getByRole("tab", { name: "Git" }).click();
  };

  const reviewers = async () => (await browser.getByRole("region", { name: "Reviewers" }).getByRole("listitem").allInnerTexts()).map((text) => text.replace(/\s+/g, " "));

  await check("The server refuses a push to master, and says what to do. A new branch takes the commits along (PC-11)", async () => {
    await replaceFile(page, FILE, answer("pasted-na"));
    await goToGit();
    assert.equal(await branch(), "master");
    await studio.getByLabel("Commit message").fill("Show N/A");
    await click("Commit");
    await say(/The server's master is protected, so make a branch before you push\./);
    await click(/^Push/);
    await say(/^The server refused your push\. master is protected, and only a pull request changes it\. Nothing is lost/);
    await picture("1-refused");
    await click("New branch");
    assert.equal(await studio.getByLabel("Name of the new branch").inputValue(), "TP-1042");
    await studio.getByLabel("Name of the new branch").fill("not a name");
    await click("Create");
    await say(/cannot be the name of a branch/);
    await studio.getByLabel("Name of the new branch").fill("TP-1042");
    await picture("2-new-branch");
    await click("Create");
    await say("You are on TP-1042 now, a new branch. Your commits came along.");
    assert.equal(await branch(), "TP-1042");
    await click(/^Push/);
    await say(/^Pushed 1 commit, and pull request #1 is open\. Build Mule tests it, and Marcus reads it\./);
    await picture("3-pushed");
  });
  await check("The pull request shows the change, and cannot be merged after a failed build", async () => {
    await openRequest(page);
    await browser.getByRole("heading", { name: "Show N/A #1" }).waitFor();
    await browser.getByText("Build Mule is testing the branch.").waitFor();
    await browser.getByRole("button", { name: "TP-1042", exact: true }).waitFor(); // The ticket
    assert.deepEqual(await reviewers(), ["Marcus Obi Nothing yet", "Sam Whitfield Nothing yet"]);
    await picture("4-waiting");
    await browser.getByText(/^Build #\d+ failed\. Build Mule has the log\.$/).waitFor({ timeout: BUILD_MS });
    await browser.getByText("Marcus Obi approved the change.").waitFor({ timeout: BUILD_MS });
    assert.ok(await browser.getByRole("button", { name: "Merge into master" }).isDisabled());
    assert.deepEqual(await reviewers(), ["Marcus Obi Approved", "Sam Whitfield Not needed"]); // One is enough, so nobody looks late.
    await browser.getByText(/N\/A/).last().waitFor();
    await picture("5-failed");
    assert.equal((await state(page)).missions["mission-1"].solved, false);
  });
  await check("The reviewers stand beside the checks, or above them in a narrow window. The commits never stand above the changed files", async () => {
    const screen = page.viewportSize()!;
    await page.setViewportSize({ width: 1800, height: 1000 });
    for (const [width, beside] of [[1290, true], [860, true], [560, false]] as const) {
      await resizeBrowser(page, width);
      const box = async (name: string) => (await browser.getByRole("region", { name, exact: true }).boundingBox())!;
      const [checks, who, ticket, files, commits] = [await box("Before the merge"), await box("Reviewers"), await box("Ticket"), await box("Changed files"), await box("Commits")];
      assert.equal(who.x >= checks.x + checks.width, beside, `Reviewers at ${width}`);
      assert.equal(who.y + who.height <= checks.y, !beside, `Reviewers at ${width}`);
      assert.ok(ticket.y < files.y && checks.y + checks.height < files.y && files.y + files.height <= commits.y, `Order at ${width}`);
      const { all, scrolls } = await browser.locator("main").evaluate((main) => ({ all: main.clientWidth, scrolls: main.scrollWidth > main.clientWidth }));
      assert.ok(files.width > all - 50 && !scrolls, `The changed files are ${files.width} of ${all} pixels wide`);
      await picture(`5-width-${width}`);
    }
    await resizeBrowser(page, null);
    await page.setViewportSize(screen);
  });
  await check("A push to the same branch goes into the same pull request, and everything is still there after a reload", async () => {
    await replaceFile(page, FILE, answer("fix"));
    assert.match(await commitAndPush(page, "Show Open"), /^Pushed 1 commit\. Pull request #1 has the new version, and Build Mule tests it\./);
    await openTool(page, "Browser");
    await page.reload();
    await waitForGame(page);
    await browser.getByRole("heading", { name: "Show N/A #1" }).waitFor();
    await browser.getByText("Everything is ready. After the merge, Build Mule puts master on the test site.").waitFor({ timeout: BUILD_MS });
    await picture("6-ready");
  });
  await check("After the merge in Studio, the change is on the test site, the ticket closes, and Studio asks for a new branch", async () => {
    await goToGit();
    await studio.getByRole("region", { name: "Pull request #1" }).getByText("Ready to merge.").waitFor();
    await picture("6-ready-in-studio");
    await studio.getByRole("region", { name: "Pull request #1" }).getByRole("button", { name: "Merge", exact: true }).click();
    await openTool(page, "Browser");
    await browser.getByRole("region", { name: "After the merge" }).getByText("TP-1042 is closed.").waitFor({ timeout: BUILD_MS });
    await ticketCloses(page, "mission-1");
    await picture("7-merged");
    await browser.getByRole("button", { name: "Delete TP-1042 on the server" }).click();
    await browser.getByRole("button", { name: "Delete TP-1042 on the server" }).waitFor({ state: "detached" });
    await goToGit();
    await say("TP-1042 is merged. The next change gets a new branch.");
    await studio.getByRole("button", { name: "Push", exact: true }).waitFor(); // Nothing waits, although the server has no such branch.
  });
  await check("Studio switches between branches, brings master up to date, and deletes a branch", async () => {
    await studio.getByRole("button", { name: "Branch TP-1042, show all" }).click();
    await picture("8-branches");
    await studio.getByRole("list", { name: "Branches" }).getByRole("button", { name: "master", exact: true }).click();
    await say("You are on master now.");
    assert.equal((await workingFiles(page))[FILE], answer("pasted-na")); // The commit that went to master by mistake
    await click("Pull");
    await picture("9-pulled");
    await say(/^Pulled 1 commit by Alex\./);
    assert.equal((await workingFiles(page))[FILE], answer("fix"));
    await studio.getByRole("button", { name: "Branch master, show all" }).click();
    await click("Delete TP-1042");
    await say("TP-1042 is gone from your computer.");
    assert.equal(await studio.getByRole("list", { name: "Branches" }).getByRole("listitem").count(), 1);
    await openTool(page, "Browser");
    await browser.getByRole("button", { name: "Pull requests", exact: true }).first().click();
    await browser.getByRole("button", { name: "#1 Show N/A" }).waitFor();
    await picture("10-list");
  });
  await check("Studio gets a branch from the server, opens its closed pull request again, merges a branch, and stops a merge", async () => {
    await runInRash(page, 'git checkout -b side && echo side >> README.md && git commit -am "Side" && git push -u origin side && hitch close && git checkout -b other master && git branch -D side && echo other >> README.md && git commit -am "Other"');
    await goToGit();
    await studio.getByRole("button", { name: "Branch other, show all", expanded: true }).waitFor(); // The list is still open.
    await click("origin/side");
    await say("You are on side now, as it is on the server.");
    await picture("11-closed");
    await click("Open pull request #2 again");
    await studio.getByRole("region", { name: "Pull request #2" }).getByRole("button", { name: "Show pull request #2" }).waitFor();
    await studio.getByRole("button", { name: "Branch side, show all" }).click();
    await click("Merge other into side");
    await say("Merge in progress");
    await picture("12-merge");
    await click("Stop the merge");
    await click("Really? What you decided is lost");
    await studio.getByText("Merge in progress").waitFor({ state: "detached" });
    assert.ok((await workingFiles(page))["README.md"]!.endsWith("side\n"));
    assert.equal((await state(page)).missions["mission-2"].inReview, true);
  });
}

async function database({ page, check }: FolderCheck): Promise<void> {
  const rowkeeper = await openTool(page, "Rowkeeper");
  const query = async (sql: string) => {
    await rowkeeper.getByLabel("SQL").fill(sql);
    await rowkeeper.getByRole("button", { name: "Run query" }).click();
  };
  await check("A query that never ends is stopped, and the database still works", async () => {
    await watchFrames(page, async () => {
      await query("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n) SELECT max(i) FROM n");
      await rowkeeper.getByRole("alert").waitFor({ timeout: 20_000 });
    });
    await query("SELECT count(*) AS customers FROM customers");
    await rowkeeper.getByRole("cell", { name: "12" }).waitFor();
  });
  await check("A query stays while the player looks at other tables, also after a reload", async () => {
    const box = rowkeeper.getByLabel("SQL");
    const status = rowkeeper.getByRole("status");
    // An example query makes room for the next one.
    await box.fill("");
    await rowkeeper.getByRole("button", { name: "Table accounts" }).click();
    await status.getByText(/^accounts: /).waitFor();
    assert.equal(await box.inputValue(), "SELECT * FROM accounts;");
    await rowkeeper.getByRole("button", { name: "Table customers" }).click();
    await status.getByText("customers: 12 rows").waitFor();
    assert.equal(await box.inputValue(), "SELECT * FROM customers;");

    const own = "SELECT id FROM customers WHERE id < 4";
    await query(own);
    await status.getByText("Your query: 3 rows").waitFor();
    for (const table of ["accounts", "customers"]) {
      await rowkeeper.getByRole("button", { name: `Table ${table}` }).click();
      await status.getByText(new RegExp(`^${table}: `)).waitFor();
      assert.equal(await box.inputValue(), own);
    }
    await page.reload();
    await status.getByText("customers: 12 rows").waitFor({ timeout: 30_000 });
    assert.equal(await box.inputValue(), own);
    await box.press("Control+Enter");
    await status.getByText("Your query: 3 rows").waitFor();
  });
  await check("Data changed in Rowkeeper does not solve the ticket, and can be restored", async () => {
    await query("UPDATE accounts SET closed_on = '2015-11-01' WHERE closed_on IS NULL");
    await rowkeeper.getByText(/^Done\. \d+ rows changed/).waitFor();
    const studio = await openTool(page, "Lanternworks Studio");
    await studio.getByRole("button", { name: "Run tests" }).click();
    await studio.getByRole("status").getByText("Tests failed").waitFor({ timeout: 30_000 });
    await openTool(page, "Rowkeeper");
    await rowkeeper.getByRole("button", { name: "Restore this morning's copy" }).click();
    await rowkeeper.getByRole("button", { name: "Restore", exact: true }).click();
    await query("SELECT count(*) > 0 AS open_accounts FROM accounts WHERE closed_on IS NULL");
    await rowkeeper.getByRole("cell", { name: "1", exact: true }).waitFor();
  });
}

async function terminal({ page, check }: FolderCheck): Promise<void> {
  const rash = await openTool(page, "Rash");
  const input = rash.getByLabel("Command");
  const output = rash.getByRole("log");
  const lineIs = (text: string) => page.waitForFunction((wanted) => document.querySelector<HTMLInputElement>('input[aria-label="Command"]')!.value === wanted, text);
  await check("Tab completes a command and a path in Rash, and lists what is possible", async () => {
    await input.press("Shift+Tab");
    assert.ok(!await input.evaluate((field) => field === document.activeElement), "Shift+Tab does not leave Rash");
    await input.click();
    await page.keyboard.type("ca");
    await page.keyboard.type("t rea");
    await page.keyboard.press("Tab");
    await lineIs("cat README.md ");
    await page.keyboard.press("Enter");
    await output.getByText("cat README.md").waitFor();
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Command");

    await page.keyboard.type("cd sr");
    await page.keyboard.press("Tab");
    await lineIs("cd src/");
    await page.keyboard.type("customerlookup.s");
    await page.keyboard.press("Tab");
    await lineIs("cd src/CustomerLookup.Server/");
    await input.fill("ls src/");
    for (const _ of [1, 2, 3]) {
      await page.keyboard.press("Tab"); // Without waiting, like a person in a hurry.
    }
    await output.getByText(/CustomerLookup\.Core\/ +CustomerLookup\.Pages\/\s+CustomerLookup\.Data\/ +CustomerLookup\.Server\//).first().waitFor();
    await lineIs("ls src/CustomerLookup.");
    assert.ok(await input.evaluate((field: HTMLInputElement) => field === document.activeElement && field.selectionStart === field.value.length));
    await input.fill("");
  });
  const type = async (line: string) => {
    await input.fill(line);
    await input.press("Enter");
  };
  await check("Rash runs the tests, and Studio has the file that it wrote", async () => {
    await type("mule test");
    await output.getByText("1 failed").waitFor({ timeout: BUILD_MS });
    await type("cd database && NOTE=hello && echo $NOTE > note.txt");
    await rash.getByText("~/customer-lookup/database").waitFor();
    assert.equal((await page.evaluate(() => window.game!.services.repository.workingFiles()))["database/note.txt"], "hello\n");
  });
  await check("Rash's text, folder and earlier commands stay after its window closes, and after a reload", async () => {
    await rash.getByRole("button", { name: "Close Rash" }).click();
    await output.waitFor({ state: "detached" });
    await openTool(page, "Rash");
    await output.getByText("1 failed").waitFor();
    await type("echo $NOTE again");
    await output.getByText("hello again").waitFor();

    const before = await output.innerText();
    await page.reload();
    await output.getByText("hello again").waitFor({ timeout: 30_000 });
    assert.equal(await output.innerText(), before);
    assert.ok(await output.locator("pre").last().evaluate((last) => last.getBoundingClientRect().bottom <= innerHeight), "The newest text is out of sight");
    await input.press("ArrowUp");
    assert.equal(await input.inputValue(), "echo $NOTE again");
    await type("ls");
    await output.locator("pre").last().getByText("note.txt").waitFor();
  });
  await check("clear empties Rash's window for good, and the arrow keys still know the commands", async () => {
    await type("clear");
    await page.waitForFunction(() => document.querySelectorAll('[aria-label="Terminal output"] pre').length === 0);
    await page.reload();
    await input.waitFor({ timeout: 30_000 });
    assert.equal(await output.locator("pre").count(), 0);
    await input.press("ArrowUp");
    assert.equal(await input.inputValue(), "clear");
  });
}

/** The menus of a right-click in Studio and Rash, and one test that runs alone (PC-10). */
async function menus({ page, check }: FolderCheck): Promise<void> {
  const TESTS = BANK.customerPageTests;
  const RIGHT = { button: "right" } as const;
  const studio = await openFile(page, TESTS);
  const menu = page.getByRole("menu");
  const labels = async () => (await menu.locator("button > span").allInnerTexts()).slice(0, -1); // Without the browser's own menu.
  const choose = async (at: Locator, ...names: string[]) => {
    await at.click(RIGHT);
    for (const name of names) {
      await menu.getByRole("menuitem", { name, exact: true }).click();
    }
    await menu.waitFor({ state: "detached" });
  };
  /** In the menu of the code editor. */
  const chooseInCode = async (text: string, name: string) => {
    await studio.locator(".view-line").filter({ hasText: text }).first().click(RIGHT);
    const chosen = page.locator(".monaco-menu").getByText(name, { exact: true });
    await chosen.hover();
    await page.waitForTimeout(300); // A new menu ignores a click that comes at once.
    await chosen.click();
  };
  const row = (name: string) => studio.getByRole("tabpanel").getByRole("listitem").filter({ hasText: name });
  const outcome = (text: string | RegExp) => studio.getByText(text).waitFor({ timeout: 60_000 });

  await check("A right-click in a test runs only that test, and the results say so", async () => {
    await page.evaluate(() => {
      const builds: GameEvent[] = [];
      Object.assign(window, { builds });
      window.game!.listen((event) => event.type === "code/built" && builds.push(event));
    });
    await chooseInCode("ClosedAccountShowsItsClosingDate", "Run This Test");
    await outcome("Only 1 test ran, and it passed");
    await outcome(/^Only CustomerPageTests\.ClosedAccountShowsItsClosingDate ran\. \d+ other tests did not run/);
    assert.deepEqual(await row("CustomerPageTests").count(), 1);
    const lastBuild = () => page.evaluate(() => (window as unknown as { builds: GameEvent[] }).builds.at(-1));
    assert.deepEqual(await lastBuild(), { type: "code/built", outcome: "passed", unchanged: true, partial: true });

    await chooseInCode("public class CustomerPageTests", "Run All Tests in This Class");
    await outcome("Only 2 tests ran, and 1 of them failed");
    await choose(row("OpenAccountShowsOpen"), "Run this test");
    await outcome("Only 1 test ran, and it failed");
    await studio.getByRole("button", { name: "Run all tests" }).click();
    await outcome("Tests failed");
    assert.equal(await studio.getByText(/did not run/).count(), 0);
    assert.deepEqual(await lastBuild(), { type: "code/built", outcome: "tests failed", unchanged: true });
  });
  await check("Outside of a test, the menu of the code does not offer to run one", async () => {
    for (const [text, offered] of [["private readonly AccountRepository", 1], ["using System.Linq", 0]] as const) {
      await studio.locator(".view-line").filter({ hasText: text }).first().click(RIGHT);
      await page.locator(".monaco-menu").getByText("Paste", { exact: true }).waitFor();
      assert.equal(await page.locator(".monaco-menu").getByText("Run This Test").count(), 0);
      assert.equal(await page.locator(".monaco-menu").getByText("Run All Tests in This Class").count(), offered);
      await page.keyboard.press("Escape");
    }
  });
  await check("The code editor's menu also leads to the browser's own menu, and explains a refused clipboard", async () => {
    await chooseInCode("using System.Linq", "Paste");
    await page.getByText(/Ctrl\+V works/).waitFor();
    await chooseInCode("using System.Linq", "Browser's Own Menu");
    await page.getByText("Right-click once more for your browser's own menu.").waitFor();
    await studio.locator(".view-line").first().click(RIGHT);
    await page.waitForTimeout(200);
    assert.equal(await page.locator(".monaco-menu").count(), 0);
  });
  await check("The code editor's menu closes when the game stops, and when the player looks away", async () => {
    for (const [away, back] of [
      [{ type: "clock/paused" }, { type: "clock/resumed" }],
      [{ type: "player/looked-at", view: "room" }, { type: "player/looked-at", view: "monitor" }],
    ] as const) {
      await studio.locator(".view-line").filter({ hasText: "using System.Linq" }).first().click(RIGHT);
      await page.locator(".monaco-menu").first().waitFor();
      await send(page, away);
      await page.locator(".monaco-menu").first().waitFor({ state: "detached", timeout: 3000 });
      await send(page, back);
      await studio.locator(".view-line").first().waitFor();
      assert.equal(await page.locator(".monaco-menu").count(), 0);
    }
  });
  await check("Files, tabs and folders in Studio have menus", async () => {
    const files = studio.getByRole("navigation", { name: "Files" });
    const tab = (name: string) => studio.getByRole("tab", { name, exact: true });
    await openFile(page, FILE);
    await seeFile(studio, BANK.program);
    await choose(files.getByTitle(BANK.program, { exact: true }), "Open");
    await tab("Program.cs").waitFor();
    await choose(tab("CustomerPageTests.cs"), "Close");
    await tab("CustomerPageTests.cs").waitFor({ state: "detached" });
    await choose(tab("AccountRow.cs"), "Close the others");
    await tab("Program.cs").waitFor({ state: "detached" });
    assert.ok(await tab("AccountRow.cs").isVisible());
    await tab("AccountRow.cs").click(RIGHT);
    assert.deepEqual(await labels(), ["Close", "Close the others", "Close all", "Show in Files", "Copy the path"]);
    await page.keyboard.press("Escape");
    await choose(files.getByTitle(TESTS, { exact: true }), "Run the tests in this file");
    await outcome("Only 2 tests ran, and 1 of them failed");
    await choose(files.getByTitle(TESTS, { exact: true }), "Show in Files");
    const window = page.getByRole("region", { name: "Files", exact: true });
    await window.getByRole("button", { name: "CustomerPageTests.cs", exact: true }).waitFor();
    await window.getByRole("button", { name: "Close Files" }).click();
  });
  await check("Git can undo a file from its menu, after a question", async () => {
    await replaceFile(page, FILE, "// Nothing\n");
    await studio.getByRole("tab", { name: "Git" }).click();
    const change = studio.getByRole("button", { name: `Show the changes in ${FILE}` });
    await choose(change, "Undo all changes", "Keep");
    assert.equal(await change.count(), 1);
    await choose(change, "Undo all changes", "Undo");
    await change.waitFor({ state: "detached" });
    await studio.getByRole("tab", { name: "Files" }).click();
  });
  await check("Open in Rash goes to the folder with a command that the player can read", async () => {
    await choose(studio.getByRole("navigation", { name: "Files" }).getByTitle("tests/CustomerLookup.Tests", { exact: true }), "Open in Rash");
    const rash = page.getByRole("region", { name: "Rash", exact: true });
    await rash.getByText("cd ~/customer-lookup/tests/CustomerLookup.Tests").waitFor();
    await rash.getByLabel("Command").fill("ls");
    await page.keyboard.press("Enter");
    const output = rash.getByRole("log", { name: "Terminal output" });
    await output.locator("pre").last().getByText("CustomerPageTests.cs").waitFor();
    await output.click(RIGHT);
    assert.deepEqual(await labels(), ["Copy", "Paste", "Clear the window"]);
    await page.keyboard.press("Escape");
  });
}

const run: RunFolderCheck = async (first) => {
  /** Every group is a visitor of its own, with a new game. */
  const asNewVisitor = async (name: string, group: (check: FolderCheck) => Promise<void>, old = false) => {
    const { page, problems } = await first.site.visit();
    page.setDefaultTimeout(15_000);
    try {
      await page.goto(first.site.url);
      await waitForGame(page);
      if (old) {
        await page.waitForFunction(() => window.game!.getState().computer.deployed, undefined, { timeout: 60_000 });
        await makeOldDay(page);
      }
      await startWork(page);
      await send(page, { type: "player/moved-to", place: "desk" });
      if ((await state(page)).missions["mission-1"].status === "waiting") {
        await send(page, { type: "mission/started", mission: "mission-1" });
      }
      await page.waitForFunction(() => window.game!.getState().computer.deployed, undefined, { timeout: 60_000 });
      await group({ ...first, page });
    } catch (error) {
      await first.check(`${name}: stopped early`, () => { throw error; });
    }
    await first.check(`${name}: no errors on the page`, () => assert.deepEqual(problems, []));
    await page.context().close();
  };
  // Not all at once: every visitor starts a C# compiler of its own.
  await Promise.all([
    asNewVisitor("Wrong answers", wrongAnswers).then(() => asNewVisitor("Suggestions", completion)),
    asNewVisitor("Solution", solution).then(() => asNewVisitor("Rash", terminal)),
    asNewVisitor("Endless loops", endlessLoops).then(() => asNewVisitor("Database", database)),
    asNewVisitor("Coworkers", coworkers, true).then(() => asNewVisitor("Pause", pause)).then(() => asNewVisitor("Menus", menus)),
    asNewVisitor("Branches", branches),
  ]);
};

export default run;
