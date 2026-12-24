---
format: 1
address: heapunderflow.example/questions/60118
kind: question
title: "React table is blank: Cannot read properties of null, but only since we added one customer"
author: whitescreen_wendy
date: 2015-09-24
votes: 27
tags: [react, javascript, "null"]
usefulness: helpful
foundBy:
  - "TypeError: Cannot read properties of null (reading 'slice')"
  - react page is blank
  - cannot read properties of null
comments:
  - author: old_mainframe
    text: Have you tried removing the customer?
---
Our table shows the date of the last order. It worked for months. On Monday, sales added a customer who has not ordered anything yet, and now the whole page is white. Not the row. The page.

```text
TypeError: Cannot read properties of null (reading 'slice')
```

This is the cell:

```jsx
<td>{customer.lastOrder.slice(0, 10)}</td>
```

How can one empty field take down 600 rows that are fine?

--- answer
author: typesetter
date: 2015-09-24
votes: 31
accepted: true
leadsTo:
  - mission: mission-3
    answer: fix
    edit: change the property and the text
comments:
  - author: whitescreen_wendy
    text: Sales would like to know if it can say "Not yet!" with an exclamation mark.
  - author: typesetter
    text: It is your string.
---
Because it is one page. React asks your code for all 600 rows, your code throws in the middle, and React has nothing to show.

`lastOrder` is `null` for the new customer, and `null` has no `slice`. Decide what the cell says when there is no order:

```jsx
<td>{customer.lastOrder ? customer.lastOrder.slice(0, 10) : "No orders yet"}</td>
```

Then look at the server as well. If its code *also* assumes that everybody has a date, you will be back tomorrow with the same crash in another language.

--- answer
author: ship_it_shelby
date: 2015-09-25
votes: -2
comments:
  - author: whitescreen_wendy
    text: Sales noticed.
---
Easy, just skip the ones without a date:

```jsx
customers.filter((customer) => customer.lastOrder)
```
