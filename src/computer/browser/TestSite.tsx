// The bank's test site: runs the deployed commit for one address, and shows the page or the server's error.

import { type ReactNode, useEffect, useState } from "react";
import { describeCrash, describeDiagnostic } from "../../shared/build-text.ts";
import type { SiteResponse, SourceFiles } from "../../shared/computer.ts";
import { useGame, useGameState, useParts } from "../../shared/hooks.ts";
import styles from "./Browser.module.css";

interface Answer {
  readonly files: SourceFiles;
  readonly response: SiteResponse | { readonly kind: "server down"; readonly reason: string };
  readonly path: string;
}

interface Props {
  readonly path: string;
  /** Another number opens the same page again. */
  readonly visit: number;
  readonly onNavigate: (path: string) => void;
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

function BankPage({ answer: { files, response, path }, onNavigate }: { readonly answer: Answer } & Pick<Props, "onNavigate">) {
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
          />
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
    case "server down":
      return <ServerError title="The server did not start" text={`${response.reason} Reload the page to try again.`} />;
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

export function TestSite({ path, visit, onNavigate }: Props) {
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
      // The commit from right now. A page that is already open stays as it is after a new deployment, until a reload.
      const files = await repository.filesAt(game.getState().computer.deployed!);
      return { path, files, response: await csharp.openPage(files, await database.copy(), path) };
    }
    setLoading(true);
    open().catch((error: unknown): Answer => {
      console.warn("The test site did not answer.", error);
      return { path, files: {}, response: { kind: "server down", reason: error instanceof Error ? error.message : String(error) } };
    }).then((next) => {
      if (!left) {
        setAnswer(next);
        setLoading(false);
        if (next.response.kind !== "server down") {
          game.send({ type: "site/page-opened", path, crashed: next.response.kind === "crashed" });
        }
      }
    });
    return () => { left = true; };
  }, [game, path, visit, starting]);

  // The old page stays until the new one is there, as in a real browser. The preview then keeps its frame.
  return (
    <>
      {loading && <div className={styles.progress} role="progressbar" aria-label="Loading the page" />}
      {answer ? <BankPage answer={answer} onNavigate={onNavigate} /> : <p className={styles.loading}>Waiting for the test server…</p>}
    </>
  );
}
