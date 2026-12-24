// Runs the ready-made @wasmsharp/core package in the same browser, for the comparison in FINDINGS.md.
//   node check/compare-wasmsharp.mjs
// It installs the package and a bundler in a temporary folder, because the prototype itself does not use them.
// The package's own worker loads a script from unpkg.com, so this script uses the package's parts in its own worker.

import { execSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { compressFolder } from "../compress.mjs";
import { serve } from "../serve.mjs";
import { launchBrowser } from "./browser.mjs";

const folder = join(tmpdir(), "womm-wasmsharp-0.10.2");
const site = join(folder, "site");
if (!existsSync(join(folder, "node_modules"))) {
  mkdirSync(folder, { recursive: true });
  execSync("npm install --no-fund --no-audit @wasmsharp/core@0.10.2 esbuild@0.25.9", { cwd: folder, stdio: "inherit" });
}

const mission1 = (body) => `using System;
var open = new Account();
Console.WriteLine(CustomerPage.ClosingDate(open));
public class Account { public DateTime? ClosedOn { get; set; } }
public static class CustomerPage
{
    public static string ClosingDate(Account account)
    {
        ${body}
    }
}`;
const programs = {
  fix: mission1(`return account.ClosedOn?.ToString("MMM d, yyyy") ?? "Open";`),
  crash: mission1(`return account.ClosedOn.Value.ToString("MMM d, yyyy");`),
  newerLanguage: mission1(`return account.ClosedOn is not null ? "closed" : "Open";`),
  compileError: mission1("return orders;"),
};

writeFileSync(join(folder, "worker.js"), `
import { initializeWasmSharpModule } from "./node_modules/@wasmsharp/core/initializeWasmSharpModule.js";
import { Compilation } from "./node_modules/@wasmsharp/core/Compilation.js";
const programs = ${JSON.stringify(programs)};
try {
  const interop = await initializeWasmSharpModule({ assembliesUrl: self.location.href });
  const loaded = performance.now();
  const results = {};
  const compilation = Compilation.create(programs.fix, interop);
  for (const name of ["fix", "crash", "newerLanguage", "compileError", "fix"]) {
    const started = performance.now();
    await compilation.recompileAsync(programs[name]);
    results[name in results ? name + " again" : name] = { ...await compilation.run(), milliseconds: performance.now() - started };
  }
  // Some files are requested twice, so count each address once.
  const files = [...new Map(performance.getEntriesByType("resource").map((file) => [file.name, file])).values()];
  postMessage({ loaded, results, files: files.length, compressed: files.reduce((sum, file) => sum + file.encodedBodySize, 0) });
} catch (error) {
  postMessage({ error: String(error?.stack ?? error) });
}
`);
const { build } = await import(pathToFileURL(join(folder, "node_modules", "esbuild", "lib", "main.js")).href);
await build({
  entryPoints: [join(folder, "worker.js")],
  outdir: site,
  bundle: true,
  format: "esm",
  external: ["module", "process", "fs", "url", "path", "crypto", "node:*"],
  loader: { ".dll": "file", ".wasm": "file", ".dat": "file" },
  logLevel: "error",
});
writeFileSync(join(site, "index.html"), `<!doctype html><script>
  new Worker("worker.js", { type: "module" }).onmessage = ({ data }) => { window.answer = data; };
</script>`);
await compressFolder(site);

const server = await serve({ root: site });
const browser = await launchBrowser();
const page = await browser.newPage();
await page.goto(server.url);
await page.waitForFunction(() => window.answer, undefined, { timeout: 30_000 });
console.log(JSON.stringify(await page.evaluate(() => window.answer), null, 2));
await browser.close();
server.close();
