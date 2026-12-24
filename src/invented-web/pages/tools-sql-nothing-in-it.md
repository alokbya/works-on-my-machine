---
format: 1
address: plainsql.example/nothing-in-it
kind: documentation
title: When there is nothing in it
author: Plain SQL
date: 2014-11-10
usefulness: helpful
foundBy:
  - sql is null
  - sql find empty column
  - sql where column = null
  - "Column 'last_contacted_on' is NULL in this row."
---
A cell can be empty. It then holds `NULL`. That is not zero, and it is not an empty text. It means "not known" or "does not apply".

## Finding it

This looks right and finds nothing, ever:

```sql
SELECT name FROM members WHERE left_on = NULL;
```

`NULL` is not equal to anything, not even to itself. There is a special way to ask:

```sql
SELECT name FROM members WHERE left_on IS NULL;
```

And for the others:

```sql
SELECT name FROM members WHERE left_on IS NOT NULL;
```

## The rows that disappear

This asks for everybody who did not leave on June 1:

```sql
SELECT name FROM members WHERE left_on <> '2014-06-01';
```

Members who never left are *not* in the result. Their date is not known to be June 1, but it is not known to be different either.

## Showing something else

```sql
SELECT name, COALESCE(left_on, 'still a member') FROM members;
```

`COALESCE` takes the first value that is not `NULL`.

## On the other side

A program that reads this table meets the same empty cells, and most programming languages do not like surprises. Some say it plainly: *column so-and-so is NULL in this row*. Others mumble. If a program works for some rows and stops at others, look for `NULL` in the rows that stop it. It is `NULL` more often than anybody wants to admit.
