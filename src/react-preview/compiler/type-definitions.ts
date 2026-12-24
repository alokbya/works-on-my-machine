// Everything TypeScript has to know besides the bank's own files: the browser, JavaScript itself and React.
// The texts come from the installed packages and are part of the website, so checking works without a network.
// Only compiler/check.ts needs this file, and loads it at the first check.

const fromPackages = import.meta.glob<string>(
  [
    "../../../node_modules/typescript/lib/lib.es*.d.ts",
    "!../../../node_modules/typescript/lib/lib.{es2024,es2025,esnext}*.d.ts",
    "../../../node_modules/typescript/lib/lib.decorators*.d.ts",
    "../../../node_modules/typescript/lib/lib.dom.d.ts",
    "../../../node_modules/@types/react/{index,global,jsx-runtime}.d.ts",
    "../../../node_modules/csstype/index.d.ts",
  ],
  { query: "?raw", import: "default", eager: true },
);

/** Names that React code of 2015 used, and that React's current definitions no longer have. */
const namesFrom2015 = `import * as React from "react";
declare global {
  namespace JSX {
    interface Element extends React.JSX.Element {}
  }
}
declare module "react" {
  type StatelessComponent<P = {}> = React.FunctionComponent<P>;
  type SFC<P = {}> = React.FunctionComponent<P>;
}
`;

export const LIBRARY_FOLDER = "/node_modules/typescript/lib";
export const NAMES_FROM_2015 = "/node_modules/names-from-2015.d.ts";

/** The text of each file, by its absolute path in the checker's imaginary file system. The bank's files are in "/". */
export const typeDefinitions: Readonly<Record<string, string>> = {
  ...Object.fromEntries(Object.entries(fromPackages).map(([path, text]) => [path.replace("../../..", ""), text])),
  [NAMES_FROM_2015]: namesFrom2015,
};
