// Every piece of TypeScript, JavaScript and React on the pages goes through the real compiler with the strict rules of
// the bank's code, and then runs. What a page calls wrong must be wrong in the way that it says.

import { renderToStaticMarkup } from "react-dom/server";
import * as React from "react";
import ts from "typescript";
import { expect, it } from "vitest";
import { allText, readBlocks, untested } from "./blocks.ts";

const options: ts.CompilerOptions = {
  strict: true, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler, noEmit: true, types: ["react"],
};
const host = ts.createCompilerHost(options);
const libraries = new Map<string, ts.SourceFile | undefined>();
const FILE = "page-sample.tsx";

/** The error messages, each with its code. */
function compile(code: string): string[] {
  const program = ts.createProgram([FILE], options, {
    ...host,
    fileExists: (name) => name.endsWith(FILE) || host.fileExists(name),
    getSourceFile: (name, target) => {
      if (name.endsWith(FILE)) {
        return ts.createSourceFile(name, `import * as React from "react";\n${code}\nexport {};`, target, true);
      }
      if (!libraries.has(name)) {
        libraries.set(name, host.getSourceFile(name, target));
      }
      return libraries.get(name);
    },
  });
  const file = program.getSourceFile(FILE);
  return [...program.getSyntacticDiagnostics(file), ...program.getSemanticDiagnostics(file)]
    .map(({ code: number, messageText }) => `TS${number}: ${typeof messageText === "string" ? messageText : messageText.messageText}`);
}

/** Runs the code, even if it does not compile, and gives the value of `result`. */
function run(code: string, result: string): unknown {
  const script = ts.transpile(`${code}\nconst result = (${result}\n);`, { ...options, module: ts.ModuleKind.None });
  return new Function("React", `${script}\nreturn result;`)(React);
}
const render = (code: string, element: string) => renderToStaticMarkup(run(code, element) as React.ReactNode);

it("Frontend Weather: the column needs a type, and then it works", () => {
  const [heading, cell, format] = readBlocks("frontendweather.example/one-more-column", "jsx");
  const list = (type: string, helper: string) => `
    interface Customer { id: number; ${type} }
    ${helper}
    function List(props: { customers: Customer[] }) {
      return <table><thead><tr>${heading}</tr></thead><tbody>{props.customers.map((customer) => <tr key={customer.id}>${cell}</tr>)}</tbody></table>;
    }`;
  expect(compile(list("", format!))).toEqual([
    "TS7006: Parameter 'text' implicitly has an 'any' type.",
    "TS2339: Property 'lastContacted' does not exist on type 'Customer'.",
  ]);
  const edited = list("lastContacted: string | null;", format!.replace("(text)", "(text: string | null)"));
  expect(compile(edited)).toEqual([]);
  expect(render(edited, `<List customers={[{ id: 1, lastContacted: "2015-07-04 18:30:00" }, { id: 2, lastContacted: null }]} />`))
    .toBe("<table><thead><tr><th>Last contacted</th></tr></thead><tbody><tr><td>2015-07-04</td></tr><tr><td>Never</td></tr></tbody></table>");
});

it("Heap Underflow 60118: a crash because of null, and two ways out", () => {
  const address = "heapunderflow.example/questions/60118";
  const [crash, better, skip] = readBlocks(address, "jsx");
  const customer = (lastOrder: string) => `const customer: { lastOrder: string | null } = { lastOrder: ${lastOrder} }; const customers = [customer];`;
  let message = "";
  try {
    run(customer("null"), crash!);
  } catch (error) {
    message = String(error);
  }
  expect(readBlocks(address, "text")[0]!.trim()).toBe(message);
  expect(render(customer(`"2015-09-24 08:00:00"`), crash!)).toBe("<td>2015-09-24</td>");
  expect(compile(`${customer("null")}\nconst cell = ${better}`)).toEqual([]);
  expect(render(customer("null"), better!)).toBe("<td>No orders yet</td>");
  expect(render(customer(`"2015-09-24 08:00:00"`), better!)).toBe("<td>2015-09-24</td>");
  expect(run(customer("null"), skip!)).toEqual([]); // Sales noticed.
});

it("Heap Underflow 59902: any hides the question, and null answers it", () => {
  const address = "heapunderflow.example/questions/59902";
  const [untyped] = readBlocks(address, "js");
  const [any, better] = readBlocks(address, "ts");
  expect(compile(untyped!).map((message) => `error ${message}\n`)).toEqual([readBlocks(address, "text")[0]]);
  expect(compile(any!)).toEqual([]);
  expect(run(any!, `shortDate("2015-07-30 10:00:00")`)).toBe("2015-07-30");
  expect(() => run(any!, "shortDate(null)")).toThrow("Cannot read properties of null (reading 'slice')");
  expect(allText(address)).toContain("Cannot read properties of null (reading 'slice')");
  expect(compile(better!)).toEqual([]);
  expect(run(better!, "shortDate(null)")).toBe("None");
  expect(run(better!, `shortDate("2015-07-30 10:00:00")`)).toBe("2015-07-30");
  expect(compile(any!.replace("any", "string | null"))).toEqual(["TS18047: 'value' is possibly 'null'."]);
});

