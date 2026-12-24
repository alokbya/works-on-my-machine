// The bank's test site: runs the deployed commit for one address, and shows the page or the server's error.

import { type ReactNode, useEffect, useState } from "react";
import { describeCrash, describeDiagnostic } from "../../shared/build-text.ts";
import type { SiteResponse, SourceFiles } from "../../shared/computer.ts";
import { useGame, useGameState, useParts } from "../../shared/hooks.ts";
import styles from "./Browser.module.css";

interface Answer {
  readonly path: string;
  readonly files: SourceFiles;
  readonly response: SiteResponse;
}

function ServerError({ title, text, children }: { readonly title: string; readonly text: string; readonly children?: ReactNode }) {
  return (
    <div className={styles.serverError} role="alert">
      <h1>Server error in “Customer lookup”</h1>
      <h2>{title}</h2>
      <p>{text}</p>
      {children}
      <footer>Third Prairie intranet server 4.2, test environment. Customers never see this page. Staff see it constantly.</footer>
    </div>
  );
}

export function TestSite({ path, onNavigate }: { readonly path: string; readonly onNavigate: (path: string) => void }) {
  const game = useGame();
  const { reactPreview } = useParts();
  const waiting = useGameState((state) => state.computer.deployed === null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  useEffect(() => {
    if (waiting) {
      return;
    }
    let left = false;
    setFailure(null);
    setPageError(null);
    async function open(): Promise<void> {
      const { repository, database, csharp } = game.services;
      // The commit from right now. A page that is already open stays as it is after a new deployment, until a reload.
      const files = await repository.filesAt(game.getState().computer.deployed!);
      const response = await csharp.openPage(files, await database.copy(), path);
      if (!left) {
        setAnswer({ path, files, response });
        game.send({ type: "site/page-opened", path, crashed: response.kind === "crashed" });
      }
    }
    open().catch((error: unknown) => {
      if (!left) {
        console.warn(error);
        setFailure(error instanceof Error ? error.message : String(error));
      }
    });
    return () => { left = true; };
  }, [game, path, waiting]);

  if (failure) {
    return <ServerError title="The server did not start" text={`${failure} Reload the page to try again.`} />;
  }
  if (!answer || answer.path !== path) {
    return <p className={styles.loading}>Waiting for the test server…</p>;
  }
  const { response, files } = answer;
  switch (response.kind) {
    case "page":
      return (
        <div className={styles.bankPage}>
          {pageError && (
            <div className={styles.pageError} role="alert"><strong>This page stopped working.</strong> <code>{pageError}</code></div>
          )}
          <reactPreview.Preview files={files} view={response.view} data={response.data} onNavigate={onNavigate} onError={setPageError} />
        </div>
      );
    case "crashed":
      return (
        <ServerError title={`${response.crash.exception}: ${response.crash.message}`} text="An exception was thrown while the server was making this page, and nobody caught it.">
          <h3>Stack trace</h3>
          <pre>{describeCrash(response.crash)}</pre>
        </ServerError>
      );
    case "stopped":
      return <ServerError title="The page took too long" text={response.reason} />;
    case "did not compile":
      return (
        <ServerError title="The code does not compile" text="The server could not start the app.">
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
