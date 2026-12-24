# Findings from step 1

Measured on 23 December 2026 with Chrome 158 on a desktop computer (AMD Ryzen 7 3800XT, Windows 11). `npm run measure` prints these numbers again.

## Answers

1. **Both targets in section 10 are met.** The compiler is ready 1.4 seconds after the page opens, or 6 to 7 seconds on a slow 10 Mbit/s connection. Later builds take about 0.07 seconds, against a limit of 3.
2. **Use our own small wrapper around Roslyn**, not `@wasmsharp/core`. The published package accepts C# newer than version 6 and hides the real exception messages.
3. **C# reads SQLite through one small function**, `BankDatabase.Query`. The page owns the real database, and every build gets its own copy.
4. **Endless loops are stopped after 3 seconds** by replacing the background worker. The compiler is ready again 1.4 seconds later, and the page does not freeze.

No finding contradicts `INTENT.md`.

## Download size

| | Brotli | gzip | Not compressed |
|---|---|---|---|
| Compiler and .NET runtime | 5.6 MB | 7.1 MB | 19.5 MB |
| SQLite | 0.5 MB | 0.6 MB | 1.6 MB |
| **Whole page** | **6.1 MB** | **7.7 MB** | 21 MB |
| `@wasmsharp/core`, English files only, without SQLite | 8.4 MB | 10.9 MB | 28.4 MB |

- A repeat visit downloads almost nothing, because the browser keeps the files.
- These sizes use the strongest compression setting. A host that compresses while it serves may use a weaker one.
- GitHub Pages sent gzip for another project's `.wasm` file when asked for Brotli or gzip, so expect at least 7.7 MB there.
- If the page and the worker ask for SQLite at the same moment, the browser may download SQLite twice, which adds 0.5 MB. This happened once, in the app's built-in browser. Loading SQLite in the page first avoids it.

## Startup time

"Ready" includes one warm-up build, so the player's first build is already fast.

| Connection | First visit | Repeat visit |
|---|---|---|
| No limit | 1.4 s (slowest of 5: 1.5 s) | 1.4 s (slowest of 10: 1.4 s) |
| 50 Mbit/s, Brotli | 2.6 s | 1.4 s |
| 10 Mbit/s, Brotli | 5.9 s | 1.4 s |
| 10 Mbit/s, gzip | 7.2 s | 1.4 s |

**Target: ready before the first standup ends. Met.** The document sets no length for the opening, but the player has to create an email signature and choose an introduction, which should take longer than 7 seconds. The game's own files (3D scene, code editor) will share the connection, and that is not measured yet.

## Build time

| | Time from the button to the test result |
|---|---|
| First build after startup | 0.2 s (up to 0.6 s in other runs) |
| Next 60 builds, mission 1 and 2 code in turn | median 0.07 s, slowest 0.36 s |

**Target: later builds under 3 seconds. Met.** Builds did not get slower over 150 builds in a row. The worker's memory grew from 84 MB to 121 MB, because .NET cannot unload old builds. Restarting the worker during a quiet moment would clear that memory if it ever matters.

## Which compiler package

| Needed | Our wrapper | `@wasmsharp/core` 0.10.2 |
|---|---|---|
| C# limited to version 6 (PC-3) | Yes: `CS8059: Feature 'not pattern' is not available in C# 6` | No. It has no language version setting, and C# 9 code compiled |
| Real exception text (PC-2) | `Nullable object must have a value.` | `InvalidOperation_NoValue` |
| Line numbers in crashes | `in CustomerPage.cs:line 7` | None |
| Several files, tests, a database | Yes | One text, printed output only |
| Loads only from our own site | Yes | Its worker loads a script from unpkg.com |
| Code completion | Not included | Included |
| Download as used | 5.6 MB | 11.3 MB, because it also fetches 13 other languages |
| To maintain | About 400 lines of C#, built with the plain .NET SDK | A package with one author, last published in August 2025 |

The first four gaps cannot be closed from outside the package, so using it would mean maintaining a changed copy. `check/compare-wasmsharp.mjs` repeats the comparison.

**Code completion is still open.** The code editor needs it in step 4. Two options, neither tested:

- **Recommended first:** ask the compiler we already ship which names are valid at the cursor. No extra download.
- Add Roslyn's full completion library. In wasmsharp, those files add about 3 MB with Brotli.

## How C# reads SQLite

```
page: real database ──copy as bytes──► worker: this build's copy ◄──BankDatabase.Query(sql, values)── player's C#
```

```csharp
BankDatabase.Query("SELECT nickname, closed_on FROM accounts WHERE customer_id = ?", customerId)
    .Select(row => new Account { ClosedOn = row.GetNullableDateTime("closed_on") })
```

- **The player's code cannot damage the real database.** A `DELETE` in the C# code changes only that build's copy. Stopping an endless loop loses no data.
- **A change made in the database viewer reaches the C# code on the next build.**
- **SQLite's own messages reach the player**, such as `no such column: posted_on`.
- **Dates are stored as text** (`2015-10-31 23:59:42`) and **money as whole cents**, because SQLite has no date or decimal type. `Row` converts both.
- Microsoft's own SQLite library was not used. It needs the `wasm-tools` workload and would download a second SQLite.

## Stopping bad code

| Code | What happens |
|---|---|
| Endless loop | Stopped after 3 seconds |
| Endless loop that fills memory | The .NET runtime breaks after about 2 seconds, and the worker is replaced |
| Method that calls itself forever | The .NET runtime breaks within a second, and the worker is replaced |

In each case the next build works. The page's longest freeze was 0.04 seconds. The last two rows show the text `Program terminated with exit(1)`, so the game needs its own wording there.

## What later steps should know

- **Fix the culture to `en-US`.** Otherwise a German browser writes "Nov. 17, 2015" instead of "Nov 17, 2015", and correct fixes would fail. The check runs mission 1 in a German browser, and it fails without this setting.
- **Mission 2 needs a check that the player cannot edit.** The original bug passes the old test, so the visible tests alone cannot tell when the ticket is solved.
- **Keep whole every library that player code may call.** The build removes unused code, and a correct fix that nobody predicted could need it. The list is in `compiler/Compiler.csproj`. It costs roughly 0.6 MB, judged from the smaller copy of the largest library in wasmsharp.
- **Windows path limit:** the .NET build fails in Claude's long worktree folders, so `build.mjs` keeps its working files in the temporary folder.

## Not tested

- Firefox and Safari. The check passes in Chrome and Edge, which share one browser engine.
- A slow computer. A typical build could take 40 times longer, and the slowest one 8 times longer, before missing the 3-second target.
- A real web host.
