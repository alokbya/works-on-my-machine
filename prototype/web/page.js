import { CompilerClient } from "./compiler-client.js";
import { loadSqlite } from "./database.js";
import { measureDownloads } from "./downloads.js";
import { filesFor, missions } from "./missions.js";

const element = (id) => document.getElementById(id);
const megabytes = (bytes) => `${(bytes / 1e6).toFixed(2)} MB`;
const milliseconds = (value) => `${Math.round(value)} ms`;

let files = {};

// The clock shows whether the page itself ever freezes.
let lastTick = performance.now();
let longestFreeze = 0;
setInterval(() => {
  const now = performance.now();
  longestFreeze = Math.max(longestFreeze, now - lastTick - 50);
  lastTick = now;
  element("clock").textContent = (now / 1000).toFixed(1);
  element("freeze").textContent = Math.round(longestFreeze);
}, 50);

function fillSelect(select, entries) {
  select.replaceChildren(...entries.map(([value, label]) => new Option(label, value)));
}

function showFile() {
  element("code").value = files[element("file").value];
}

function showVersion() {
  files = filesFor(element("mission").value, element("version").value);
  fillSelect(element("file"), Object.keys(files).map((name) => [name, name]));
  element("file").value = missions[element("mission").value].playerFile;
  showFile();
}

function showMission() {
  const { versions } = missions[element("mission").value];
  fillSelect(element("version"), Object.entries(versions).map(([id, version]) => [id, version.label]));
  showVersion();
}

function showStartup({ error, milestones, downloads, total }) {
  if (error) {
    element("status").textContent = `failed: ${error.message}`;
    return;
  }
  // The page and the worker share some files. Count each file's size once, and add up what was really transferred.
  const byUrl = new Map();
  for (const { url, compressed, transferred } of [...measureDownloads(), ...downloads]) {
    const known = byUrl.get(url) ?? { compressed: 0, transferred: 0 };
    byUrl.set(url, {
      compressed: Math.max(known.compressed, compressed),
      transferred: known.transferred + transferred,
    });
  }
  const sum = (key) => [...byUrl.values()].reduce((sumSoFar, file) => sumSoFar + file[key], 0);

  const rows = [
    ["Compressed size of all files", megabytes(sum("compressed"))],
    ["Downloaded this time (the rest came from the browser's cache)", megabytes(sum("transferred"))],
    [".NET and SQLite loaded", milliseconds(milestones.runtime)],
    ["Compiler loaded", milliseconds(milestones.compiler)],
    ["Ready, after one warm-up build", milliseconds(total)],
  ];
  element("startup").replaceChildren(...rows.map(([name, value]) => {
    const row = document.createElement("tr");
    const heading = document.createElement("th");
    const cell = document.createElement("td");
    heading.textContent = name;
    cell.textContent = value;
    row.append(heading, cell);
    return row;
  }));
  element("startup").dataset.json = JSON.stringify({
    compressed: sum("compressed"),
    transferred: sum("transferred"),
    runtime: milestones.runtime,
    compiler: milestones.compiler,
    ready: total,
  });
  element("status").textContent = "ready";
}

function describe({ outcome, compiled, tested, reason, milliseconds: total }) {
  const lines = [];
  for (const { file, line, column, severity, code, message } of compiled?.diagnostics ?? []) {
    lines.push(`${file}(${line},${column}): ${severity} ${code}: ${message}`);
  }
  for (const { name, passed, exception, message, stackTrace, output } of tested?.tests ?? []) {
    lines.push(`${passed ? "PASS" : "FAIL"} ${name}`);
    if (!passed) {
      lines.push(`     ${exception}: ${message}`, ...(stackTrace ?? "").split("\n").map((line) => `     ${line.trim()}`));
    }
    if (output) {
      lines.push(`     printed: ${output}`);
    }
  }
  if (reason) {
    lines.push(reason, "The background worker was stopped. A new one is starting.");
  }
  const parts = [
    compiled && `compile ${milliseconds(compiled.milliseconds)}`,
    tested && `tests ${milliseconds(tested.milliseconds)}`,
    `total ${milliseconds(total)}`,
  ];
  return { heading: `${outcome} (${parts.filter(Boolean).join(", ")})`, text: lines.join("\n") };
}

element("mission").addEventListener("change", showMission);
element("version").addEventListener("change", showVersion);
element("file").addEventListener("change", showFile);
element("code").addEventListener("input", () => {
  files[element("file").value] = element("code").value;
});

fillSelect(element("mission"), Object.entries(missions).map(([id, mission]) => [id, mission.label]));
showMission();

// The compiler starts first and in the background, as it will during the bike ride.
const compiler = new CompilerClient({ onStarted: showStartup });
const [sqlite, seed] = await Promise.all([loadSqlite(), fetch("./seed.sql").then((response) => response.text())]);
const database = sqlite.create(seed);

element("build").addEventListener("click", async () => {
  element("build").disabled = true;
  element("outcome").textContent = "building…";
  element("messages").textContent = "";
  delete element("outcome").dataset.json;
  const result = await compiler.build(files, sqlite.toBytes(database));
  if (result.outcome === "stopped") {
    element("status").textContent = "restarting";
  }
  const { heading, text } = describe(result);
  element("outcome").textContent = heading;
  element("messages").textContent = text;
  element("outcome").dataset.json = JSON.stringify(result);
  element("build").disabled = false;
});

element("run-sql").addEventListener("click", () => {
  try {
    const { columns, rows } = sqlite.query(database, element("sql").value);
    element("rows").textContent = columns.length === 0
      ? "Done."
      : [columns, ...rows].map((row) => row.map((cell) => cell ?? "NULL").join(" | ")).join("\n");
  } catch (error) {
    element("rows").textContent = error.message;
  }
});

element("build").disabled = false;
element("run-sql").disabled = false;
