// Stores a Brotli and a gzip copy next to each file, at the best setting, as a static host would serve them.

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import zlib from "node:zlib";

// Compression runs on Node's helper threads. Use half the processor, and set this before the first use.
process.env.UV_THREADPOOL_SIZE ??= String(Math.max(4, availableParallelism() >> 1));

const brotli = promisify(zlib.brotliCompress);
const gzip = promisify(zlib.gzip);

function* filesIn(folder) {
  for (const name of readdirSync(folder)) {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) {
      yield* filesIn(path);
    } else if (!/\.(br|gz)$/.test(name)) {
      yield path;
    }
  }
}

export async function compressFolder(folder) {
  await Promise.all([...filesIn(folder)].map(async (path) => {
    // The gzip copy is written last, so it shows that both copies are complete.
    if (existsSync(`${path}.gz`) && statSync(`${path}.gz`).mtimeMs >= statSync(path).mtimeMs) {
      return;
    }
    const bytes = readFileSync(path);
    const [br, gz] = await Promise.all([
      brotli(bytes, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }),
      gzip(bytes, { level: 9 }),
    ]);
    writeFileSync(`${path}.br`, br);
    writeFileSync(`${path}.gz`, gz);
  }));
}
