import { expect, it } from "vitest";
import { describeDiagnostic } from "../shared/build-text.ts";
import type { SourceFiles } from "../shared/computer.ts";
import { check, describeName } from "./compiler/check.ts";
import { compile } from "./compiler/compile.ts";
import { describeThrown } from "./crash.ts";
import { GUARD, isFromFrame } from "./frame/messages.ts";
import { beforeMission3, crashNeverContacted, fixed, page, pastedWithoutType } from "./test-bank.ts";

const errors = (files: SourceFiles) => check(files).map(describeDiagnostic);

it("accepts the bank's customer list, without looking at the C# files", () => {
  expect(errors(beforeMission3)).toEqual([]);
});

it("refuses the blog post's JavaScript until the player adds the missing type", () => {
  expect(check(pastedWithoutType)).toEqual([{
    file: "CustomerList.tsx",
    line: 5,
    column: 20,
    severity: "error",
    code: "TS7006",
    message: "Parameter 'text' implicitly has an 'any' type.",
  }]);
  expect(errors(fixed)).toEqual([]);
});

it("describes the name under the mouse with its type", () => {
  /** The description of the first place where a text appears in a file. */
  const describe = (file: string, text: string) => {
    const before = fixed[file]!.slice(0, fixed[file]!.indexOf(text)).split("\n");
    return describeName(fixed, file, before.length, before.at(-1)!.length + 1);
  };
  expect(describe("CustomerTable.tsx", "customers }")).toMatchObject({ signature: "const customers: Customer[]", documentation: "" });
  expect(describe("Customer.ts", "Customer")).toEqual({ signature: "interface Customer", documentation: "", column: 18, endColumn: 26 });
  expect(describe("CustomerList.tsx", "slice(")).toMatchObject({
    signature: "(method) String.slice(start?: number, end?: number): string", documentation: "Returns a section of a string.",
  });
  expect(describe("CustomerTable.tsx", "(\n")).toBeNull();
  expect(describeName(fixed, "CustomerTable.tsx", 1000, 1)).toBeNull();
  expect(describeName(fixed, "Missing.tsx", 1, 1)).toBeNull();
});

it("refuses a column for a field that the Customer type does not have", () => {
  expect(errors({ ...fixed, "Customer.ts": beforeMission3["Customer.ts"]! })).toEqual([
    "CustomerList.tsx(12,68): error TS2339: Property 'lastContacted' does not exist on type 'Customer'.",
  ]);
});

it("lets the player forget the customers who were never contacted, unless the type mentions them", () => {
  const withType = (type: string) => ({
    ...crashNeverContacted,
    "Customer.ts": fixed["Customer.ts"]!,
    "CustomerList.tsx": crashNeverContacted["CustomerList.tsx"]!.replace("text: string", `text: ${type}`),
  });
  expect(errors(crashNeverContacted)).toEqual([]);
  expect(errors(withType("any"))).toEqual([]);
  expect(errors(withType("string | null"))).toEqual(["CustomerList.tsx(6,10): error TS18047: 'text' is possibly 'null'."]);
  expect(errors(withType("string"))).toEqual([
    "CustomerList.tsx(12,59): error TS2345: Argument of type 'string | null' is not assignable to parameter of type 'string'.\n  Type 'null' is not assignable to type 'string'.",
  ]);
});

it("reports a file that is not valid TypeScript, and nothing else until that is solved", () => {
  const files = { ...pastedWithoutType, "Customer.ts": "export interface Customer {\n  id number;\n}\n" };
  expect(errors(files)).toEqual([
    "Customer.ts(2,3): error TS1131: Property or signature expected.",
    "Customer.ts(3,1): error TS1128: Declaration or statement expected.",
  ]);
});

it("reports the marks that a merge conflict leaves in a file", () => {
  const files = { ...fixed, "Customer.ts": "<<<<<<< HEAD\nexport interface Customer { id: number }\n=======\n>>>>>>> master\n" };
  expect(errors(files)[0]).toBe("Customer.ts(1,1): error TS1185: Merge conflict marker encountered.");
});

it("reports imports that do not exist", () => {
  expect(errors(page("  return <p>{format(props.date)}</p>;", "import { format } from \"./dates\";"))).toEqual([
    "Page.tsx(2,24): error TS2307: Cannot find module './dates' or its corresponding type declarations.",
  ]);
  expect(errors(page("  return <p />;", "import * as moment from \"moment\";"))).toEqual([
    "Page.tsx(2,25): error TS2307: Cannot find module 'moment' or its corresponding type declarations.",
  ]);
});

it("forgets files from an earlier check", () => {
  expect(errors(fixed)).toEqual([]);
  const { "Customer.ts": _removed, ...rest } = fixed;
  expect(errors(rest).length).toBeGreaterThan(0);
  expect(errors(fixed)).toEqual([]);
});

it("knows the names that React code of 2015 used", () => {
  const code = `import React = require("react");
interface Props { name: string }
interface State { open: boolean }
const Title: React.StatelessComponent<Props> = props => <h1>{props.name}</h1>;
export default class Page extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { open: false };
    this.toggle = this.toggle.bind(this);
  }
  toggle(event: React.MouseEvent<HTMLButtonElement>): void {
    event.preventDefault();
    this.setState({ open: !this.state.open });
  }
  render(): JSX.Element {
    return <div><Title name={this.props.name} /><button onClick={this.toggle}>{this.state.open ? "Hide" : "Show"}</button></div>;
  }
}
`;
  expect(errors({ "Page.tsx": code })).toEqual([]);
});

