# Developer tools

**Owner:** step 3 first, because it moves the C# compiler here and needs the first version of every tool. Then the Developer tools session (step 4).

**Covers:** PC-1 to PC-4 for Lanternworks Studio, Rowkeeper, Git and Build Mule, DAY-2, and "an infinite loop does not freeze the game" from section 11.

## Receives

- `code/pushed` from its own Git, which starts Build Mule.
- The service `react`, for type errors in `.tsx` files and for a mission's `pageChecks`.
- `game.missions`: the hidden tests and `seedSql` of each mission. `withHiddenTests` in `src/shared/formats/mission.ts` puts the hidden tests in place.
- A coworker's change, through its own `repository.pushAsCoworker`. The Story folder calls it.

## Provides

- `Studio`, `Rowkeeper` and `BuildMule`: the contents of three windows.
- The services `csharp`, `database` and `repository`, described in `src/shared/computer.ts`.
- Events: `code/file-opened`, `code/built`, `code/committed`, `code/pushed`, `code/pulled`, `build-mule/started`, `build-mule/finished`, `site/deployed`, `database/queried`.

`site/deployed` decides whether a ticket can be closed. Build Mule sends it after a build that passes, with every mission whose hidden checks pass too. Story sends the first `site/deployed`, for the starting code.

## May not touch

Every other folder. The desktop, the window frames and the test site belong to Computer.

## Good to know

- Start the compiler in `start()`, not when Studio opens, so that it downloads during the commute.
- The Git repository and the database go in `own.files`, so that they are saved with the game.
- isomorphic-git needs `globalThis.Buffer`. `checks/libraries/main.tsx` shows this, and how to start Monaco with its background worker.
- [docs/compiler.md](../../docs/compiler.md) says where the C# compiler goes and what is still missing.
