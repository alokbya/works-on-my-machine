---
format: 1
address: plainsql.example/keeping-everybody
kind: documentation
title: Keeping everybody
author: Plain SQL
date: 2014-11-24
usefulness: helpful
foundBy:
  - sql left join explained
  - difference between join and left join
  - sql on or where
leadsTo:
  - mission: mission-5
    answer: fix
    edit: "use the bank's tables, and keep the question marks for the dates"
---
What is the difference between `JOIN` and `LEFT JOIN`? Only one of them keeps everybody.

Two tables: `members`, and `payments` with a `member_id`. Abel has never paid anything.

## JOIN keeps pairs

```sql
SELECT members.name, payments.amount
FROM members
JOIN payments ON payments.member_id = members.id
ORDER BY members.name, payments.amount;
```

```table
name | amount
Mina | 30
Rosa | 20
Rosa | 25
```

Abel has no partner, so he isn't there.

## LEFT JOIN keeps everybody on the left

```sql
SELECT members.name, payments.amount
FROM members
LEFT JOIN payments ON payments.member_id = members.id
ORDER BY members.name, payments.amount;
```

```table
name | amount
Abel | 
Mina | 30
Rosa | 20
Rosa | 25
```

Abel is there. Everything that he doesn't have is `NULL`. "Left" is the table behind `FROM`.

## One row for each member, with a sum

```sql
SELECT members.name, COALESCE(SUM(payments.amount), 0) AS paid
FROM members
LEFT JOIN payments ON payments.member_id = members.id
GROUP BY members.id, members.name
ORDER BY members.name;
```

```table
name | paid
Abel | 0
Mina | 30
Rosa | 45
```

The sum of nothing is `NULL` and not 0. `COALESCE` takes the first value that isn't `NULL`.

## ON or WHERE

Where does a condition go? This is the part that goes wrong.

- A condition about the **left** table goes into `WHERE`. It decides who is in the list.
- A condition about the **right** table goes into `ON`. It decides what is joined to them.

If a condition about the right table stands in `WHERE`, it is also asked about the `NULL`s. The answer is never yes, and `LEFT JOIN` has kept everybody for nothing.