it("compiles only the files that a page needs, also from other folders", () => {
  const compiled = compile({
    "pages/Page.tsx": "import { a } from \"../lib/a\"; export default () => <p>{a}</p>;",
    "lib/a.ts": "export { a } from \"./b\";",
    "lib/b.ts": "import \"../pages/Page\"; export const a = 1;",
    "broken.ts": "export const = ;",
  }, "pages/Page.tsx");
  expect(compiled).toMatchObject({
    modules: {
      "pages/Page.tsx": { imports: { "../lib/a": "lib/a.ts" } },
      "lib/a.ts": { imports: { "./b": "lib/b.ts" } },
      "lib/b.ts": { imports: { "../pages/Page": "pages/Page.tsx" } },
    },
  });
  expect(compiled).not.toHaveProperty(["modules", "broken.ts"]);
});

it("says why a page cannot be compiled", () => {
  expect(compile({}, "Page.tsx")).toEqual({ error: "The bank's code has no file Page.tsx." });
  expect(compile(page("  return <p>;"), "Page.tsx")).toEqual({ error: expect.stringMatching(/^Page\.tsx\(4,\d+\): error TS\d+: /) });
});

/** Runs a compiled file without React and returns what it threw. */
function crash(files: SourceFiles, guard: () => void = () => {}): string {
  const compiled = compile(files, "Page.tsx");
  if ("error" in compiled) {
    throw new Error(compiled.error);
  }
  const { code } = compiled.modules["Page.tsx"]!;
  try {
    const exports: { default?: (props: unknown) => unknown } = {};
    const start = (0, eval)(`(function (require, module, exports, ${GUARD}) {\n${code}\n})\n//# sourceURL=Page.tsx`);
    start(() => ({}), {}, exports, guard);
    const Page = exports.default!;
    Page({ customer: null });
  } catch (error) {
    return describeThrown({ message: String(error), stack: (error as Error).stack!, componentStack: "" }, compiled.modules);
  }
  return "nothing";
}

it("finds the player's own line for a crash", () => {
  expect(crash(page("  return nameOf(props.customer);", "function nameOf(customer: any) { return customer.name; }"))).toBe(
    `TypeError: Cannot read properties of null (reading 'name')
   at nameOf (Page.tsx:2:50)
   at Page (Page.tsx:4:10)`,
  );
});

it("asks in every loop and every function whether the code may go on", () => {
  const rounds = (body: string, above = "") => {
    let asked = 0;
    return crash(page(body, above), () => {
      if (++asked >= 50) {
        throw new Error("too long");
      }
    });
  };
  const stopped = expect.stringContaining("Error: too long\n   at ");
  expect(rounds("  while (true) {}")).toBe("Error: too long\n   at Page (Page.tsx:4:3)");
  expect(rounds("  while (true);")).toEqual(stopped);
  expect(rounds("  for (;;) props;")).toEqual(stopped);
  expect(rounds("  do { continue; } while (true);")).toEqual(stopped);
  expect(rounds("  outer: for (;;) { for (const x of [1]) { continue outer; } }")).toEqual(stopped);
  expect(rounds("  const list = [1]; for (const x of list) list.push(x);")).toEqual(stopped);
  expect(rounds("  while (true) { try { while (true) {} } catch (e) {} }")).toEqual(stopped);
  expect(rounds("  const again = () => { try { again(); } finally { again(); } }; again();")).toEqual(stopped);
  expect(rounds("  const count = (n: number): number => n < 2 ? n : count(n - 1) + count(n - 2); count(40);")).toEqual(stopped);
  expect(rounds("  return Array.from(forever());", "function* forever() { while (true) yield 1; }")).toEqual(stopped);
  expect(rounds("  for (let i = 0; i < 20; i++) {} return ({}); ")).toBe("nothing");
});

it("keeps the meaning of the code when it adds the guard", () => {
  const compiled = compile({
    "Page.tsx": `class Base { constructor(readonly name: string) {} }
class Child extends Base { constructor(readonly age: number) { super("x"); } get both() { return { name: this.name, age: this.age }; } }
export default () => ({ both: new Child(3).both, doubled: [1, 2].map(n => n * 2), strict: (function () { "use strict"; return this; })() });
`,
  }, "Page.tsx");
  const exports: { default?: () => unknown } = {};
  if (!("modules" in compiled)) {
    throw new Error(compiled.error);
  }
  new Function("exports", GUARD, compiled.modules["Page.tsx"]!.code)(exports, () => {});
  expect(exports.default!()).toEqual({ both: { name: "x", age: 3 }, doubled: [2, 4], strict: undefined });
});

it("writes React's numbered errors in full", () => {
  const message = "Error: Minified React error #31; visit https://react.dev/errors/31?args[]=object%20with%20keys%20%7Byear%7D for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
  expect(describeThrown({ message, stack: "", componentStack: "" }, {})).toBe(
    "Error: Objects are not valid as a React child (found: object with keys {year}). If you meant to render a collection of children, use an array instead.",
  );
});

it("ignores messages that the frame's own script would not send", () => {
  for (const message of [null, "ready", {}, { type: "navigate" }, { type: "crashed", thrown: null }, { type: "drawn", id: 1, text: 5, thrown: null }, { type: "menu", x: 5, y: null, selected: "" }, { type: "menu", x: 5, y: 5 }]) {
    expect(isFromFrame(message)).toBe(false);
  }
  expect(isFromFrame({ type: "navigate", path: "/customers" })).toBe(true);
  expect(isFromFrame({ type: "menu", x: 5, y: 5.5, selected: "" })).toBe(true);
});
