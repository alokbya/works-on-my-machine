// Builds the bare page that check.ts and measure.ts open: the game's compilers and database, without the game.

import { join } from "node:path";
import { build } from "vite";
import { reactFrame, securityPolicy } from "../../tooling/vite-plugins.ts";
import { projectFolder } from "../files.ts";

/** Returns the folder with the built page. */
export async function buildPage(): Promise<string> {
  const outDir = join(projectFolder, "dist-checks/compiler");
  await build({
    configFile: false,
    root: import.meta.dirname,
    publicDir: join(projectFolder, "public"),
    base: "./",
    logLevel: "error",
    plugins: [securityPolicy(), reactFrame(projectFolder)],
    worker: { format: "es" },
    build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 20_000 },
  });
  return outDir;
}
