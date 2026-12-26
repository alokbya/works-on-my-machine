# Credits

## Art, models, sounds and text

Each folder lists its outside assets under its own heading, with the source and the license.

### Office

All of these are [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). `src/office/models/make-models.mjs` made them smaller, changed their colors and put parts together.

| Files in `src/office/models` | Source | License |
|---|---|---|
| `furniture.glb` | [Furniture Kit](https://opengameart.org/content/furniture-kit) by Kenney, uploaded by Kenney to OpenGameArt | CC0 1.0, in the pack's `License.txt` |
| `marcus.glb`, and the body and legs of `sam.glb` | [Ultimate Modular Men](https://quaternius.com/packs/ultimatemodularcharacters.html) by Quaternius, from [a mirror](https://github.com/LuanDucate/Ducz.CharacterCreator/tree/fcd215b58eec5c9ed97d0ba5f696d0e7dc085e08) | CC0 1.0, in the mirror's `LICENSE-Quaternius.txt` |
| `diane.glb`, `gwen.glb`, and the head of `sam.glb` | [Ultimate Modular Women](https://quaternius.com/packs/ultimatemodularwomen.html) by Quaternius, from the same mirror | CC0 1.0, on the pack's own page. The mirror's license file names only the men's pack. |

Everything else in the office is made in code.

### Phone game

None. Every drawing in *Pigeon Commute* is made in code, and there is no sound.

### Invented web

No outside assets. All pages, names, drawings and notes were written for this game. The text uses fonts that are already on the player's computer.

### React preview

The website contains the type definitions of these packages as text, so that TypeScript can check the bank's React pages in the browser.

| Package | Used for | License |
|---|---|---|
| [@types/react](https://github.com/DefinitelyTyped/DefinitelyTyped) | What TypeScript knows about React | MIT |
| [csstype](https://github.com/frenic/csstype) | What TypeScript knows about styles. @types/react needs it | MIT |
| [typescript](https://github.com/microsoft/TypeScript) | What TypeScript knows about JavaScript and the browser | Apache-2.0 |

`src/react-preview/crash.ts` quotes four error messages from [react](https://github.com/facebook/react) (MIT).

### Everything else

None yet.

## Software in the game

The C# compiler is built from two packages that npm does not know:

| Package | Version | Used for | License |
|---|---|---|---|
| [.NET browser runtime](https://github.com/dotnet/runtime) | 10.0 | Runs C# in the browser | MIT |
| [Microsoft.CodeAnalysis.CSharp (Roslyn)](https://github.com/dotnet/roslyn) | 5.13.0 | C# compiler | MIT |

[.NET Lab](https://github.com/jjonescz/DotNetLab) (MIT) was read as a reference. No code was copied from it.

All other packages come from npm:

| Package | Used for | License |
|---|---|---|
| [react](https://github.com/facebook/react) | App | MIT |
| [react-dom](https://github.com/facebook/react) | App | MIT |
| [three](https://github.com/mrdoob/three.js) | 3D scene | MIT |
| [@react-three/fiber](https://github.com/pmndrs/react-three-fiber) | 3D scene | MIT |
| [@react-three/drei](https://github.com/pmndrs/drei) | 3D scene | MIT |
| [@react-three/rapier](https://github.com/pmndrs/react-three-rapier) | Walking and walls | MIT |
| [monaco-editor](https://github.com/microsoft/monaco-editor) | Code editor | MIT |
| [typescript](https://github.com/microsoft/TypeScript) | Compiles the player's TypeScript, and builds the game | Apache-2.0 |
| [@sqlite.org/sqlite-wasm](https://github.com/sqlite/sqlite-wasm) | Database | Apache-2.0 |
| [isomorphic-git](https://github.com/isomorphic-git/isomorphic-git) | Git | MIT |
| [just-bash](https://github.com/vercel-labs/just-bash) | The terminal's shell | Apache-2.0 |
| [buffer](https://github.com/feross/buffer) | isomorphic-git needs it in a browser | MIT |
| [react-markdown](https://github.com/remarkjs/react-markdown) | Draws the invented web's pages | MIT |
| [yaml](https://github.com/eemeli/yaml) | Reads the headers of the invented web's pages | ISC |

## Software only for building and checking

| Package | Used for | License |
|---|---|---|
| [vite](https://github.com/vitejs/vite) | Builds the website | MIT |
| [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react) | Builds the website | MIT |
| [vitest](https://github.com/vitest-dev/vitest) | Tests | MIT |
| [playwright-core](https://github.com/microsoft/playwright) | Browser checks | Apache-2.0 |
| [zod](https://github.com/colinhacks/zod) | Checks the content files | MIT |
| [@types/node](https://github.com/DefinitelyTyped/DefinitelyTyped) | Types | MIT |
| [@types/react](https://github.com/DefinitelyTyped/DefinitelyTyped) | Types | MIT |
| [@types/react-dom](https://github.com/DefinitelyTyped/DefinitelyTyped) | Types | MIT |
| [@types/three](https://github.com/DefinitelyTyped/DefinitelyTyped) | Types | MIT |
