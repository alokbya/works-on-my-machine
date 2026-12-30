# Works on My Machine

A browser game about one day as a junior developer at a small bank in 2015, before AI could write your code. [INTENT.md](INTENT.md) says what the game is and why.

**Now:** the whole day can be played: the 3D office, three tickets, and the standups at both ends. A new day picks its tickets from seven. [DECISIONS.md](DECISIONS.md) lists what was decided while building it.

## Try A desk of your own

On the signature form, choose **Building pass** to customize the staff photo or go straight to standup. At the computer, open **My desk**, unpack the box and pin a thought. Use **Build slip** to compare your files with the build server and the installed version. **F9** looks up, **B** opens the desk from the chair, **Esc** closes a detail and **E** returns to the screen. The board and printer also have walk-up actions.

On a later day, open **Training notes** and try **Sam’s printer test**. Your day and any remembered appearance stay in the browser at that address. Use a different port when trying this branch alongside another version. This branch upgrades older saves, and an older build cannot read the upgraded day.

The [implementation plan](docs/office-follow-up.md) and [delivery notes](docs/office-delivery.md) cover the work, checks and what a lab game can reuse.

## Run it

You need Node 22.18 or newer and the .NET 10 SDK, which builds the C# compiler for the browser. `npm run check` also needs Chrome.

```
npm install
npm run play     builds the game and opens it in your browser
npm run dev      starts the game for development
npm run build    builds the static website into dist/
npm run check    runs every automated check
```

`npm run check -- types tests` runs only the checks you name:

| Check | What it checks |
|---|---|
| `types` | TypeScript types |
| `tests` | The clock, the rules of the day, saving, the file formats, which folder imports what, and the credits |
| `content` | Every mission file and every page of the invented web |
| `website` | The built game in Chrome: it loads, runs, pauses, saves and restores |
| `folders` | Each folder's own `browser-check.ts` in Chrome. `npm run check -- folders office` runs one |
| `reviews` | Reviews all pull requests of coworkers in Chrome, half of them with the buttons and half in Rash, and plays a day on which nobody reviews anything |
| `missions` | Plays missions 2 to 7 in Chrome like a person, with the expected mistakes and the merge conflict. Then the first six with the Git commands of Rash, a day that ends with open pull requests, a day with changes that Marcus asks for and tickets that are closed before the merge, and a day from before there were branches |
| `whole-day` | Plays one day without a break in Chrome, from the commute to the score, with three tickets |
| `libraries` | Every library from section 9 of INTENT.md works in Chrome under the game's security rules |
| `compiler` | The C# compiler itself, then every mission answer and every coworker's pull request in the real C# compiler. Takes about a minute the first time |

## Put it on the web

The game is at <https://works-on-my-machine-game.netlify.app>. The website is the folder `dist/`: only files, no server. It is on [Netlify](https://www.netlify.com), as the project `works-on-my-machine-game`.

**Every push to `main` goes online by itself** if all checks pass on GitHub. The last job in [checks.yml](.github/workflows/checks.yml) builds the game, uploads it, and visits the public website like a new player. If a check fails, the website stays as it is.

- The upload needs a Netlify access token. It is the secret `NETLIFY_AUTH_TOKEN` of the environment `website`, in the repository's settings on GitHub under **Environments**. If the token has expired, the upload fails: create a new one on Netlify under **User settings > Applications > Personal access tokens**, and replace the secret.
- To upload from this computer instead, sign in once with `npx netlify-cli login`. Then:

  ```
  npm run check               everything has to pass first
  npm run build
  npm run upload -- --prod    puts dist/ on the public website
  npm run check-published -- https://works-on-my-machine-game.netlify.app/
  ```

- `npm run check-published` compares the website with your own `dist/`. After an upload by GitHub, it reports the files in `compiler/` as missing, because their names depend on the computer that built them.
- `npm run upload` without `--prod` puts `dist/` at a separate address to try it out. The public website stays as it is.
- To go back to an older version, open the project on Netlify, choose it under **Deploys**, and press **Publish deploy**. The next push to `main` that passes the checks replaces it.
- A player who has the game open during an update keeps the old version, and may have to reload the page. The day is saved.
- [public/_headers](public/_headers) says which files a browser may keep. A file whose name stays the same in a new version must not be in there.

## Folders

| Folder | What it holds | Owner |
|---|---|---|
| [src/shared](src/shared) | Types, events, state and file formats that everyone uses | Changes only in a separate pull request |
| [src/core](src/core) | Clock, rules, saving | Step 2 |
| [src/app](src/app) | Puts the parts on the screen | Step 2 |
| [src/story](src/story/README.md) | Commute, signature, standups, 5 pm, score, order of missions | Story session, at the same time as step 3 |
| [src/computer](src/computer/README.md) | Desktop, Mail, Tickets, Browser window, test site | Step 3, then step 5 |
| [src/developer-tools](src/developer-tools/README.md) | Lanternworks Studio, Rowkeeper, Git, Build Mule | Step 3, then step 4, Developer tools |
| [src/react-preview](src/react-preview/README.md) | TypeScript and the sandboxed frame | Step 4, React preview |
| [src/office](src/office/README.md) | 3D floor, walking, desk, people | Step 4, Office |
| [src/people-and-time](src/people-and-time/README.md) | Deskside chat, visits, hints, opinion | Step 4, People and time |
| [src/invented-web](src/invented-web/README.md) | Search, pages, training notebook | Step 4, Invented web |
| [src/phone-game](src/phone-game/README.md) | The phone, and *Pigeon Commute* on it | Step 4, Phone game |
| [src/music](src/music/README.md) | *Hold Music* and its songs | After the first version |
| [content](docs/mission-format.md) | Missions, the bank's code, and the [pull requests of coworkers](docs/coworker-request-format.md) | Step 3, then step 5 |
| [checks](checks), build settings, `package.json`, `public` | The automated checks and the build | Step 3, then only in a separate pull request |
| [prototype](prototype/README.md) | What step 1 found out about the C# compiler, which now lives in [src/developer-tools](docs/compiler.md) | Step 1 |

## Documents

- [How the folders work together](docs/how-it-fits-together.md): read this before you build a part
- [Mission files](docs/mission-format.md)
- [Files of coworkers' pull requests](docs/coworker-request-format.md)
- [Solutions](docs/solutions.md): one for each mission and each pull request of a coworker, folded up. Do not open it if you still want to play
- [Web page files](docs/web-page-format.md)
- [Where the C# compiler belongs](docs/compiler.md)
- [Credits](CREDITS.md)
