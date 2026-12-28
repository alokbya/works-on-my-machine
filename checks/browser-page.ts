// Opens a website in the installed Chrome and collects everything that goes wrong on the page.
// WOMM_BROWSER=msedge uses Edge.

import { type BrowserContextOptions, chromium, type ConsoleMessage, type Page } from "playwright-core";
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

/** Opens a built folder on this computer. */
export async function openSite(outDir: string): Promise<OpenedSite> {
  const server = await preview({
    root: projectFolder,
    configFile: false,
    appType: "mpa",
    logLevel: "error",
    build: { outDir },
    preview: { host: "127.0.0.1", port: 0, strictPort: false },
  });
  const site = await openAddress(server.resolvedUrls!.local[0]!);
  return {
    ...site,
    async close() {
      await site.close();
      await server.close();
    },
  };
}

export interface OpenOptions {
  /** Without 3D, the office is plain buttons, also on the real website. */
  readonly with3D?: boolean;
  /** Errors that do not come from the game. */
  readonly ignore?: (message: ConsoleMessage) => boolean;
}

/** Opens a website that is already running. */
export async function openAddress(url: string, { with3D = true, ignore = () => false }: OpenOptions = {}): Promise<OpenedSite> {
  const browser = await chromium.launch({
    channel: process.env["WOMM_BROWSER"] ?? "chrome",
    headless: true,
    // Draws the 3D scene without a graphics card, as on GitHub's computers.
    args: [with3D ? "--enable-unsafe-swiftshader" : "--disable-3d-apis"],
  });
  return {
    url,
    async visit(options) {
      const context = await browser.newContext(options);
      const page = await context.newPage();
      const problems: string[] = [];
      // Blocked requests and broken security rules also arrive here, as errors in the console.
      page.on("console", (message) => message.type() === "error" && !ignore(message) && problems.push(message.text()));
      page.on("pageerror", (error) => problems.push(String(error)));
      page.on("request", (request) => {
        if (!request.url().startsWith(url) && !/^(data|blob):/.test(request.url())) {
          problems.push(`The page asked another site: ${request.url()}`);
        }
      });
      return { page, problems };
    },
    close: () => browser.close(),
  };
}
