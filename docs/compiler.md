# How the C# compiler works

The game compiles and runs real C# inside the browser. The code is in `src/developer-tools`, because only that folder uses it directly. Every other folder sees `CSharpCompiler` in [src/shared/computer.ts](../src/shared/computer.ts).

```
Studio, Build Mule, test site ──► csharp/client.ts ──► csharp/worker.ts ──► compiler/host (C#, Roslyn) ──► the bank's code
                                                                                                                │
                                     database/ (SQLite) ── copy of the database ◄── BankDatabase.Query ─────────┘
```

| Folder in `src/developer-tools` | What it holds |
|---|---|
| `compiler/host` | Our wrapper around Roslyn: compile, run tests, open a page, line numbers in crashes |
| `compiler/bank-support` | What the bank's code compiles against: `[Test]`, `Assert`, `BankDatabase`, `Row`, `[Route]`, `Page` |
| `compiler/build.ts` | Builds both into `public/compiler/`, which is not in Git |
| `csharp/` | The background worker, and the page's side of it |

## Build

Before the first start, install the [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0). Then two commands start the game on a fresh clone, and the second one says what is missing if there is no SDK:

```
npm install
npm run dev
```

`npm run dev`, `npm run build` and `npm run check` build the compiler first. The build takes well under a minute and only runs again when a C# file or `build.ts` has changed. It needs the .NET 10 SDK and no workload. Vite copies `public/compiler/` without changing it, because .NET finds its files by their names.

The build copies the C# files to a short temporary folder first, because long folder names pass Windows' limit of 260 characters.

## Calls

| Call | What it does |
|---|---|
| `start()` | Downloads the compiler. Developer tools starts it when the game loads, so it is ready after the commute (DAY-2) |
| `build(files, database)` | Compiles the files and runs their tests |
| `openPage(files, database, path)` | Runs the bank's app for one page, such as `/customers/2` |
| `check(files)` | Compiles without running anything. Only Developer tools uses it, for errors while the player types |
| `complete(files, file, line, column)` | Names that are valid at the cursor. **Not built yet:** it always answers with an empty list |

- Every call takes all files and a copy of the database. The test site runs an older commit than the code editor, so no call depends on an earlier one.
- Calls wait for each other, because there is one worker. When code runs for more than 3 seconds, the result is `stopped`, and a new worker replaces the old one.
- .NET takes a worker that already has `onmessage` for one of its own threads and then never starts. `worker.ts` sets `dotnetSidecar` to prevent that.

## Adding code completion

[prototype/FINDINGS.md](../prototype/FINDINGS.md) lists two options. Whichever you take:

1. Add a `Complete` export to `compiler/host/CompilerHost.cs`, next to `Check`.
2. Add a request to `csharp/worker.ts`, and call it from `complete` in `csharp/client.ts`.
3. Register a completion provider for `csharp` in `studio/monaco.ts`. Monaco's list of suggestions is already loaded.
