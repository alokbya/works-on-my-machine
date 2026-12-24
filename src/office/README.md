# Office

**Owner:** the Office session (step 4).

**Covers:** OFF-1 to OFF-6, DAY-9, and how coworkers look and move, including Diane's walk to the desk (PPL-2).

## Receives

- `screen`: the monitor's contents. Place it flat over the 3D monitor while the player looks at the monitor (OFF-1, OFF-2).
- `state.player`: the place, and whether the player looks at the monitor or around the room.
- `state.people.whereabouts`: where each coworker is, where they came from, and when they arrive. Office only draws the walk. People and time decides it.
- `state.clock` and `state.story.stage`, for the light outside and the empty office in the evening.

## Provides

- `Office`: the whole 3D view.
- Events: `player/moved-to`, `player/looked-at`, `player/picked-up`, `player/approached`, `break/finished`.

Send `break/finished` when the player has got coffee, has walked the window loop, or leaves the bathroom stall.

## May not touch

Every other folder. The phone game and the notebook appear by themselves after `player/picked-up`.

## Good to know

- Keep the exact position and direction of the player in your own data, about once per second, so that a reload returns the player to the same spot.
- Stop walking and animations while `state.clock.paused` is true.
- Models must be files in this folder. drei's `Text` and `Environment` load from other sites unless you give them local files.
