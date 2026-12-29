# Phone game

**Owner:** the Phone game session (step 4).

**Covers:** the phone (OFF-6, OFF-9), and *Pigeon Commute* on it.

## The phone

It opens with the time and two applications: *Pigeon Commute*, and *Hold Music* from the Music folder. The round button leads back there. What is open stays open while the phone is in the player's pocket.

## The game

A pigeon collects crumbs in a paper bag on its way to work. Each crumb is worth one more than the last, and makes every flap weaker. The crumbs count only after the pigeon lands on a wire and eats them, so the player always chooses between landing now and one more crumb.

The one button is the space bar, a click or a tap. A flight ends in the traffic, or at a moving truck, a delivery drone, a goose or an umbrella. On a wire the pigeon is safe and the city waits.

## Receives

- `paused`, `bestScore`, `onFinished` and `onClose`. The phone also needs `state.phone.app`, the time, `Player` from the Music folder, and one line below it: after a crash, the text of `src/shared/computer-sign.ts` says when the player's computer is ready (PC-6).

## Provides

- `Phone`: the phone in the player's hands. It calls `onFinished` with the score after each flight, and `onClose` when the player puts the phone away.
- Event: `phone/app-opened`.

## May not touch

Every other folder. The best score is part of the shared state and is saved there.

## Good to know

- The story's clock keeps running while the player plays. Playing costs time, which is the point.
- While the phone is in the player's hands, no other part hears key presses. Escape puts the phone away. An application cannot count on hearing a key go up. While the game is paused, the keyboard is free for the "Continue" button.
- A flight stops at once when the game is paused, or when the player goes to another tab or window. In mid-air it goes on after a countdown: 3, 2, 1.
- An interrupted flight is this part's private data. It goes on after a reload, and after the player puts the phone away and takes it out again.
- When `Flight` in `flight.ts` changes shape, raise `stateVersion` to 3. The test in `src/core/save.test.ts` uses 2 for this part as its example of a wrong version.
- Names, art and sounds must be original and may not resemble an existing game (firm rule 4). The game has no sound, because section 13 of `INTENT.md` leaves it open.

## Files

| File | What it holds |
|---|---|
| `flight.ts` | The rules, and the numbers to tune: gravity, flap, weight of a crumb |
| `city.ts`, `world.ts` | What the pigeon meets, when each new thing first appears, and how fast the city passes |
| `session.ts` | Start screen, flight, result, pause and countdown |
| `draw-city.ts`, `draw-game.ts`, `Hands.tsx` | Every drawing, made in code |
| `Phone.tsx`, `keys.ts` | The phone, its start screen, and the keyboard |
| `PigeonCommute.tsx` | The game's picture and its texts |
| `test-pilot.ts` | Only for the checks: flies well enough to prove that every city can be survived |
