// Uses the web and the notebook as a player does. See checks/folder-browser.ts.

import assert from "node:assert/strict";
import type { RunFolderCheck } from "../../checks/folder-browser.ts";
import { send, state, waitForGame } from "../../checks/window-game.ts";

const run: RunFolderCheck = async ({ page, check }) => {
  const web = page.getByTestId("web-page");
  const address = async () => (await state(page)).computer.browserAddress;
  const open = (next: string) => send(page, { type: "browser/navigated", address: next });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);

  await check("A start page that arrives late does not take the cursor out of the address bar", async () => {
    // The game loads the web when the Browser opens for the first time.
    const script = "**/assets/WebPage-*.js";
    let arrive = () => {};
    const slowConnection = new Promise<void>((resolve) => { arrive = resolve; });
    await page.route(script, async (route) => {
      await slowConnection;
      await route.continue();
    });
    await send(page, { type: "computer/tool-opened", tool: "browser" });
    await page.getByLabel("Address").fill("plainsql.example/nothing-in-it");
    arrive();
    await web.getByRole("searchbox").waitFor();
    await page.keyboard.press("Enter");
    await web.getByRole("heading", { name: "When there is nothing in it" }).waitFor();
    await page.unroute(script);
  });

  await check("Lookabout finds the page for a pasted error message (WEB-5)", async () => {
    await open("lookabout.example");
    const searched = page.evaluate(() => new Promise<string>((resolve) => {
      const stop = window.game!.listen((event) => {
        if (event.type === "web/searched") {
          stop();
          resolve(event.query);
        }
      });
    }));
    await web.getByRole("searchbox").fill("InvalidOperationException: Nullable object must have a value.");
    await web.getByRole("searchbox").press("Enter");
    assert.equal(await searched, "InvalidOperationException: Nullable object must have a value.");
    await web.getByRole("link", { name: "Nullable object must have a value. A value for what?" }).waitFor();
    assert.match(await address(), /^lookabout\.example\/search\?q=/);
  });

  await check("A result opens the question, with its answers and votes", async () => {
    await web.getByRole("link", { name: "Nullable object must have a value. A value for what?" }).click();
    await web.getByRole("heading", { name: "Nullable object must have a value. A value for what?" }).waitFor();
    assert.equal(await address(), "heapunderflow.example/questions/31877");
    assert.match(await web.innerText(), /kettle_black says that this worked/);
  });

  await check("A code block can be copied with its button and with the mouse", async () => {
    const block = web.locator("pre").filter({ hasText: "No visits yet" });
    const code = (await block.textContent())!.trim();
    await block.locator("..").getByRole("button", { name: "Copy" }).click();
    await web.getByRole("button", { name: "Copied" }).waitFor();
    assert.equal((await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r\n", "\n").trim(), code);
    assert.match(code, /^label\.Text = member\.LastVisit\.HasValue\n {4}\? member/);

    await block.locator("code").click({ clickCount: 3 });
    assert.match(await page.evaluate(() => getSelection()!.toString()), /LastVisit|No visits yet/);
  });

  await check("A closed question leads to the question that it is said to repeat (WEB-1)", async () => {
    await open("heapunderflow.example/questions/60452");
    await web.getByText("Closed, because it has been asked before").waitFor();
    await web.getByRole("link", { name: "What is a NullReferenceException, and why do I have one?" }).first().click();
    await page.waitForFunction(() => window.game!.getState().computer.browserAddress === "heapunderflow.example/questions/1042");
  });

  await check("Every website opens, with a design of its own", async () => {
    const hosts = [
      "csharp-handbook.example/nullable-values", "plainsql.example/nothing-in-it", "gitfordeadlines.example/2-the-daily-round",
      "buildmule.example/docs/reading-a-failed-run", "reactfieldguide.example/wiki/tables", "cs.ostler.example/~rquill/cs214/lecture-9",
      "gordscodeattic.example", "semicolonsandsourdough.example", "northwharf-consulting.example/careers", "rowsandregrets.example",
      "frontendweather.example", "nullterminated.example", "tricountypigeons.example", "dalessandwiches.example", "clackforum.example",
      "hollowcreektrail.example", "vernsweather.example", "bracketeer.example", "thecozyladle.example", "clickorama.example",
      "peakchadwick.example", "elevators.dunmorecounty.example", "dunmoreledger.example",
    ];
    const looks = new Set<string>();
    for (const host of hosts) {
      await open(host);
      await page.waitForFunction((name) => {
        const element = document.querySelector("[data-testid=web-page]");
        return element && element.textContent!.length > 60 && window.game!.getState().computer.browserAddress === name;
      }, host);
      looks.add(await web.evaluate((element) => element.firstElementChild!.className));
    }
    assert.equal(looks.size, hosts.length);
  });

  await check("The bank's network blocks every website that the game does not have (PC-7)", async () => {
    for (const address of ["google.com", "nobody-lives-here.example/a-page", "maps.somewhere.org:8080/find?q=lunch near me"]) {
      await open(address);
      await web.getByRole("heading", { name: "This website is not available on the work network" }).waitFor();
      await web.getByText(address, { exact: true }).waitFor();
      await web.getByText("Everything else", { exact: true }).waitFor();
    }
    await web.getByRole("button", { name: "Go to Lookabout" }).click();
    await web.getByRole("searchbox").waitFor();
  });

  await check("A page that is gone and text that is no address say so", async () => {
    await open("heapunderflow.example/questions/99999999");
    assert.ok(((await web.textContent()) ?? "").length > 40);
    await open("null date c#");
    await web.getByRole("button", { name: "Look for" }).click();
    await web.getByRole("searchbox").waitFor();
    assert.equal(await web.getByRole("searchbox").inputValue(), "null date c#");
  });

  await check("A search without results is honest and helps with a typing mistake", async () => {
    await web.getByRole("searchbox").fill("xylophone repair");
    await web.getByRole("searchbox").press("Enter");
    await web.getByRole("heading", { name: "Nothing found for “xylophone repair”" }).waitFor();
    assert.equal(await web.locator("main ol").count(), 0);
    await web.getByRole("searchbox").fill("git conflct");
    await web.getByRole("searchbox").press("Enter");
    await web.getByRole("link", { name: "git conflict" }).click();
    await web.getByRole("link", { name: /Both of you were right/ }).waitFor();
  });

  const book = page.getByRole("dialog", { name: "Training notebook" });
  await check("The notebook turns its pages with the buttons, the tabs and the keyboard (OFF-7)", async () => {
    await send(page, { type: "computer/tool-closed" }, { type: "player/picked-up", item: "notebook" });
    await book.getByRole("heading", { name: "Training notes" }).waitFor();
    await book.getByRole("button", { name: "Next page" }).click();
    await book.getByRole("heading", { name: "The test site" }).waitFor();
    await page.keyboard.press("ArrowRight");
    await book.getByRole("heading", { name: "Rowkeeper" }).waitFor();
    await page.keyboard.press("KeyA");
    await book.getByRole("heading", { name: "The test site" }).waitFor();
    await page.keyboard.press("KeyD");
    await book.getByRole("heading", { name: "Rowkeeper" }).waitFor();
    await book.getByRole("button", { name: "Deskside" }).click();
    await book.getByRole("heading", { name: "Deskside" }).waitFor();
    await page.waitForFunction(() => !document.querySelector("[role=dialog] [aria-hidden=true][data-direction]"));
  });

  await check("No page of the notebook has more text than fits", async () => {
    await page.keyboard.press("Home");
    for (let spread = 0; spread < 9; spread++) {
      await page.waitForFunction(() => !document.querySelector("[role=dialog] [aria-hidden=true][data-direction]"));
      const tooLong = await book.locator("article").evaluateAll((pages) => pages.filter((side) => side.scrollHeight > side.clientHeight + 1).map((side) => side.querySelector("h2")!.textContent));
      assert.deepEqual(tooLong, []);
      await page.keyboard.press("ArrowRight");
    }
    await book.getByRole("heading", { name: "Other useful things" }).waitFor();
  });

  await check("The notebook stays still while the game is paused, and Escape puts it away", async () => {
    await send(page, { type: "clock/paused" });
    await page.keyboard.press("Home");
    await book.getByRole("heading", { name: "Other useful things" }).waitFor();
    await send(page, { type: "clock/resumed" });
    await page.keyboard.press("Escape");
    await book.waitFor({ state: "detached" });
    assert.equal((await state(page)).player.holding, null);
  });

  // Until the real Browser window is there, nothing gives the page a definite height, and then it cannot scroll.
  const giveHeight = () => web.evaluate((element) => { element.parentElement!.style.height = "400px"; element.style.height = "400px"; });

  await check("After a reload, the web and the notebook are where the player left them", async () => {
    await send(page, { type: "player/moved-to", place: "desk" }, { type: "computer/tool-opened", tool: "browser" });
    await open("heapunderflow.example/questions/31877");
    await giveHeight();
    await web.evaluate((element) => { element.scrollTop = 300; });
    await page.waitForTimeout(1500); // Longer than the game waits before it saves.
    await page.reload();
    await waitForGame(page);
    await web.getByRole("heading", { name: "Nullable object must have a value. A value for what?" }).waitFor();
    await giveHeight();
    await open("plainsql.example/nothing-in-it");
    await web.getByRole("heading", { name: "When there is nothing in it" }).waitFor();
    assert.equal(await web.evaluate((element) => element.scrollTop), 0);
    await open("heapunderflow.example/questions/31877");
    await page.waitForFunction(() => document.querySelector("[data-testid=web-page]")!.scrollTop === 300);
    await send(page, { type: "computer/tool-closed" }, { type: "player/picked-up", item: "notebook" });
    await book.getByRole("heading", { name: "Other useful things" }).waitFor();
  });
};

export default run;
