import { notBuiltYet } from "../shared/not-built.ts";
import type { DeveloperToolsPart } from "../shared/parts.ts";
import { Placeholder } from "../shared/Placeholder.tsx";

export const developerTools: DeveloperToolsPart<null> = {
  id: "developer-tools",
  stateVersion: 1,
  newState: () => null,
  createServices: () => ({
    csharp: notBuiltYet("csharp"),
    database: notBuiltYet("database"),
    repository: notBuiltYet("repository"),
  }),
  Studio: () => <Placeholder name="Lanternworks Studio" />,
  Rowkeeper: () => <Placeholder name="Rowkeeper" />,
  BuildMule: () => <Placeholder name="Build Mule" />,
};
