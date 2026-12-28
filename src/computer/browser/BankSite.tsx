// The bank's app in the Browser window: runs the code for one address, and shows the page or the server's error. The test
// site runs the deployed commit. The player's own machine runs whatever is in the editor.

import { type ReactNode, useEffect, useState } from "react";
import { describeCrash, describeDiagnostic } from "../../shared/build-text.ts";
import type { Services, SiteResponse, SourceFiles } from "../../shared/computer.ts";
import type { MenuPlace } from "../../shared/context-menu.ts";
import { useGame, useGameState, useParts } from "../../shared/hooks.ts";
import { LOCAL_SITE, type TEST_SITE } from "../../shared/state.ts";
import styles from "./Browser.module.css";

export type Site = typeof TEST_SITE | typeof LOCAL_SITE;

interface Answer {
  readonly files: SourceFiles;
  readonly response: SiteResponse | { readonly kind: "server down"; readonly reason: string };
  readonly path: string;
}

interface Props {
  readonly site: Site;
  readonly path: string;
  /** Another number opens the same page again. */
  readonly visit: number;
  readonly onNavigate: (path: string) => void;
  readonly onRightClick: (place: MenuPlace) => void;
}

/** Build Mule lets no mistake in the TypeScript through to the test site. On the player's machine nobody has looked yet. */
async function openLocalPage({ csharp, react, database }: Services, files: SourceFiles, path: string): Promise<SiteResponse> {
  const [response, found] = await Promise.all([csharp.openPage(files, await database.copy(), path), react.check(files)]);
  const errors = found.filter(({ severity }) => severity === "error");
  return errors.length === 0
    ? response
    : { kind: "did not compile", diagnostics: [...response.kind === "did not compile" ? response.diagnostics : [], ...errors] };
}

interface ErrorProps {
  readonly site: Site;
  readonly title: string;
  readonly text: string;
  readonly children?: ReactNode;
}

function ServerError({ site, title, text, children }: ErrorProps) {
  return (
    <div className={styles.serverError} role="alert">
      <h1>Server error in “Customer lookup”</h1>
      <h2>{title}</h2>
      <p>{text}</p>
      {children}
      <footer>
        Third Prairie intranet server 4.2, {site === LOCAL_SITE
          ? "your machine. Nobody else can see this page. Enjoy it while it lasts."
          : "test environment. Customers never see this page. Staff see it constantly."}
      </footer>
    </div>
  );
}

/** The window of the program that serves the pages. There, Program.cs and everything after it can print. */
function ServerWindow({ output }: { readonly output: string }) {
  const lines = output.trimEnd().split("\n");
  return (
    <details className={styles.server}>
      <summary><strong>CustomerLookup.Server.exe</strong> <code>{lines.at(-1)}</code></summary>
      <pre aria-label="What the server printed">{lines.join("\n")}</pre>
    </details>
  );
}

function BankPage({ site, answer: { files, response, path }, onNavigate, onRightClick }: { readonly answer: Answer } & Pick<Props, "site" | "onNavigate" | "onRightClick">) {
  const { reactPreview } = useParts();
  const [pageError, setPageError] = useState<{ readonly text: string; readonly on: Answer["response"] } | null>(null);
  switch (response.kind) {
    case "page":
      return (
        <div className={styles.bankPage}>
          {pageError?.on === response && (
            <div className={styles.pageError} role="alert"><strong>This page stopped working.</strong> <code>{pageError.text}</code></div>
          )}
          <reactPreview.Preview
            files={files}
            view={response.view}
            data={response.data}
            onNavigate={onNavigate}
            onError={(text) => setPageError({ text, on: response })}
            onRightClick={onRightClick}
          />
        </div>
      );
    case "crashed":
      return (
        <ServerError site={site} title={`${response.crash.exception}: ${response.crash.message}`} text="An exception was thrown while the server was making this page, and nobody caught it.">
          <h3>Stack trace</h3>
          <pre>{describeCrash(response.crash)}</pre>
        </ServerError>
      );
    case "stopped":
      return <ServerError site={site} title="The page took too long" text={response.reason} />;
    case "server down":
      return <ServerError site={site} title="The server did not start" text={`${response.reason} Reload the page to try again.`} />;
    case "did not compile":
      return (
        <ServerError site={site} title="The code does not compile" text="The server could not start the app.">
          <pre>{response.diagnostics.map(describeDiagnostic).join("\n")}</pre>
        </ServerError>
      );
    case "not found":
      return (
        <div className={styles.notFound}>
          <h1>404: there is no page here</h1>
          <p>The customer lookup does not know the address <code>{path}</code>.</p>
          <p><button type="button" onClick={() => onNavigate("/customers")}>Go to all customers</button></p>
        </div>
      );
  }
}

export function BankSite({ site, path, visit, onNavigate, onRightClick }: Props) {
  const game = useGame();
  const starting = useGameState((state) => state.computer.deployed === null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (starting) {
      return;
    }
    let left = false;
    async function open(): Promise<Answer> {
      const { repository, database, csharp } = game.services;
      if (site === LOCAL_SITE) {
        const files = await repository.workingFiles();
        return { path, files, response: await openLocalPage(game.services, files, path) };
      }
      // The commit from right now. A page that is already open stays as it is after a new deployment, until a reload.
      const files = await repository.filesAt(game.getState().computer.deployed!);
      return { path, files, response: await csharp.openPage(files, await database.copy(), path) };
    }
    setLoading(true);
    open().catch((error: unknown): Answer => {
      console.warn(`${site} did not answer.`, error);
      return { path, files: {}, response: { kind: "server down", reason: error instanceof Error ? error.message : String(error) } };
    }).then((next) => {
      if (!left) {
        setAnswer(next);
        setLoading(false);
        if (next.response.kind !== "server down" && next.response.kind !== "did not compile") {
          game.send({ type: "site/page-opened", path, crashed: next.response.kind === "crashed" });
        }
      }
    });
    return () => { left = true; };
  }, [game, site, path, visit, starting]);

  // The old page stays until the new one is there, as in a real browser. The preview then keeps its frame.
  return (
    <div className={styles.site}>
      {site === LOCAL_SITE && <p className={styles.local}>Your machine: the code in Lanternworks Studio, pushed or not. Reload the page after a change.</p>}
      <div className={styles.content}>
        {loading && <div className={styles.progress} role="progressbar" aria-label="Loading the page" />}
        {answer ? <BankPage site={site} answer={answer} onNavigate={onNavigate} onRightClick={onRightClick} /> : <p className={styles.loading}>Waiting for {site === LOCAL_SITE ? "your machine" : "the test server"}…</p>}
      </div>
      {site === LOCAL_SITE && answer && "output" in answer.response && answer.response.output && <ServerWindow output={answer.response.output} />}
    </div>
  );
}
