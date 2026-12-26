---
format: 1
address: heapunderflow.example/questions/12066
kind: question
title: How do I list all customers, even those without orders?
author: day_three
date: 2010-08-24
votes: 312
tags: [sql, join]
usefulness: wrong
foundBy:
  - sql show customers without orders
  - sql list all customers even without orders
  - join leaves out rows
---
My query shows every customer and the total of their orders. Customers who have never ordered anything aren't in the result at all. My boss wants to see them, so that somebody can call them.

```sql
SELECT customers.name, SUM(orders.total) AS spent
FROM customers
JOIN orders ON orders.customer_id = customers.id
GROUP BY customers.id, customers.name;
```

--- answer
author: prefect_of_queries
date: 2010-08-24
votes: 341
accepted: true
leadsTo:
  - mission: mission-5
    answer: left-join-only
comments:
  - author: day_three
    text: One word! There they are.
  - author: kettle_black
    text: I did this, and nothing changed. I also have a WHERE for the year, does that matter?
  - author: prefect_of_queries
    text: No.
  - author: kettle_black
    text: It does.
---
`JOIN` only keeps pairs. Write `LEFT JOIN`, and it keeps everybody from the table on the left, with or without orders:

```sql
SELECT customers.name, SUM(orders.total) AS spent
FROM customers
LEFT JOIN orders ON orders.customer_id = customers.id
GROUP BY customers.id, customers.name;
```

--- answer
author: ingrid_v
date: 2013-02-14
votes: 45
comments:
  - author: day_three
    text: We called them. Most of them had not noticed that they were customers.
---
For anybody who comes here with a `WHERE` in their query, because I see it every month: `LEFT JOIN` keeps your people, and then the `WHERE` throws them out again. [Question 18340](heapunderflow.example/questions/18340) is the one you want.
