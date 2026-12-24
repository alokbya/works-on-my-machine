# Phone game

**Owner:** the Phone game session (step 4).

**Covers:** OFF-6, *Pigeon Commute*.

## Receives

- `paused`, `bestScore`, `onFinished` and `onClose`. It needs nothing else from the game.

## Provides

- `PhoneGame`: the phone in the player's hand, with the game on it. Call `onFinished` with the score after each round, and `onClose` when the player puts the phone away.

## May not touch

Every other folder. The best score is part of the shared state and is saved there.

## Good to know

- The story's clock keeps running while the player plays. Playing costs time, which is the point.
- The phone game has the keyboard while it is open. Stop listening when it closes, and while `paused` is true.
- Names, art and sounds must be original and may not resemble an existing game (firm rule 4).
