# How the C# compiler works

The game compiles and runs real C# inside the browser. The code is in `src/developer-tools`, because only that folder uses it directly. Every other folder sees `CSharpCompiler` in [src/shared/computer.ts](../src/shared/computer.ts).

```
Studio, Build Mule, test site ──► csharp/client.ts ──► csharp/worker.ts ──► compiler/host (C#, Roslyn) ──► the bank's code
                                                                                                                │
                                     database/ (SQLite) ── copy of the database ◄── BankDatabase.Query ─────────┘
```

| Folder in `src/developer-tools` | What it holds |
|---|---|
| `compiler/host` | Our wrapper around Roslyn: compile, run tests, open a page, line numbers in crashes, suggestions |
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
| `complete(files, file, line, column)` | Names that are valid at the cursor, with their declarations |
| `describeCall(files, file, line, column)` | The parameters of the call around the cursor. Only Studio uses it |

- Every call takes all files and a copy of the database. The test site runs an older commit than the code editor, so no call depends on an earlier one.
- Calls wait for each other, because there is one worker. When code runs for more than 3 seconds, the result is `stopped`, and a new worker replaces the old one.
- .NET takes a worker that already has `onmessage` for one of its own threads and then never starts. `worker.ts` sets `dotnetSidecar` to prevent that.

## Suggestions while typing

`compiler/host/CodeCompletion.cs` asks the compiler that the game already has, so suggestions need no extra download. There is no AI in it: the list holds what C# allows at the cursor.

```
Monaco (studio/monaco.ts) ──► csharp/client.ts ──► worker.ts ──► CodeCompletion.cs ──► Roslyn's LookupSymbols
```

- After a dot: the members of that value, with extension methods such as `Where`. Elsewhere: variables first, then members, types and keywords. In comments, texts, numbers and new names: nothing.
- What 2015 did not have, such as `Span<T>`, is left out.
- **Typing never waits.** Monaco asks in the background, and a newer question replaces one that is still waiting. Only Enter and Tab take a suggestion, so a player who types on never gets a name by accident.
- `describeCall` returns the parameters of the call around the cursor. The game's shared types do not have it, because only Studio uses it.
- Questions wait in the same queue as builds. While player code runs, a list can be up to 3 seconds late.
- Suggestions come from `monaco-editor/editor/contrib/suggest/browser/suggestController`. The import `features/suggest/register` sounds right but does not contain the list.

To add a case, write it into `checks/compiler/completion.ts`. The bar `|` marks the cursor.

## Size and speed

Measured with `node checks/compiler/measure.ts` on December 24, 2026, before and after suggestions were added. Five visitors with an empty cache, one after the other, on the owner's computer while other programs were running.

| | Before | After |
|---|---|---|
| Download of the compiler and .NET | 18.69 MB | 18.77 MB |
| The same with gzip | 6.81 MB | 6.84 MB |
| The same with Brotli | 5.38 MB | 5.39 MB |
| Ready after the page asks for it | 1.43 s, slowest 1.65 s | 1.44 s, slowest 1.54 s |
| First build | 0.73 s, slowest 0.89 s | 0.75 s, slowest 0.90 s |
| Later builds | 0.18 s, slowest 0.27 s | 0.18 s, slowest 0.27 s |
| Looking for mistakes while the player types | 0.09 s, slowest 0.15 s | 0.09 s, slowest 0.14 s |
| Suggestions | none | 0.01 s, slowest 0.09 s |

The times are medians from this computer's own disk, so they do not contain a download over the internet.
