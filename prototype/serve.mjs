// A static file server that behaves like a simple web host. It runs no game code and no player code.
//   node serve.mjs [--port 5173] [--encoding br|gzip] [--mbps 10] [--root dist]
// --encoding sets the only compression the host offers. --mbps limits the total download speed.

import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, sep } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".css": "text/css; charset=utf-8",
  ".sql": "text/plain; charset=utf-8",
  ".cs": "text/plain; charset=utf-8",
  ".wasm": "application/wasm",
};

const suffixes = { br: ".br", gzip: ".gz" };

export function serve({ port = 0, encoding = "br", mbps = 0, root } = {}) {
  const folder = root ?? join(dirname(fileURLToPath(import.meta.url)), "dist");
  const bytesPerMillisecond = (mbps * 1e6) / 8 / 1000;
  let lineFreeAt = 0;
  let bytesSent = 0;

  // All responses share one line, so parallel downloads do not get more than the limit together.
  const throttle = () => new Transform({
    transform(chunk, _encoding, done) {
      const now = performance.now();
      lineFreeAt = Math.max(lineFreeAt, now) + chunk.length / bytesPerMillisecond;
      setTimeout(done, lineFreeAt - now, null, chunk);
    },
  });

  const server = createServer(async (request, response) => {
    const url = new URL(request.url, "http://localhost");
    let path = normalize(join(folder, decodeURIComponent(url.pathname)));
    if (path.endsWith(sep)) {
      path = join(path, "index.html");
    }
    try {
      if (!path.startsWith(folder + sep) || request.method !== "GET") {
        throw new Error("not served");
      }
      const headers = {
        "Content-Type": types[extname(path)] ?? "application/octet-stream",
        // Fingerprinted .NET files never change. Everything else is checked again on each visit.
        "Cache-Control": /\.[a-z0-9]{10}\.(wasm|js|dat|dll)$/.test(path) ? "public, max-age=31536000, immutable" : "no-cache",
        "Vary": "Accept-Encoding",
      };
      let file = path;
      if (suffixes[encoding] && request.headers["accept-encoding"]?.includes(encoding)) {
        file = path + suffixes[encoding];
        headers["Content-Encoding"] = encoding;
      }
      const { size, mtimeMs } = statSync(file);
      headers["Content-Length"] = size;
      headers["ETag"] = `"${size.toString(36)}-${Math.round(mtimeMs).toString(36)}-${encoding}"`;
      if (request.headers["if-none-match"] === headers.ETag) {
        response.writeHead(304, headers).end();
        return;
      }
      response.writeHead(200, headers);
      const stages = [createReadStream(file, { highWaterMark: 16 * 1024 })];
      if (mbps > 0) {
        stages.push(throttle());
      }
      await pipeline(...stages, response);
      bytesSent += size;
    } catch {
      if (!response.headersSent) {
        response.writeHead(404).end("Not found");
      }
    }
  });

  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => resolve({
      url: `http://127.0.0.1:${server.address().port}/`,
      bytesSent: () => bytesSent,
      close: () => {
        server.closeAllConnections();
        server.close();
      },
    }));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const option = (name, fallback) => {
    const index = process.argv.indexOf(`--${name}`);
    return index < 0 ? fallback : process.argv[index + 1];
  };
  const { url } = await serve({
    port: Number(option("port", 5173)),
    encoding: option("encoding", "br"),
    mbps: Number(option("mbps", 0)),
    root: option("root", undefined),
  });
  console.log(`Serving ${url}`);
}
