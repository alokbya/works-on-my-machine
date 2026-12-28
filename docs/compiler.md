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
| `compiler/bank-support` | What the bank's code compiles against: a small web framework (`WebServer`, `Controller`, `Page`), `Database`, `ConfigurationManager`, `[Test]` and `Assert` |
| `compiler/packages` | The packages that the bank's code can use, with one folder for each version |
| `compiler/build.ts` | Builds all of them into `public/compiler/`, which is not in Git |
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
| `findDefinition(files, file, line, column)` | Where the name at the cursor is written down. Only Studio uses it |
| `search(what, files, file, line, column)` | Every place that uses the name at the cursor, what implements it, or what it is based on. Only Studio uses it |
| `compile(files)` | A build without tests, for the Build button |
| `review(change)` | What Marcus could ask about the C# in a change. Runs nothing |
| `testChange(change, database)` | Runs the tests of a change, and finds the player's lines that they do not reach. Only Marcus's review uses it |
| `moveLimit(files, where, limit, step)` | The files with a limit moved a little, in the code or in its tests, or `null` if the number is not there. Runs nothing. [mission-format.md](mission-format.md) says what it is for |

- Every call takes all files and a copy of the database. The test site runs an older commit than the code editor, so no call depends on an earlier one.
- `RunTests` runs every test, or only those that the player chose in Studio: one test, or a class. It also counts the tests that did not run.
- Calls wait for each other, because there is one worker. When code runs for more than 3 seconds, the result is `stopped`, and a new worker replaces the old one.
- .NET takes a worker that already has `onmessage` for one of its own threads and then never starts. `worker.ts` sets `dotnetSidecar` to prevent that.

## The solution and its server

```
.csproj files ──► Solution.cs: one Roslyn compilation per project, in the order of their references
                       │ build
                       ▼
                  RunningCode.cs: loads all projects together, fresh for every run
                       │
        Site.Open("/customers/2") ──► Main in Program.cs ──► WebServer.Start<Startup> ──► WaitForShutdown
                       ▲                                                                        │
                       └──────────────── the page, and what the server printed ◄────────────────┘
```

- **The connection is simulated, and everything behind it is real.** A browser cannot listen on a port. So `WaitForShutdown` in `bank-support/Server.cs` answers the one request that the game is waiting for and returns, and `Main` ends. Each page therefore starts the program again, and static fields never keep anything from the page before.
- A project whose files did not change keeps its result, so a build after a small change compiles only what it touches. `Solution.cs` remembers the last four solutions, because Studio, the test site and Build Mule ask about different commits.
- A project with a mistake stops the projects that use it, as in a real build. Their mistakes appear once the first one is gone.
- **Days that began before the bank had projects** keep their code: a list of files with `[Route]` on static methods. `bank-support/OldRoutes.cs` runs it, and suggestions do not mention it.

## Packages

A package is a real assembly in two or more versions, and the bank's project files decide which one its code gets.

```
packages.config ──► the version ──┐
                                  ├─► Packages.cs: do both agree? ──► this version, for the compiler and for running
.csproj ──► the package's folder ─┘             │ no
                                                ▼
                                       PACK01, PACK02 or PACK03
```

- Each folder in `compiler/packages` is one version, with its own code and `///` comments. `Compiler.csproj` builds them and embeds the assemblies and the comments, so they come with the compiler and need no download of their own.
- Two versions have the same name and are never loaded together. Every run loads the bank's projects in a place of their own, and the package goes into the same place.
- **Studio needs nothing special for a package.** Its suggestions and descriptions come from the assembly in use. The author's comments are shown with them, and names that are marked as `[Obsolete]` are crossed out.
- A project whose version changes is compiled again, and so are the projects that use it.
- `PACK01`: there is no such version. `PACK02`: the two files name different versions. `PACK03`: two projects of one program use different versions. Each message names both sides.

To add a version, add its folder in `compiler/packages`, then its line in `src/developer-tools/packages.ts`. The cases are in `checks/compiler/packages.ts`.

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

## The name under the mouse

`compiler/host/CodeDescription.cs` says what a name is, such as `(local variable) DateTime? closedOn`, and adds the summary from its `///` comment. The question takes the same way as the suggestions above, and about 3 milliseconds.

- The framework's comments are part of the download, because `Compiler.csproj` embeds the file that the C# compiler writes about `bank-support`. So write them for the player: what only matters to the game goes into `<remarks>`, which Studio does not show.
- .NET's own names have a type and no comment. Those files have more than 8 MB before compression.
- For `.ts` and `.tsx` files, Studio asks `describeName` of the React preview, which has TypeScript.

The cases are in `checks/compiler/projects.ts`.

## References, implementations and bases

`compiler/host/CodeSearch.cs` answers "Find All References", "Go to Implementation" and "Go to Base or Interface". Roslyn has a search of its own, but only in a package for editors that the game would have to download too.

- It first looks for the word in all files, and asks the compiler only about those places. All references in the bank's code take about 40 milliseconds.
- **Each project has its own symbols for the code of other projects**, so two symbols are the same if they have the same place in the code, or the same documentation ID if they come from .NET or the bank's framework.
- A method belongs together with everything that it overrides or implements. A search for one of them finds the uses of all.
- `studio/code-search.ts` decides what the player sees: another file, a list below the code, or a short text at the cursor.

The cases are in `checks/compiler/search.ts`.

## Which lines the tests reach

`compiler/host/Coverage.cs` finds the player's lines that no test reaches, for one of Marcus's questions (PPL-7).

```
the player's version ──► RememberLines: compiles once more, and each statement notes that it ran ──► RunTests ──► DescribeTests
```

- Roslyn can do this by itself (`InstrumentationKind.TestCoverage`). It calls a class with a fixed name, `Instrumentation`, which `Coverage.cs` adds to each project that needs it.
- The places of all statements are in a table inside the assembly. Roslyn's reader for that table is only in its own tests, so `Coverage.cs` has a small one. It stops with an error if a new version of Roslyn writes another format.
- Only the projects with the player's lines are compiled again. Everything else keeps its result.
- `RememberLines` compiles them right away. The 3 seconds for the player's code only start after it, so a slow computer does not use them up with compiling.
- `review.ts` then builds the old C# with the new tests, through the ordinary `build`. That needs nothing special from the compiler.

The cases are in `checks/compiler/review.ts`.

## Size and speed

Measured with `node checks/compiler/measure.ts` on December 25, 2026, with the bank's code as one list of files and as a solution of four C# projects. Three visitors with an empty cache (five for the first column), one after the other, on the owner's computer while other programs were running.

| | One list of files | Solution |
|---|---|---|
| Download of the compiler and .NET | 18.77 MB | 18.81 MB |
| The same with gzip | 6.84 MB | 6.86 MB |
| The same with Brotli | 5.39 MB | 5.41 MB |
| Ready after the page asks for it | 1.44 s, slowest 1.54 s | 2.19 s, slowest 2.21 s |
| First build | 0.75 s, slowest 0.90 s | 0.73 s, slowest 0.77 s |
| Later builds | 0.18 s, slowest 0.27 s | 0.33 s, slowest 0.49 s |
| Looking for mistakes while the player types | 0.09 s, slowest 0.14 s | 0.18 s, slowest 0.25 s |
| Suggestions | 0.01 s, slowest 0.09 s | 0.01 s, slowest 0.06 s |

The times are medians from this computer's own disk, so they do not contain a download over the internet.

Packages with versions, and the search for a missing test, came later. On December 28, 2026, they added 40 KB to the compiler's download, or 7 KB with Brotli.
