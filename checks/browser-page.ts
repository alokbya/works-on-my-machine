// Opens a built website in the installed Chrome and collects everything that goes wrong on the page.
// WOMM_BROWSER=msedge uses Edge.

import { type BrowserContextOptions, chromium, type Page } from "playwright-core";
import { preview } from "vite";
import { projectFolder } from "./files.ts";

export interface OpenedSite {
  readonly url: string;
  /** Opens a separate visitor with an empty browser profile. */
  visit(options?: BrowserContextOptions): Promise<{ page: Page; problems: string[] }>;
  close(): Promise<void>;
}

/**
 * The same site, whose visitors get the office as plain buttons. Without a graphics card, several 3D offices at the same
 * time leave no processor for anything else. Only the build for the checks listens to this.
 */
export function withPlainOffice(site: OpenedSite): OpenedSite {
  return {
    ...site,
    async visit(options) {
      const visitor = await site.visit(options);
      await visitor.page.context().addInitScript(() => {
        window.plainOffice = true;
      });
      return visitor;
    },
  };
}

export async function openSite(outDir: string): Promise<OpenedSite> {
  const server = await preview({
    root: projectFolder,
    configFile: false,
    appType: "mpa",
    logLevel: "error",
    build: { outDir },
    preview: { host: "127.0.0.1", port: 0, strictPort: false },
  });
  const url = server.resolvedUrls!.local[0]!;
  const browser = await chromium.launch({
    channel: process.env["WOMM_BROWSER"] ?? "chrome",
    headless: true,
    // Draws the 3D scene without a graphics card, as on GitHub's computers.
    args: ["--enable-unsafe-swiftshader"],
  });
  return {
    url,
    async visit(options) {
      const context = await browser.newContext(options);
      const page = await context.newPage();
      const problems: string[] = [];
      // Blocked requests and broken security rules also arrive here, as errors in the console.
      page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
      page.on("pageerror", (error) => problems.push(String(error)));
      page.on("request", (request) => {
        if (!request.url().startsWith(url) && !/^(data|blob):/.test(request.url())) {
          problems.push(`The page asked another site: ${request.url()}`);
        }
      });
      return { page, problems };
    },
    async close() {
      await browser.close();
      await server.close();
    },
  };
}
