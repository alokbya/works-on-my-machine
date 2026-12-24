import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { reactFrame, securityPolicy } from "./tooling/vite-plugins.ts";

export default defineConfig({
  // Relative addresses, so the website works in any folder of any host.
  base: "./",
  plugins: [react(), securityPolicy(), reactFrame(import.meta.dirname)],
  // A path that does not exist is an error, as on a plain web host.
  appType: "mpa",
  worker: { format: "es" },
  // SQLite finds its .wasm file next to its script, so the development server must not move the script.
  optimizeDeps: { exclude: ["@sqlite.org/sqlite-wasm"] },
  // Some tests simulate a whole day or a long flight. The usual 5 seconds are too short when every check runs at once.
  test: { include: ["src/**/*.test.{ts,tsx}", "checks/**/*.test.ts"], testTimeout: 30_000 },
});
