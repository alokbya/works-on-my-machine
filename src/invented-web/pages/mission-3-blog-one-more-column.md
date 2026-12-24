---
format: 1
address: frontendweather.example/one-more-column
kind: blog
title: One more column
author: Juno Castellane
date: 2015-07-21
usefulness: helpful
foundBy:
  - react add column to table
  - react table new column date
  - "error TS7006: Parameter 'text' implicitly has an 'any' type."
leadsTo:
  - mission: mission-3
    answer: pasted-without-type
  - mission: mission-3
    answer: fix
    edit: "add the missing types: text is string | null, and the new field goes into the customer's interface"
comments:
  - author: rowan
    text: "Pasted it into a TypeScript project: Parameter 'text' implicitly has an 'any' type (TS7006)."
  - author: Juno Castellane
    text: Then you have to say what text is. Some text, or nothing at all. The function is ready for both, it is only your compiler that does not know it yet.
  - author: rowan
    text: "string | null did it. Also had to add the field to my interface. Thank you!"
---
Nobody has ever asked me for a table with fewer columns. The request always arrives late in the day, and it always starts with "could you just". Could you just add when we last saw this customer? In React, you can. It is two lines and a small function, and the function is the part that people forget.

## A heading

The first line goes with its brothers and sisters, inside `<thead>`:

```jsx
<th>Last contacted</th>
```

## A cell

The second line goes in the row, in the *same position*. A table does not know which cell belongs to which heading. It just counts.

```jsx
<td>{formatDay(customer.lastContacted)}</td>
```

## A little mercy

Your data comes from a server, and servers send whatever they have. A time that is much too exact. Or nothing. So put this above your component:

```jsx
// "2015-07-04 18:30:00" becomes "2015-07-04". Nothing becomes "Never".
function formatDay(text) {
  return text ? text.slice(0, 10) : "Never";
}
```

Try the page with a customer that you have never spoken to. There is always one, and she is always the first one your manager clicks on.

That is all. Plain JavaScript, no library, still light outside.
