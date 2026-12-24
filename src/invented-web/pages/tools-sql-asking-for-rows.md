---
format: 1
address: plainsql.example/asking-for-rows
kind: documentation
title: Asking for rows
author: Plain SQL
date: 2014-11-03
usefulness: helpful
foundBy:
  - sql select
  - sql where
  - sql join two tables
  - how to query a database
---
A database is a set of tables. A table has columns and rows. A *query* asks for some of them. In SQL it starts with `SELECT`, and it never changes anything.

```sql
SELECT * FROM members;
```

The star means every column.

## Fewer columns, fewer rows

```sql
SELECT name, town FROM members
WHERE town = 'Hollow Creek'
ORDER BY name;
```

Text goes between single quotes. Numbers do not.

Join conditions with `AND` and `OR`. Compare with `=`, `<>` (not equal), `<`, `<=`, `>` and `>=`.

## Dates

A date is written from large to small, so that it sorts correctly:

```sql
SELECT id, joined_on FROM members
WHERE joined_on >= '2014-06-01'
ORDER BY joined_on;
```

## Two tables at once

`payments` has a column `member_id`. It holds the `id` of a member. `JOIN` puts the matching rows next to each other:

```sql
SELECT members.name, payments.amount
FROM members
JOIN payments ON payments.member_id = members.id
ORDER BY members.name;
```

If both tables have a column with the same name, say which one you mean: `members.id`. Otherwise the answer is `ambiguous column name: id`.

## Counting

```sql
SELECT town, COUNT(*) FROM members
GROUP BY town;
```

Next: [When there is nothing in it](plainsql.example/nothing-in-it).
