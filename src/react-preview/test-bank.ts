// A small piece of the bank's app for the tests: the customer list, at each point of mission 3.
// The website does not contain this file. The bank's real pages are in content/.

import type { PageData, SourceFiles } from "../shared/computer.ts";

const customerType = (lastContacted: string) => `export interface Customer {
  id: number;
  name: string;
  city: string;${lastContacted}
}
`;

const table = `import * as React from "react";
import { Customer } from "./Customer";

export interface Column {
  header: string;
  cell: (customer: Customer) => React.ReactNode;
}

interface Props {
  columns: Column[];
  customers: Customer[];
}

export class CustomerTable extends React.Component<Props, {}> {
  render() {
    const { columns, customers } = this.props;
    return (
      <table>
        <thead>
          <tr>{columns.map(column => <th key={column.header}>{column.header}</th>)}</tr>
        </thead>
        <tbody>
          {customers.map(customer => (
            <tr key={customer.id}>
              {columns.map(column => <td key={column.header}>{column.cell(customer)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
}
`;

/** `helper` is a function above the columns, `column` is an entry in the list of columns. */
const list = (helper: string, column: string) => `import * as React from "react";
import { Customer } from "./Customer";
import { Column, CustomerTable } from "./CustomerTable";
${helper}
const columns: Column[] = [
  { header: "Customer", cell: customer => <a href={"/customers/" + customer.id}>{customer.name}</a> },
  { header: "City", cell: customer => customer.city },${column}
];

export default function CustomerList(props: { customers: Customer[] }) {
  return (
    <main>
      <h1>Customers</h1>
      <CustomerTable columns={columns} customers={props.customers} />
    </main>
  );
}
`;

const bank = (field: string, helper: string, column: string): SourceFiles => ({
  "Bank.cs": "public class Bank { }",
  "Customer.ts": customerType(field),
  "CustomerTable.tsx": table,
  "CustomerList.tsx": list(helper, column),
});

const COLUMN = "\n  { header: \"Last contacted\", cell: customer => formatDay(customer.lastContacted) },";

/** The bank's code before the mission. */
export const beforeMission3 = bank("", "", "");

/** The function from the invented web's blog post, exactly as it was copied. */
export const pastedWithoutType = bank("\n  lastContacted: string | null;", `
function formatDay(text) {
  return text ? text.slice(0, 10) : "Never";
}
`, COLUMN);

export const fixed = bank("\n  lastContacted: string | null;", `
function formatDay(text: string | null) {
  return text ? text.slice(0, 10) : "Never";
}
`, COLUMN);

/** Promises that every customer has a date. TypeScript believes it. */
export const crashNeverContacted = bank("\n  lastContacted: string;", `
function formatDay(text: string) {
  return text.slice(0, 10);
}
`, COLUMN);

export const everyoneContacted: PageData = {
  customers: [
    { id: 1, name: "Ruth Adeyemi", city: "Fargo", lastContacted: "2015-11-03 10:15:00" },
    { id: 2, name: "Walter Lindqvist", city: "Minot", lastContacted: "2015-10-19 16:40:00" },
  ],
};

export const oneNeverContacted: PageData = {
  customers: [
    { id: 1, name: "Ruth Adeyemi", city: "Fargo", lastContacted: "2015-11-03 10:15:00" },
    { id: 3, name: "Inez Calloway", city: "Bismarck", lastContacted: null },
  ],
};

/** One page that is only a component's body. The body starts at line 4. */
export const page = (body: string, above = ""): SourceFiles => ({
  "Page.tsx": `import * as React from "react";
${above}
export default function Page(props: any) {
${body}
}
`,
});
