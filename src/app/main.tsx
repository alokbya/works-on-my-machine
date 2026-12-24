import "./style.css";
import { createRoot } from "react-dom/client";
import { createBrowserStorage } from "../core/browser-storage.ts";
import { runClock } from "../core/clock.ts";
import { loadMissions } from "../core/content.ts";
import { createGame } from "../core/game.ts";
import { canOpen, keepSaved } from "../core/save.ts";
import { waitForOtherTabs } from "../core/single-tab.ts";
import { GameContext } from "../shared/hooks.ts";
import type { Game } from "../shared/parts.ts";
import { parts } from "./parts.ts";
import { NEW_DAY_QUESTION, Shell } from "./Shell.tsx";

declare global {
  interface Window {
    /** Only in development and in the folders' browser checks: `game.send({ type: "mission/started", mission: "mission-1" })`. */
    game?: Game;
  }
}

const root = createRoot(document.getElementById("root")!);
const storage = createBrowserStorage();

async function startNewDay(): Promise<void> {
  await storage.clear();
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

async function start(): Promise<void> {
  root.render(<p>Loading…</p>);
  await waitForOtherTabs(() => {
    root.render(<p role="status">The game is open in another tab. Close that tab to play here.</p>);
  });

  const stored = await loadSave();
  if (stored !== undefined && !canOpen(stored, parts)) {
    root.render(
      <main>
        <p role="alert">Your saved day comes from a different version of the game, and this version cannot open it.</p>
        <button type="button" onClick={startNewDay}>Delete it and start a new day</button>
      </main>,
    );
    return;
  }

  const game = createGame({ parts, missions: await loadMissions(), save: stored });
  if (import.meta.env.MODE !== "production") {
    window.game = game;
  }
  const access = { game, parts, ownData: game.ownData };
  const render = (saved: boolean) => root.render(
    <GameContext value={access}>
      <Shell
        saved={saved}
        onNewDay={() => void saving.stop().then(startNewDay)}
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
