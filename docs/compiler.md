# Where the C# compiler belongs

**Decision:** the C# compiler belongs in `src/developer-tools`, and step 3 moves it there. It stays in `prototype/` for now, because the empty game compiles nothing.

It goes there, and not in a folder of its own, because the Developer tools session has to add code completion to its C# code in step 4, and that session may only change its own folder.

| Now | After step 3 |
|---|---|
| `prototype/compiler/`, `prototype/bank-support/` (C#) | `src/developer-tools/compiler/` |
| `prototype/build.mjs`, `prototype/compress.mjs` | `src/developer-tools/compiler/` |
| `prototype/web/compiler-client.js`, `compiler-worker.js`, `database.js` | `src/developer-tools/`, in TypeScript |
| `prototype/check/check.mjs` | `checks/`, with the same cases |
| `prototype/dist/compiler/` (build result) | `public/compiler/`, not in Git. Vite copies this folder without changing it, because .NET finds its files by their names |

## The interface to the game

`CSharpCompiler` in [src/shared/computer.ts](../src/shared/computer.ts) is all that other folders see.

| Call | What it does | State |
|---|---|---|
| `start()` | Downloads the compiler during the commute (DAY-2) | Works in the prototype |
| `build(files, database)` | Compiles the files and runs their tests | Works in the prototype |
| `openPage(files, database, path)` | Runs the bank's app for one page, such as `/customers/2` | Missing. Step 3 adds it, because the test site needs it |
| `complete(files, file, line, column)` | Names that are valid at the cursor | Missing. Step 4 adds it. FINDINGS.md lists two options |

- Every call takes all files and a copy of the database. The test site runs an older commit than the code editor, so no call may depend on an earlier one.
- The caller never sees the background worker. When code runs for more than 3 seconds, the result is `stopped`, and the compiler starts again by itself.
- `npm run check -- compiler` already uses the prototype through this interface's result type, `CSharpBuild`.

## Until the move

`npm run check` builds the prototype and runs its own check, unchanged. The build has one fix: it now copies the C# files to a short temporary folder first, because this worktree's path is so long that even the original files passed Windows' limit of 260 characters.
