// Draws the Markdown of a page: links that stay inside the game, colored code that can be copied, and simple tables.

import { isValidElement, type ReactElement, type ReactNode, useEffect, useRef, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import { useGameState } from "../shared/hooks.ts";
import { colorCode } from "./highlight.ts";
import css from "./Markdown.module.css";
import { Link } from "./navigation.tsx";

/** Puts text on the player's real clipboard. Older browsers and embedded pages refuse the first way. */
async function copy(text: string, element: HTMLElement): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    getSelection()?.selectAllChildren(element);
    document.execCommand("copy");
  }
}

function CodeBlock({ code, language }: { readonly code: string; readonly language: string }) {
  const element = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);
  const paused = useGameState((state) => state.clock.paused);
  useEffect(() => {
    if (!copied || paused) {
      return undefined;
    }
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied, paused]);
  return (
    <div className={css.block}>
      <pre data-language={language} tabIndex={0}>
        <code ref={element}>
          {colorCode(code, language).map(({ text, color }, index) => <span key={index} className={color ? css[color] : undefined}>{text}</span>)}
        </code>
      </pre>
      <button type="button" className={css.copy} onClick={() => void copy(code, element.current!).then(() => setCopied(true))}>
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

/** Markdown inside one line, such as a table cell or a comment. */
export function Inline({ children }: { readonly children: string }) {
  return <ReactMarkdown components={inlineComponents}>{children}</ReactMarkdown>;
}

/** A code block with the language "table": one line per row, and the headings first. "\|" is an ordinary bar. */
function Table({ text }: { readonly text: string }) {
  const [headings = [], ...rows] = text.split("\n").map((line) => line.split(/(?<!\\)\|/).map((cell) => cell.replaceAll("\\|", "|").trim()));
  return (
    <div className={css.scroll}>
      <table>
        <thead><tr>{headings.map((cell, index) => <th key={index} scope="col"><Inline>{cell}</Inline></th>)}</tr></thead>
        <tbody>
          {rows.map((cells, row) => <tr key={row}>{cells.map((cell, index) => <td key={index}><Inline>{cell}</Inline></td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

const components: Components = {
  a: ({ href = "", children }) => <Link to={href}>{children}</Link>,
  pre: ({ children }) => {
    const { className = "", children: text } = isValidElement(children)
      ? (children as ReactElement<{ className?: string; children?: ReactNode }>).props
      : { children };
    const language = className.replace("language-", "");
    const code = String(text).replace(/\n$/, "");
    return language === "table" ? <Table text={code} /> : <CodeBlock code={code} language={language} />;
  },
};

const inlineComponents: Components = { ...components, p: ({ children }) => children };

export function Markdown({ children }: { readonly children: string }) {
  return <ReactMarkdown components={components}>{children}</ReactMarkdown>;
}
