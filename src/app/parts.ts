// The only file that imports from every folder.

import { computer } from "../computer/index.tsx";
import { developerTools } from "../developer-tools/index.tsx";
import { inventedWeb } from "../invented-web/index.tsx";
import { music } from "../music/index.tsx";
import { office } from "../office/index.tsx";
import { peopleAndTime } from "../people-and-time/index.tsx";
import { phoneGame } from "../phone-game/index.tsx";
import { reactPreview } from "../react-preview/index.tsx";
import type { Parts } from "../shared/parts.ts";
import { story } from "../story/index.tsx";

export const parts: Parts = {
  story,
  computer,
  developerTools,
  reactPreview,
  office,
  peopleAndTime,
  inventedWeb,
  phoneGame,
  music,
};
