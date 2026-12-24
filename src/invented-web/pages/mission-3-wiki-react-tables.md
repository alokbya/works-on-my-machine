---
format: 1
address: reactfieldguide.example/wiki/tables
kind: documentation
title: Tables
author: 9 contributors
date: 2015-10-19
usefulness: helpful
foundBy:
  - "TS1005: '}' expected."
  - "error TS1131: Property or signature expected."
  - "TS17002: Expected corresponding JSX closing tag for 'td'."
  - TS1381
  - react table from a list
  - react map key
  - react component props typescript
comments:
  - author: Larkspur
    text: Can we rename Boat to Item? Not everybody has a boat.
  - author: Oddvar
    text: No.
  - author: Larkspur
    text: This has been open since March.
---
In React, a table is an ordinary HTML table with JavaScript between curly brackets. This page builds a small one in TypeScript. For values that may be empty, see the course notes on [values that may be missing](cs.ostler.example/~rquill/cs214/lecture-9).

## The whole thing

```tsx
interface Boat {
  id: number;
  name: string;
  berth: string;
}

export default function BoatList(props: { boats: Boat[] }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Name</th>
          <th>Berth</th>
        </tr>
      </thead>
      <tbody>
        {props.boats.map((boat) => (
          <tr key={boat.id}>
            <td>{boat.name}</td>
            <td>{boat.berth}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

## What the parts do

- **The interface** describes one boat. It is a promise to the compiler, and it does not change the data.
- **The function is a component.** Its input is called *props*: the data that the page gets from the server.
- **`map`** goes through the list and makes one row for each boat.
- **`key`** tells React which row is which. Use something that is different for every row, such as the id.
- **Curly brackets** switch from HTML to JavaScript and back.

## Adding a column

Three places change, and all three are easy to find because the last column is already there:

1. the interface, with the new field and its type
2. the headings, with one more `<th>`
3. the row, with one more `<td>` in the same position

If the new column stays empty for every boat, then the page is fine and the server does not send the field. Look at the code that fills the list. Names have to match letter by letter, including the capitals.

## Differences from HTML

- `class` is called `className`.
- Every tag has to be closed, also `<br />`.
- A component returns *one* element. Two next to each other give TS2657.
- `{true}`, `{null}` and `{undefined}` show nothing at all. A date object is an error. Turn it into text first.

## When it does not compile

TypeScript finds these before anybody sees the table. The line number is where it gave up. The mistake is there or just above.

- **TS17008, JSX element 'td' has no corresponding closing tag.** `</td>` is missing.
- **TS17002, Expected corresponding JSX closing tag for 'td'.** It was closed with a different tag, such as `</th>`.
- **TS1005, '}' expected** or **',' expected.** A bracket was opened and never closed. Count them.
- **TS1381 and TS1382, Unexpected token.** A `}` or a `>` stands alone in the text between two tags.
- **TS1131, Property or signature expected.** A line in the interface has no colon between the name and the type. TS1128, *Declaration or statement expected*, often comes with it.
- **TS1110, Type expected.** Nothing follows the colon or the bar.
- **TS1002, Unterminated string literal.** A quote is missing at the end of a text.
- **TS2300, Duplicate identifier.** The interface has the same field twice. This is popular after a merge.
- **TS2551, Property 'ToString' does not exist … Did you mean 'toString'?** Capital letters count. `ToString` is C#.
