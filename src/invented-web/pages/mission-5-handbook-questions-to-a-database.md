---
format: 1
address: csharp-handbook.example/asking-a-database
kind: documentation
title: Asking a database, and what the question marks are for
author: Handbook editors
date: 2015-03-16
usefulness: helpful
foundBy:
  - c# sql question mark parameter
  - sql ? in query
  - c# query parameters order
---
A query in a program is a text. The parts that change, such as a name or a date, don't belong into that text. Put a question mark in their place, and hand over the values separately:

```csharp
var rows = database.Query("SELECT title FROM loans WHERE due_on >= ? AND due_on < ?", firstDay, nextMonth);
```

The first value goes to the first question mark, and the second value to the second one. **The order is all that counts.** If you move a condition to another place in the query, look at the order again.

Don't put quotes around a question mark. `'?'` is a text with a question mark in it, and a book that is due on `?` is hard to find.

## Why not just put the text together?

Because one day somebody's name is `O'Brien`, and the quote in the middle ends your text too early. On a worse day, somebody does it on purpose.

## Trying a query by hand

A database tool doesn't know your variables. Write real values where the question marks are:

```sql
SELECT title FROM loans WHERE due_on >= '2015-03-01' AND due_on < '2015-04-01';
```

When the result is right, take the query back into your program, **and put the question marks back**. If you forget it, the program works very well, for March 2015.

## A long query

A text that starts with `@"` may have several lines. It ends at the next `"`:

```csharp
const string LateLoans = @"
    SELECT title, due_on
    FROM loans
    WHERE due_on < ?
    ORDER BY due_on";
```
