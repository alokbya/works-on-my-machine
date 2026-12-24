# Office

**Owner:** the Office session (step 4).

**Covers:** OFF-1 to OFF-6, DAY-9, and how coworkers look and move, including Diane's walk to the desk (PPL-2).

## Receives

- `screen`: the monitor's contents. Place it flat over the 3D monitor while the player looks at the monitor (OFF-1, OFF-2). Its box needs a definite size, at least 900 by 560 pixels in a window of 1366 by 768.
- `state.player`: the place, and whether the player looks at the monitor or around the room.
- `state.people.whereabouts`: where each coworker is, where they came from, and when they arrive. Office only draws the walk. People and time decides it.
- `state.clock` and `state.story.stage`, for the light outside and the empty office in the evening.

During the standups the player stands in the standup area and cannot walk, and the coworkers are there too. Show them. Story shows the conversation in a panel over the office. Story also covers the whole view during the commute and the score.

## Provides

- `Office`: the whole 3D view.
- Events: `player/moved-to`, `player/looked-at`, `player/picked-up`, `player/approached`, `break/finished`.

Send `break/finished` when the player has got coffee, has walked the window loop, or leaves the bathroom stall.

## May not touch

Every other folder. The phone game and the notebook appear by themselves after `player/picked-up`.

## Good to know

- Keep the exact position and direction of the player in your own data, about once per second, so that a reload returns the player to the same spot.
- Stop walking and animations while `state.clock.paused` is true.
- Listen to walking keys only while the player is free, looks at the room and has empty hands. The phone game and text fields use the same keys.
- Models must be files in this folder. Import one with `import desk from "./models/desk.glb?url"`. drei's `Text` and `Environment` load from other sites unless you give them local files.