it("Heap Underflow 59377: the interface needs one more line", () => {
  const address = "heapunderflow.example/questions/59377";
  const [described, honest] = readBlocks(address, "ts");
  const use = "const show = (pet: Pet) => <td>{pet.nickname}</td>;";
  const line = "  nickname: string;\n";
  expect(compile(described!.replace(line, "") + use).map((message) => `error ${message}\n`)).toEqual([readBlocks(address, "text")[0]]);
  expect(compile(described! + use)).toEqual([]);
  expect(compile(described!.replace(line, honest!) + use)).toEqual([]);
  expect(compile(`${described!.replace(line, honest!)} const short = (pet: Pet) => pet.nickname.trim();`)).toEqual(["TS18047: 'pet.nickname' is possibly 'null'."]);
});

it("Lecture 9: every message and every function", () => {
  const address = "cs.ostler.example/~rquill/cs214/lecture-9";
  const [patient, crash, describePatient, or] = readBlocks(address, "ts");
  expect(compile(`${patient} declare const patient: Patient;\n${crash}`)).toEqual([crash!.split("// ")[1]!.trim()]);
  const program = patient! + describePatient!;
  expect(compile(program)).toEqual([]);
  expect(run(program, `[describe({ name: "Ada", nextVisit: null }), describe({ name: "Bo", nextVisit: "2015-11-03 09:00:00" })]`)).toEqual(["Nothing planned", "2015-11-03"]);
  expect([null, "2015-11-03"].map((nextVisit) => run(`const patient = ${JSON.stringify({ nextVisit })};`, or!))).toEqual(["Nothing planned", "2015-11-03"]);

  for (const [code, message] of [
    ["const f = (x: string | null) => x.trim();", "TS18047: 'x' is possibly 'null'."],
    ["const f = (x: { visit?: string }) => x.visit.trim();", "TS18048: 'x.visit' is possibly 'undefined'."],
    ["const f = (x: string) => x; const g = (x: string | null) => f(x);", "TS2345: Argument of type 'string | null' is not assignable to parameter of type 'string'."],
    ["const x: string = null;", "TS2322: Type 'null' is not assignable to type 'string'."],
    ["const f = (x) => 1;", "TS7006: Parameter 'x' implicitly has an 'any' type."],
    ["const f = ({ x }) => 1;", "TS7031: Binding element 'x' implicitly has an 'any' type."],
    ["patiant;", "TS2304: Cannot find name 'patiant'."],
    ["const patient = 1; patiant;", "TS2552: Cannot find name 'patiant'. Did you mean 'patient'?"],
  ] as const) {
    expect(compile(code)).toEqual([message]);
    expect(allText(address)).toContain(message.slice(0, message.indexOf(":")));
  }
});

it("React Field Guide: the table of boats, and the differences from HTML", () => {
  const address = "reactfieldguide.example/wiki/tables";
  const [boats] = readBlocks(address, "tsx");
  const list = boats!.replace("export default ", "");
  expect(compile(list)).toEqual([]);
  expect(render(list, `<BoatList boats={[{ id: 1, name: "Second Wind", berth: "C4" }]} />`)).toContain("<tbody><tr><td>Second Wind</td><td>C4</td></tr></tbody>");
  expect(compile("const x = <td>one</td><td>two</td>;")[0]).toMatch(/^TS2657/);
  expect(render("", "<p>{true}{null}{undefined}</p>")).toBe("<p></p>");
  expect(compile("const x = <p>{new Date()}</p>;")[0]).toMatch(/^TS2322/);
  expect(() => render("", "<p>{new Date()}</p>")).toThrow("Objects are not valid as a React child");

  for (const [code, ...messages] of [
    ["const x = <tr><td>one</tr>;", "TS17008: JSX element 'td' has no corresponding closing tag."],
    ["const x = <td>one</th>;", "TS17002: Expected corresponding JSX closing tag for 'td'."],
    ["const y = 1; const x = <td>{y</td>;", "TS1005: '}' expected."],
    ["const f = (y: number) => y; const x = <td>{f(1}</td>;", "TS1005: ',' expected."],
    ["const x = <td>one}</td>;", "TS1381: Unexpected token. Did you mean `{'}'}` or `&rbrace;`?"],
    ["const x = <td>-> one</td>;", "TS1382: Unexpected token. Did you mean `{'>'}` or `&gt;`?"],
    ["interface Boat {\n  berth string;\n}", "TS1131: Property or signature expected.", "TS1128: Declaration or statement expected."],
    ["interface Boat { berth: string |; }", "TS1110: Type expected."],
    ['const x = "one;', "TS1002: Unterminated string literal."],
    ["interface Boat { berth: string; berth: string; }", "TS2300: Duplicate identifier 'berth'."],
    ['const x = "one".ToString();', "TS2551: Property 'ToString' does not exist on type '\"one\"'. Did you mean 'toString'?"],
  ] as const) {
    for (const message of messages) {
      expect(compile(code)).toContain(message);
      const [number, words] = message.split(": ") as [string, string];
      expect(allText(address)).toContain(number);
      expect(allText(address)).toContain(/^[^.']*(?:'td'[^.]*)?/.exec(words)![0].trim());
    }
  }
});

it("null terminated: what worked in 2013 does not exist any more", () => {
  const [old] = readBlocks("nullterminated.example/log/react-tables", "js");
  const errors = compile(old!);
  expect(errors[0]).toBe("TS2339: Property 'createClass' does not exist on type 'typeof React'.");
  expect(allText("nullterminated.example/log/react-tables")).toContain("Property 'createClass' does not exist on type 'typeof React'.");
  expect(errors.filter((message) => message === "TS2339: Property 'DOM' does not exist on type 'typeof React'.")).toHaveLength(3);
});

it("leaves no code on the pages untested", () => {
  expect(untested("js", "jsx", "ts", "tsx")).toEqual([]);
});
