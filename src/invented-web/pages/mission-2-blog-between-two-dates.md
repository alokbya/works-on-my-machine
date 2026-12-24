---
format: 1
address: rowsandregrets.example/the-day-that-fell-off
kind: blog
title: The day that fell off the end of April
author: Ingrid Vance
date: 2014-05-12
tags: [sql, dates]
usefulness: helpful
foundBy:
  - sql between two dates
  - sql last day of month missing
  - rows at midnight
leadsTo:
  - mission: mission-2
    answer: fix
    edit: write the same condition in C#, with your own names
comments:
  - author: Tomasz
    text: I have sent this to four people and one of them was my boss.
  - author: Ingrid Vance
    text: How did that go?
  - author: Tomasz
    text: He asked why it is called BETWEEN if it is not between.
---
Every spring somebody walks up to my desk and says that the database has lost a day. The database has not lost a day. The database has never lost anything. I wish it would.

This year it was the electricity meters. April's total was too low. The last day of the month was missing, of course, and the query looked innocent:

```sql
SELECT SUM(kwh) FROM readings
WHERE taken_at BETWEEN '2014-04-01' AND '2014-04-30';
```

When a total is wrong, do not stare at the total. Look at the rows around the edge:

```sql
SELECT taken_at, kwh FROM readings
WHERE taken_at >= '2014-04-29' AND taken_at < '2014-05-02'
ORDER BY taken_at;
```

```table
taken_at | kwh
2014-04-29 18:00:00 | 11
2014-04-30 06:00:00 | 9
2014-04-30 18:00:00 | 12
2014-05-01 00:00:00 | 7
```

There they are, both readings of the 30th, alive and well. `'2014-04-30'` has no time in it, so it counts as the first instant of that day. The query closes the door at midnight, and the 30th arrives at six in the morning and finds it locked.

What you want is to keep the door open until the next day starts, and to close it in the face of whoever stands there at that moment. See the last row? One second of politeness, and May's first reading ends up in April.

```sql
SELECT SUM(kwh) FROM readings
WHERE taken_at >= '2014-04-01' AND taken_at < '2014-05-01';
```

From the first day, included, to the first day of the next month, *not* included. It works in February. It works in leap years. It works in every language I have been forced to use, and it has never brought anybody to my desk.
