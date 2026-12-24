import { join } from "node:path";
import { build, type Plugin } from "vite";
import { gamePolicyTag, reactFramePolicyTag } from "./security-policy.ts";

/** Puts the security policy into the game's page, in development too, so that mistakes show up early. */
export function securityPolicy(): Plugin {
  return {
    name: "security-policy",
    transformIndexHtml: (html, { server }) =>
      html.replace("<!-- security policy -->", () => gamePolicyTag(server !== undefined)),
  };
}

/**
 * Builds the page inside the React preview's sandboxed frame from src/react-preview/frame/main.ts.
 *
 * The sandbox gives the frame no origin, so the browser refuses to load ordinary modules into it from most web hosts.
 * That is why the frame gets one self-contained script of its own.
 */
export function reactFrame(projectFolder: string): Plugin {
  const page = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Page preview</title>
    ${reactFramePolicyTag}
  </head>
  <body>
    <div id="root"></div>
    <script src="./react-preview-frame.js"></script>
  </body>
</html>
`;

  async function bundleScript(mode: string): Promise<string> {
    const result = await build({
      configFile: false,
      root: projectFolder,
      mode,
      logLevel: "error",
      define: { "process.env.NODE_ENV": JSON.stringify(mode) },
      build: {
        write: false,
        lib: {
          entry: join(projectFolder, "src/react-preview/frame/main.ts"),
          formats: ["iife"],
          name: "ReactPreviewFrame",
        },
      },
    });
    const [output] = Array.isArray(result) ? result : [result];
    if (!output || !("output" in output)) {
      throw new Error("The React preview's frame was not built.");
    }
    return output.output[0].code;
  }

  return {
    name: "react-frame",
    async generateBundle() {
      this.emitFile({ type: "asset", fileName: "react-preview-frame.html", source: page });
      this.emitFile({ type: "asset", fileName: "react-preview-frame.js", source: await bundleScript("production") });
    },
    configureServer(server) {
      server.middlewares.use("/react-preview-frame.html", (_request, response) => {
        response.setHeader("Content-Type", "text/html; charset=utf-8").end(page);
      });
      server.middlewares.use("/react-preview-frame.js", (_request, response, next) => {
        bundleScript("development").then(
          (code) => response.setHeader("Content-Type", "text/javascript; charset=utf-8").end(code),
          next,
        );
      });
    },
  };
}
