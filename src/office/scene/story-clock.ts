// The story's clock moves four times per second. This one moves with every picture and stays next to it.

import { clockPace, type GameState } from "../../shared/state.ts";
import { STAGES } from "../../shared/story.ts";
import { REAL_MS_PER_STORY_MINUTE } from "../../shared/time.ts";

const FARTHEST = 0.08;

export class SmoothClock {
  minutes = -1;

  /** While the story's clock stands still, for example at 5 pm, people may still finish their way. */
  update(state: GameState, seconds: number): number {
    const { clock, story } = state;
    if (clock.paused && this.minutes >= 0) {
      return this.minutes;
    }
    this.minutes += ((seconds * 1000) / REAL_MS_PER_STORY_MINUTE) * clockPace(state);
    if (STAGES[story.stage].clockRuns ? Math.abs(this.minutes - clock.minutes) > FARTHEST : this.minutes < clock.minutes || this.minutes > clock.minutes + 5) {
      this.minutes = clock.minutes;
    }
    return this.minutes;
  }
}
