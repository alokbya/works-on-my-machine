# People and time

**Owner:** the People and time session (step 4). The clock itself is in `src/core`.

**Covers:** PPL-1 to PPL-5, BRK-1 to BRK-3, the team's opinion in section 8, and DAY-4 in chat.

## Receives

- `clock/minute-passed`, to send messages and visits on time.
- `game.missions`: the messages, clues and hints of each mission.
- `break/finished`, which may give a hint.
- `player/approached`, when the player walks up to someone.
- `state.story.introduction`, which changes how often Diane checks in, gives the modest player one free clue, and makes coworkers chat more with the joking one. Story sends the change of the opinion itself.

## Provides

- `Chat`: the Deskside window.
- `Visit`: the conversation at the desk. It shows nothing unless `state.people.visitor` has arrived and the player is at the desk.
- `Thought`: the idea after a break.
- Events: `chat/message-received`, `chat/replied`, `chat/read`, `visit/started`, `visit/arrived`, `visit/ended`, `person/went-to`, `opinion/changed`, `mission/hint-given`.

Computer shows the notification for a new message, so that it also appears while Deskside is closed.

## May not touch

Every other folder. Office draws the people, and Story runs both standups.

## Good to know

- Send `visit/arrived` yourself when the story reaches `arrivesAt`. Do not wait for Office.
- After `visit/arrived`, the player cannot look at the monitor or open the notebook until you send `visit/ended`. A player who is away from the desk keeps their phone, and finds the visitor waiting (PPL-3).
- The rules already limit hints: none before the problem is seen, and three per mission. One hint per break is yours to keep.
