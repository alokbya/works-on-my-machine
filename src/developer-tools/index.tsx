import type { CSharpCompiler } from "../shared/computer.ts";
import { notBuiltYet } from "../shared/not-built.ts";
import type { DeveloperToolsPart } from "../shared/parts.ts";
import { Placeholder } from "../shared/Placeholder.tsx";

export const developerTools: DeveloperToolsPart<null> = {
  id: "developer-tools",
  stateVersion: 1,
  newState: () => null,
  createServices: () => ({
    csharp: notBuiltYet<CSharpCompiler>("csharp", { start: async () => {} }), // Nothing to download, so Story does not have to wait.
    database: notBuiltYet("database"),
    repository: notBuiltYet("repository"),
  }),
  Studio: () => <Placeholder name="Lanternworks Studio" />,
  Rowkeeper: () => <Placeholder name="Rowkeeper" />,
  BuildMule: () => <Placeholder name="Build Mule" />,
};
