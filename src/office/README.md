# Office

**Owner:** the Office session (step 4).

**Covers:** OFF-1 to OFF-6, where the rubber duck stands (OFF-8) and the headphones hang (OFF-9), DAY-9, the steam over the coffee (BRK-4), what the player sees of a computer that crashed or starts, from afar (PC-6, PC-9), and how coworkers look and move, including Diane's walk to the desk (PPL-2).

## Receives

- `screen`: the monitor's contents. They lie flat over the 3D monitor and are only on the page while the player looks at the monitor (OFF-1, OFF-2). Their box has whole pixels, no transform, and at least 900 by 560 pixels in a window of 1366 by 768. In a lower window the strips around the monitor get thinner first.
- `state.player`: the place, and whether the player looks at the monitor or around the room.
- `state.people.whereabouts`: where each coworker is, where they came from, and when they arrive. Office only draws the walk. People and time decides it.
- `state.player.headphones`: whether the player wears them. Otherwise they hang on their stand.
- `state.player.coffee`: until when the coffee helps. The cup steams until then.
- `computerPhase(state)`: what the 3D monitor shows after a crash, during a start, and while the computer sleeps or is off. The sign to the desk says it in words, from `src/shared/computer-sign.ts`.
- `state.clock` and `state.story.stage`, for the light outside and the empty office in the evening.

During the standups the player stands in the standup area with all four coworkers and cannot walk. The bottom third of the view stays free for Story's panel. Nothing is drawn during the commute and the score, because Story covers them.

## Provides

- `Office`: the whole 3D view, or plain buttons where the browser has no WebGL 2.
- Events: `player/moved-to`, `player/looked-at`, `player/picked-up`, `headphones/put-on`, `headphones/taken-off`, `player/approached`, `player/walked-away`, `break/finished`.

Another folder may also send `player/moved-to`. The player then stands at the starting spot of that place.

## May not touch

Every other folder. The phone, the notebook and the talk with the duck appear by themselves after `player/picked-up`.

## Keys

| Key | What it does |
|---|---|
| W A S D | Walk. The first step also catches the mouse, so that the player can aim. |
| Shift | Hurry |
| Mouse | Look around. The game catches the mouse after a standup, a pause, the phone or the notebook, with the first step, and with a click on the room. Where a browser does not allow it, dragging works. |
| Arrow keys | Walk and turn, for a player without a mouse |
| Escape | Gives the mouse back |
| E, or a click | Uses the thing in front of the player |
| T, or a click on someone | Talks to the coworker in front of the player, or to the rubber duck at the desk |
| N | Opens the notebook, at the desk |
| H, or a click on them | Puts the headphones on or off, at the desk |
| P | Takes out the phone, everywhere |
| W | Gets up from the desk or the stall |
| F9 | Looks up from the monitor. It works while the player types in the code editor. A click beside the monitor does the same. |

## Files

- `layout.ts`: the floor plan. Walls, furniture that blocks the way, starting spots, coworkers' spots, the window loop, `DUCK`, `HEADPHONES`, and `RESERVED_ON_DESK`, the two spots on the player's desk that stay empty for a plant and a photo.
- `player.ts`: what the player does, without 3D. The 3D scene and the plain buttons both use it, so the story hears the same events from both.
- `daylight.ts`: sun, sky and lamps for each minute of the day.
- `monitor-box.ts`, `monitor-view.ts`: where the monitor's page is, and the camera that puts the 3D monitor exactly behind it.
- `paths.ts`: how coworkers find their way. `walker.ts`: what stops the player (Rapier).
- `Office.tsx`, `HudView.tsx`, `PlainOffice.tsx`: the page. `scene/`: everything that needs three.js, loaded after the first screen.
- `scene/player-rig.ts`: keys, mouse and camera. `scene/coworker.ts`: one coworker. `scene/build-floor.ts`: the room as one mesh. `scene/signs.ts`: everything with writing on it.
- `scene/steam.ts`: the steam over the player's cup, on the desk and in the hand.
- `scene/flicker.test.ts`: finds surfaces in the same place, because they flicker while the player walks. Let one of them stick out by a centimeter or more.
- `browser-check.ts`: plays the office with real keys.

## Models

`models/*.glb` come out of `models/make-models.mjs`, which makes the packs' files smaller and gives them the office's colors. Sources and licenses are in [CREDITS.md](../../CREDITS.md). To make the models again, unpack the packs somewhere outside the project and run:

```
node src/office/models/make-models.mjs <furniture pack's Models folder> <folder with the people's .glb files>
```

## Good to know

- Pictures are drawn all the time only while the player looks around the room. At the monitor, in front of the duck, and behind the phone or the notebook, a new one is drawn only when something changes. While the coffee helps, the best quality level also draws 10 pictures per second there, because the steam moves.
- There are three quality levels (`QUALITIES` in `scene/OfficeScene.tsx`). If the pictures take longer than `SLOW` on average, the scene goes down one level: fewer pixels and simpler shadows. At the lowest level, a new picture is drawn only when something moves or changes, at most 12 times per second (`SPARING`), and never while the monitor fills the view. Without a graphics card, which `graphics.ts` finds out, the scene starts at the lowest level. Otherwise the office takes every processor, and the rest of the game and the checks on GitHub stop. Walking, prompts and the saved spot do not depend on the pictures.
- The browser checks of the other folders set `window.plainOffice` and get the plain buttons instead of the scene. Only the build for the checks listens to it.
- The room is one mesh with colors in its corners. Add a thing to `build-floor.ts` and not as a new mesh, so that the number of draw calls stays low (about 20).
- Shadows are drawn again once per story minute, when the sun moves. Things that move have a painted shadow.
- No picture is drawn while the browser's own time stands still. The website check moves a fake clock by hours, and would otherwise ask for hundreds of thousands of pictures.
- The conversations of Story and People and time cover the bottom of the view, up to about 290 pixels. The prompts stay above them, the explanation of the keys stays to their left, and talking to someone turns the view so that the face is above the middle.
- Raise `stateVersion` in `index.tsx` when `OfficeState` changes.
- In development and in the checks, `document.querySelector("[data-scene] canvas").officePose()` returns where the player stands, and `officeMoves()` whether the player or the view is still moving.

## Desk and room details

`Desk.tsx` presents keyboard and pointer controls. `DeskStill.tsx` draws the close view. `scene/Belongings.tsx` batches the changing objects and owns the nameplate, notice and board textures. The monitor dimensions stay the same. Use `desk/acted` from the shared event contract, `subject` for the chosen ticket and `useWork` for build and request facts. When adding an object, provide a named control in the plain view and check pause, visits, pointer lock and reload. Run `npm run check -- folders office`.
