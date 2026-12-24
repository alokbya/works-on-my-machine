/** Runs named checks, prints one line for each, and sets the exit code at the end. */
export function createReport() {
  let passed = 0;
  let failed = 0;
  return {
    async check(name: string, action: () => unknown): Promise<void> {
      try {
        await action();
        passed++;
        console.log(`pass  ${name}`);
      } catch (error) {
        failed++;
        console.log(`FAIL  ${name}`);
        console.log(String(error instanceof Error ? error.message : error).replace(/^/gm, "        "));
      }
    },
    finish(): void {
      console.log(`${passed} passed, ${failed} failed`);
      process.exitCode = failed > 0 || passed === 0 ? 1 : 0;
    },
  };
}
