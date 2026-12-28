// Which design draws which website. site-names.ts has the names.

import { CodeAttic, CozyLadle, FrontendWeather, Northwharf, NullTerminated, PeakChadwick, RowsAndRegrets, Sourdough } from "./blogs.tsx";
import { BuildMule, GitBook, Handbook, OstlerCollege, PlainSql, ReactFieldGuide } from "./documentation.tsx";
import { HeapUnderflow } from "./HeapUnderflow.tsx";
import { Packhouse, RungsManual } from "./packages.tsx";
import type { SiteDesign } from "./site.tsx";
import {
  BracketeerShop, Clackforum, Clickorama, CountyElevators, DalesSandwiches, DunmoreLedger, PigeonClub, TrailConditions, VernsWeather,
} from "./small-sites.tsx";

export const siteDesigns: Readonly<Record<string, SiteDesign>> = {
  "heapunderflow.example": HeapUnderflow,
  "csharp-handbook.example": Handbook,
  "plainsql.example": PlainSql,
  "gitfordeadlines.example": GitBook,
  "buildmule.example": BuildMule,
  "packhouse.example": Packhouse,
  "rungs.example": RungsManual,
  "reactfieldguide.example": ReactFieldGuide,
  "cs.ostler.example": OstlerCollege,
  "gordscodeattic.example": CodeAttic,
  "semicolonsandsourdough.example": Sourdough,
  "northwharf-consulting.example": Northwharf,
  "rowsandregrets.example": RowsAndRegrets,
  "frontendweather.example": FrontendWeather,
  "nullterminated.example": NullTerminated,
  "thecozyladle.example": CozyLadle,
  "peakchadwick.example": PeakChadwick,
  "tricountypigeons.example": PigeonClub,
  "dalessandwiches.example": DalesSandwiches,
  "clackforum.example": Clackforum,
  "hollowcreektrail.example": TrailConditions,
  "vernsweather.example": VernsWeather,
  "bracketeer.example": BracketeerShop,
  "clickorama.example": Clickorama,
  "elevators.dunmorecounty.example": CountyElevators,
  "dunmoreledger.example": DunmoreLedger,
};
