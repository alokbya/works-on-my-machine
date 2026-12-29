# Music

**Owner:** nobody in particular. It was built after the first version, on the owner's request.

**Covers:** OFF-9, *Hold Music*: the songs, the player on the phone and on the monitor, and the sound.

```
the player on the phone ──────┐
the window on the monitor ────┼──► one Player (player.ts) ──► the browser's audio element ──► the player's real ears
the button next to the clock ─┘        ▲
                                       └── the headphones, a pause, a talk
```

All three show the same state and call the same functions, so they cannot disagree.

## Receives

- `state.player.headphones` and `state.player.place`: whether the headphones are on, or within reach.
- `state.people.talking`, `state.people.visitor`, `state.clock.paused` and `state.story.stage`: when the music has to wait.
- `headphones/taken-off` and `story/left-office`, which stop it.

## Provides

- `Player`: the whole player, for the phone and for a window on the monitor. It fills the box that it gets, from about 560 by 420 pixels.
- `Tray`: the button next to the clock, with a small player above it.
- Events: `headphones/put-on` and `headphones/taken-off`. Office sends them too.

## May not touch

Every other folder. The headphones on the desk belong to Office, the phone to Phone game, and the window's frame to Computer.

## Files

| File | What it holds |
|---|---|
| `songs.ts` | The list of songs, in the order in which they play |
| `songs/` | The songs. [CREDITS.md](../../CREDITS.md) says where they come from |
| `player.ts` | What plays, when it has to be quiet, and the sound itself |
| `media-keys.ts` | The keys for play, pause and skip on a real keyboard |
| `MusicPlayer.tsx`, `Tray.tsx`, `Controls.tsx`, `Cover.tsx` | What the player sees. The covers are drawn in code, because the real ones have licenses of their own |
| `browser-check.ts` | Plays every song in Chrome |

## Add a song

Only songs that a person wrote and recorded, without AI, and with a license that allows this game to use and change them: CC0 or CC BY. NC and ND do not. The owner decides, and likes Kevin MacLeod's calm songs best. "Around the Mountain" by Spinning Clocks was too intense.

Read what the musician writes about the song. A date before 2023 is not enough: in "On Hold for You" from 2020, an AI plays the saxophone.

1. Make the file small, with its table of contents in front, so that it starts at once:

   ```
   ffmpeg -i song.mp3 -vn -map_metadata -1 -c:a aac -b:a 96k -movflags +faststart src/music/songs/<id>.m4a
   ```

2. Measure how loud it is. The last `I:` in the output is the number for `loudness`. The game only turns songs down, so a song below -22 needs `-af volume=<difference>dB` in step 1:

   ```
   ffmpeg -i src/music/songs/<id>.m4a -af ebur128 -f null -
   ```

3. Add it to `songs.ts`, and to the table in [CREDITS.md](../../CREDITS.md).

To remove a song, delete its file, its entry in `songs.ts` and its line in CREDITS.md. A saved day with that song goes on with the first one. `songs.test.ts` fails if one of the three is forgotten.

## Good to know

- **A song loads only when it is about to play.** A player who never presses play downloads nothing. An hour is about 45 MB.
- The browser allows no sound before the first click on a page. So after a reload the music is paused, at the same place.
- The sound comes from the phone in the player's pocket. A blue screen or a computer that is turned off does not stop it.
- The place in the song is saved once per story minute and with every pause, not every second, because each change saves the whole day.
- `player.test.ts` plays with a speaker that makes no sound. `createPlayer` takes any object with the same few functions.
