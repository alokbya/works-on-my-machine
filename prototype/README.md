# Prototype (step 1)

A bare web page that compiles C# 6, runs tests, reads SQLite from C# and stops endless loops, all inside the browser. It is not the game. The results and decisions are in [FINDINGS.md](FINDINGS.md).

You need the .NET 10 SDK, Node 22 and Chrome. No .NET workload is needed.

```
npm install
npm run build      builds the static website into dist/
npm start          serves it at http://127.0.0.1:5173
npm run check      drives the page in Chrome and checks all of step 1 (about 15 seconds)
npm run measure    prints the sizes and times that FINDINGS.md quotes (about 1 minute)
```

`node build.mjs --web-only` copies the page again without running the .NET build. `PROTOTYPE_BROWSER=msedge` runs the check in Edge.

```
page.js ── compiler-client.js ──► compiler-worker.js ──► CompilerHost (C#, Roslyn) ──► player's code and tests
   │                                     ▲                                                     │
   └── SQLite: the real database ── copy of the database ◄──────────── BankDatabase.Query ─────┘
```

| Folder or file | What it holds |
|---|---|
| `compiler/` | Our wrapper around Roslyn: compile, run tests, line numbers in crashes |
| `bank-support/` | What the bank's code compiles against: `[Test]`, `Assert`, `BankDatabase`, `Row` |
| `web/` | The page, the worker, the test data (`seed.sql`) and the mission code (`missions.js`) |
| `check/` | The automated check, the measurements and the wasmsharp comparison |
