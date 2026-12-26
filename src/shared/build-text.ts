// Writes a build result the way Lanternworks Studio, Build Mule and the mission checks all show it (PC-2).

import type { Crash, CSharpBuild, Diagnostic } from "./computer.ts";

/** "src/CustomerLookup.Core/Statements/Statement.cs(19,27): error CS0103: The name 'orders' does not exist in the current context" */
export function describeDiagnostic({ file, line, column, severity, code, message }: Diagnostic): string {
  return `${file}(${line},${column}): ${severity} ${code}: ${message}`;
}

/** "InvalidOperationException: Nullable object must have a value." and then the player's own lines. */
export function describeCrash({ exception, message, stackTrace }: Crash): string {
  return [`${exception}: ${message}`, ...stackTrace.split("\n").filter(Boolean).map((line) => `   ${line.trim()}`)]
    .join("\n");
}

export function describeBuild({ diagnostics, tests, reason }: CSharpBuild): string {
  const lines = diagnostics.map(describeDiagnostic);
  for (const { name, crash } of tests) {
    lines.push(crash ? `FAIL ${name}\n${describeCrash(crash)}` : `PASS ${name}`);
  }
  if (reason) {
    lines.push(reason);
  }
  return lines.join("\n");
}
