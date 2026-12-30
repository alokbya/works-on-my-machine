# People and time

**Owner:** the People and time session (step 4). The clock itself is in `src/core`.

**Covers:** PPL-1 to PPL-8, BRK-1 to BRK-4, the talk with the rubber duck (OFF-8), what people say about a crash (PC-6), the team's opinion in section 8, and DAY-4 in chat.

## Receives

- `clock/minute-passed`, to send messages and visits on time.
- `game.missions`: the messages, clues, commands and hints of each mission.
- `break/finished`, which may give a hint. After too much coffee (BRK-4), the hint waits for the bathroom.
- `computer/crashed` and `computer/ready`. A silence in between costs nothing, and someone mentions it later. A computer that the player turned off (PC-9) is no excuse, and Diane asks about it.
- `pull-request/reviewed`, for what Marcus writes in a pull request (PC-11), and `pull-request/replied` for the player's answer. For some things he asks for a change first, and approves after a push or a reason (PPL-7). He writes nothing after 5 pm. What he merges on Wednesday morning is in Developer tools. `code/reviewed` is the same for a day without pull requests, and he writes in the chat.
- `mission/needs-work`: when merged code does not solve its ticket, or when the test is missing that the ticket asks for, whoever reported the ticket says so in the chat. For a ticket that was closed before the merge, Marcus says it when its pull request was closed or when the build of `master` failed.
- `mission/closed-early`: a few minutes later, Diane or Marcus asks why the pull request is not merged, once per ticket.
- `game.coworkerRequests`, the pull requests that coworkers want to have reviewed today (PC-14), and `coworker-request/reviewed` for the player's review.
- `player/approached`, when the player walks up to someone, and `player/walked-away`, when the two are too far apart to talk.
- `state.story.introduction`, which changes how often Diane checks in, gives the modest player one free clue, and makes coworkers chat more with the joking one. Story sends the change of the opinion itself.

## Provides

- `Chat`: the Deskside window. It fills the box that it gets, from about 560 by 420 pixels.
- `Visit`: talking in person, at the bottom of the view. It shows a visitor when `state.people.visitor` has arrived and the player is at the desk, and a short talk after `player/approached`. The keys 1 to 3 choose an answer, so it also works while the mouse is captured for walking.
- `Thought`: the idea after a break. It waits while the player holds the phone or talks to the duck.
- `Duck`: explaining the problem to the rubber duck. The app shows it while `state.player.holding` is `"duck"`.
- Events: `chat/message-received`, `chat/replied`, `chat/read`, `talk/started` and `talk/ended` around everything that someone says to the player in person, `visit/started`, `visit/arrived`, `visit/ended`, `pull-request/commented`, `coworker-request/opened`, `coworker-request/commented`, `coworker-request/corrected`, `coworker-request/merged`, `person/went-to`, `opinion/changed`, `mission/hint-given`.

Computer shows the notification for a new message, so that it also appears while Deskside is closed.

## May not touch

Every other folder. Office draws the people, and Story runs both standups.

## Files

| File | What it does |
|---|---|
| `timing.ts` | Every number: how often, how long, how much opinion. Tune the day here |
| `words/` | Everything that people say, and what the character thinks |
| `day.ts` | Once per minute, decides what happens next. At most one message or visit |
| `messages.ts` | The chat, the player's replies, Marcus's clues |
| `commands.ts` | The commands that Marcus pastes. A line of a message that starts with `$ ` is a command, and gets a Copy button |
| `pull-requests.ts` | What Marcus writes in a pull request: a request for a change, his approval, and what he thinks of a reason. `words/pull-requests.ts` has the words around his questions, and `words/requested-changes.ts` has what he wants changed, with the player's reasons |
| `review.ts` | Which questions he asks, for a pull request and for the chat of a day without them. Developer tools finds what he can ask about, and `words/review.ts` has the questions |
| `coworker-requests.ts` | The coworkers' own pull requests: who asks when, who answers what, and what happens without the player. `stepsOf` has the whole order. `words/coworker-requests.ts` has the words that fit all of them, and each `request.json` in `content/coworker-requests` has the others |
| `talks.ts` | Talking in person |
| `rubber-duck.ts` | Talking to the duck, and what the player has done for the open ticket |
| `state.ts` | This folder's saved data |

## For the author of a mission

- **`minutes` in `when` is the earliest moment.** Messages keep 5 minutes between them, and nobody writes in the first 7 minutes after standup.
- **A question from Diane with three replies and `clue: false` is a check-in.** It waits until Diane is due: about 13 minutes after the mission starts, and then about 40 minutes after her last question. A low opinion makes this shorter, a high one longer. Two questions per mission are enough. Diane fills longer gaps with general ones, but not when the mission's next question is due within 25 minutes.
- **`clue: true` is never held back by Diane's rhythm**, and arrives after 5 pm too. Other messages that are still waiting at 5 pm, or when the ticket closes, are left out.
- **Only Diane comes to the desk** when a question has no reply, also when that question has `clue: true`. A question from someone else may stay unanswered.
- **The replies on the screen always belong to the last thing that this person wrote.** Diane writes about nothing else until her question is answered or she has come to the desk. When someone else writes again, their older question is over.
- **Clues** go out in order: one for every "I'm stuck", in the chat, at the desk or at Marcus's desk. The modest player gets the first one for free. Write each so that it makes sense alone. Three or more per mission is right, because after the last one Marcus says that he has nothing to add.
- **Hints** need `problemSeen`, and come one per break. A break ends when the player is back at the desk. Deskside keeps the hints under "Notes to self".
- **`words/` already has lines about each mission**: `mission:` in `chatter.ts`, `reactions.conflict` for the merge conflict, and `gwenUseful` in `talks.ts`. Do not write the same clue twice.

## Good to know

- **The duck knows only what the player did**, from events such as `database/queried` and `code/pushed`. Nothing reads the player's sentences. What the character notices is always a skipped step of the work, and never a clue about a ticket.
- **A step of a coworker's pull request is due once a minute, never on every tick.** An event that is sent from inside a listener waits for its turn, so a second look before that would do the same step again. What comes next is counted from the comments that are there already, so nothing about it is saved here.
- **Nobody may ever mention a review that the player did not do.** The opinion changes only when the player's review found a real mistake, once, together with the correction.
- `visit/arrived` comes from here when the story reaches `arrivesAt`. Nobody waits for Office.
- After `visit/arrived`, the player cannot look at the monitor or open the notebook until `visit/ended`. A player who is away from the desk keeps their phone, and finds Diane waiting (PPL-3). Other visitors leave after 3 minutes.
- After `visit/ended` the player still looks at the room. Office lets the player turn back to the monitor.
- To see a visit at once: `game.send({ type: "visit/started", person: "diane", arrivesAt: 545 })`.
- Everything is measured in story time, and no timer is used. So a pause stops it and a reload continues it. After a coffee the clock runs slower. Put a short wait of the player, such as the time to say a sentence, through `wait` in `state.ts`, so that it does not get longer.

## Ticket subjects and invitations

`progress.ts` binds an update to the captured job number and ticket. The routine check-in delay ends on completion or after 30 story minutes. A different push cannot fulfill it. The optional Sam invitation records a due minute and uses the existing drop-in checks. Duck and walk-up conversations keep the ticket they started with. Private state version 3 adds the pending report and invitation. Version 2 upgrades with neither pending.
