import "./style.css";
import { createRoot } from "react-dom/client";
import { createBrowserStorage } from "../core/browser-storage.ts";
import { runClock } from "../core/clock.ts";
import { loadCoworkerRequests, loadMissions } from "../core/content.ts";
import { createGame } from "../core/game.ts";
import { cosmetics, newDesk, type Preferences } from "../shared/desk.ts";
import { prepareDay, keepSaved } from "../core/save.ts";
import { waitForOtherTabs } from "../core/single-tab.ts";
import { chooseCrash } from "../core/todays-crash.ts";
import { chooseCoworkerRequests, chooseMissions, withToday } from "../core/todays-missions.ts";
import { GameContext } from "../shared/hooks.ts";
import { FIRST_MISSIONS, type MissionId } from "../shared/missions.ts";
import type { Game } from "../shared/parts.ts";
import type { GameState } from "../shared/state.ts";
import type { StoryMinutes } from "../shared/time.ts";
import { parts } from "./parts.ts";
import { NEW_DAY_QUESTION, Shell } from "./Shell.tsx";

declare global {
  interface Window {
    /** Only in development and in the folders' browser checks: `game.send({ type: "mission/started", mission: "mission-1" })`. */
    game?: Game;
    /** Only in the build for the checks: the tickets of a new day. Left out, a new day there always has the first three. */
    todaysMissions?: readonly MissionId[] | "by chance";
    /** Also only there: when the computer of a new day crashes at the earliest (PC-6). Left out, it does not. */
    todaysCrash?: StoryMinutes;
    /** Also only there: the coworkers' pull requests of a new day (PC-14). Left out, there are none. */
    todaysCoworkerRequests?: readonly string[];
  }
}

const root = createRoot(document.getElementById("root")!);
const storage = createBrowserStorage();

/** `yesterday` is left out for a save that nobody can read. */
async function startNewDay(yesterday?: GameState): Promise<void> {
  const played = await storage.loadPlayed();
  await storage.startOver(yesterday ? withToday(played, yesterday) : played);
  location.reload();
}

/** Undefined for a new game, or if this browser keeps no data for websites. */
async function loadSave(): Promise<unknown> {
  try {
    return await storage.load();
  } catch (error) {
    console.warn("The browser did not open its storage.", error);
    return undefined;
  }
}

async function chooseToday(missions: Game["missions"]): Promise<readonly MissionId[]> {
  if (import.meta.env.MODE === "check" && window.todaysMissions !== "by chance") {
    return window.todaysMissions ?? FIRST_MISSIONS;
  }
  // Without storage, every day is the first one.
  return chooseMissions(missions, await storage.loadPlayed().catch(() => ({})));
}

async function chooseToReview(requests: Game["coworkerRequests"]): Promise<readonly string[]> {
  return import.meta.env.MODE === "check" ? window.todaysCoworkerRequests ?? []
    : chooseCoworkerRequests(requests, await storage.loadPlayed().catch(() => ({})));
}

async function start(): Promise<void> {
  root.render(<p>Loading…</p>);
  await waitForOtherTabs(() => {
    root.render(<p role="status">The game is open in another tab. Close that tab to play here.</p>);
  });

  const original = await loadSave();
  const stored = prepareDay(original, parts);
  if (original !== undefined && !stored) {
    root.render(
      <main>
        <p role="alert">Your saved day comes from a different version of the game, and this version cannot open it.</p>
        <button type="button" onClick={() => startNewDay()}>Delete it and start a new day</button>
      </main>,
    );
    return;
  }

  if (stored && stored !== original) {
    try {
      await storage.upgrade(original, stored);
    } catch {
      root.render(<main><p role="alert">Your original day is still saved. Free some browser storage to keep your progress.</p>
        <button onClick={() => location.reload()}>Retry</button></main>);
      return;
    }
  }
  const missions = await loadMissions();
  const today = stored === undefined ? await chooseToday(missions) : undefined;
  const crashAt = stored !== undefined ? undefined : import.meta.env.MODE === "check" ? window.todaysCrash : chooseCrash();
  const coworkerRequests = loadCoworkerRequests();
  const toReview = stored === undefined ? await chooseToReview(coworkerRequests) : undefined;
  const key = "works-on-my-machine/look/v1";
  let look: Preferences | undefined;
  try {
    const raw = localStorage.getItem(key);
    if (raw) look = cosmetics(JSON.parse(raw));
  } catch { /* Preferences are optional. */ }
  const returning = Object.keys(await storage.loadPlayed().catch(() => ({}))).length > 0;
  const game = createGame({ parts, missions, today, crashAt, coworkerRequests, toReview, save: stored, desk: newDesk(look, returning) });
  game.listen(event => {
    if (event.type !== "story/signature-created" && !(event.type === "desk/acted" &&
        ["forget", "decorate"].includes(event.action.type))) return;
    const { desk } = game.getState();
    try {
      if (desk.remember) localStorage.setItem(key, JSON.stringify(cosmetics(desk)));
      else localStorage.removeItem(key);
    } catch { /* Game saves still use IndexedDB. */ }
  });
  if (import.meta.env.MODE !== "production") {
    window.game = game;
  }
  const access = { game, parts, ownData: game.ownData };
  const render = (saved: boolean) => root.render(
    <GameContext value={access}>
      <Shell
        saved={saved}
        onNewDay={() => void saving.stop().then(() => startNewDay(game.getState()))}
      />
    </GameContext>,
  );
  const saving = keepSaved(game, storage, render);
  render(true);
  saving.saveNow(); // The parts may have sent events while they started.
  runClock(game);
  // Browsers also report this when the page closes or reloads.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      saving.saveNow();
    }
  });
}

start().catch((error: unknown) => {
  console.error(error);
  root.render(
    <main>
      <p role="alert">The game could not start. Reload the page to try again.</p>
      <button type="button" onClick={() => confirm(NEW_DAY_QUESTION) && void startNewDay()}>Start a new day</button>
    </main>,
  );
});
