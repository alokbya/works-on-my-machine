// Uses each library from section 9 of INTENT.md once, in the browser and under the game's security policy.
// This page is not part of the game. checks/libraries/check.ts opens it and reads the results.

import { RoundedBox } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Physics, type RapierRigidBody, RigidBody } from "@react-three/rapier";
import sqlite3InitModule from "@sqlite.org/sqlite-wasm";
import { Buffer } from "buffer";
import git from "isomorphic-git";
import * as monaco from "monaco-editor/editor/editor.api";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";
import "monaco-editor/languages/definitions/csharp/register";
import { useRef } from "react";
import { createRoot } from "react-dom/client";
import Markdown from "react-markdown";
import ts from "typescript";
import { createMemoryFileSystem } from "./memory-files.ts";

declare global {
  interface Window {
    libraryResults: Record<string, string>;
  }
}
window.libraryResults = {};

const container = (height: number): HTMLElement => {
  const element = document.createElement("div");
  element.style.height = `${height}px`;
  document.body.append(element);
  return element;
};

const checks: Record<string, () => Promise<string> | string> = {
  "Three.js, React Three Fiber, drei and Rapier": () => new Promise((resolve) => {
    function FallingBox() {
      const body = useRef<RapierRigidBody>(null);
      useFrame(() => {
        if ((body.current?.translation().y ?? 0) < -0.1) {
          resolve("a box falls");
        }
      });
      return <RigidBody ref={body}><RoundedBox><meshBasicMaterial /></RoundedBox></RigidBody>;
    }
    createRoot(container(200)).render(<Canvas><Physics><FallingBox /></Physics></Canvas>);
  }),

  "Monaco": async () => {
    globalThis.MonacoEnvironment = { getWorker: () => new EditorWorker() };
    const model = monaco.editor.createModel("public class Account { }", "csharp");
    monaco.editor.create(container(100), { model });
    const html = await monaco.editor.colorize("public", "csharp", {});
    // Comparing two texts happens in Monaco's own background worker, so this proves that the worker runs.
    const other = monaco.editor.createModel("public class Customer { }", "csharp");
    const comparison = monaco.editor.createDiffEditor(container(100));
    const compared = new Promise<void>((resolve) => comparison.onDidUpdateDiff(resolve));
    comparison.setModel({ original: model, modified: other });
    await compared;
    return /class="mtk\d+/.test(html) && comparison.getLineChanges()?.length === 1 ? "colors C# and compares files" : `failed: ${html}`;
  },

  "TypeScript": () => {
    const { outputText, diagnostics } = ts.transpileModule("export const Row = (p: { n: number }) => <td>{p.n}</td>;", {
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
      reportDiagnostics: true,
    });
    return diagnostics?.length === 0 && outputText.includes("jsx") ? `version ${ts.version} compiles TSX` : outputText;
  },

  "SQLite": async () => {
    const sqlite = await sqlite3InitModule();
    const database = new sqlite.oo1.DB(":memory:");
    return database.selectValue("SELECT 'reads ' || 1 || ' value'") as string;
  },

  "isomorphic-git": async () => {
    globalThis.Buffer ??= Buffer; // isomorphic-git expects this part of Node, which browsers do not have.
    const fs = createMemoryFileSystem();
    const author = { name: "Alex", email: "alex@thirdprairie.example" };
    await git.init({ fs, dir: "/", defaultBranch: "master" });
    await fs.promises.writeFile("/Greeting.cs", "class Greeting { }");
    await git.add({ fs, dir: "/", filepath: "Greeting.cs" });
    const commit = await git.commit({ fs, dir: "/", message: "Add the greeting", author });
    const [latest] = await git.log({ fs, dir: "/" });
    return latest?.oid === commit ? "commits and reads the log" : "failed";
  },

  "react-markdown": async () => {
    const element = container(50);
    createRoot(element).render(<Markdown>{"Never mind, **fixed it**."}</Markdown>);
    await new Promise((resolve) => setTimeout(resolve, 100));
    return element.querySelector("strong")?.textContent === "fixed it" ? "draws Markdown" : element.innerHTML;
  },

  "The React preview's sandboxed frame": () => new Promise((resolve) => {
    window.addEventListener("message", ({ data, origin }) => {
      if ((data as { type?: string }).type === "ready") {
        resolve(origin === "null" ? "loads without an origin" : `failed: it has the origin ${origin}`);
      }
    });
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.src = "./react-preview-frame.html";
    container(200).append(frame);
  }),
};

for (const [name, check] of Object.entries(checks)) {
  Promise.resolve().then(check).then(
    (result) => { window.libraryResults[name] = result; },
    (error: unknown) => { window.libraryResults[name] = `failed: ${String(error)}`; },
  );
}
