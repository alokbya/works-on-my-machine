---
format: 1
address: heapunderflow.example/questions/61977
kind: question
title: One row for every customer, with the total of October, and 0 if there was nothing
author: teller_window_two
date: 2015-11-03
votes: 4
tags: [sql, sqlite, reporting]
usefulness: helpful
foundBy:
  - sql total per customer per month 0 if none
  - total of the month for every customer sql
  - sql show 0 instead of missing row
comments:
  - author: teller_window_two
    text: Yes, our tables are called customers and transactions. It's a credit union. What else would they be called?
---
I need a list for October. Every customer of ours has to be on it exactly once, with the total of their transactions. No transactions means 0. My version loses the ones with nothing.

--- answer
author: nightshift_nora
date: 2015-11-04
votes: 9
accepted: true
leadsTo:
  - mission: mission-5
    answer: pasted-fixed-dates
  - mission: mission-5
    answer: fix
    edit: put question marks where the two dates are, so that the program can fill in the month
comments:
  - author: teller_window_two
    text: Perfect, everybody is there!
  - author: careful_carla
    text: "To anybody who puts this into a program: the dates are written into the query. The September page will then show October too, and it won't tell you."
  - author: nightshift_nora
    text: "Correct. In a program, both dates should be a ? that the program fills in."
---
Your tables have the same names as mine, so you can take it as it is:

```sql
SELECT c.id, c.name, IFNULL(SUM(t.amount_cents), 0) AS total_cents
FROM customers c
LEFT OUTER JOIN transactions t
    ON c.id = t.customer_id AND t.posted_at >= '2015-10-01' AND t.posted_at < '2015-11-01'
GROUP BY c.id, c.name
ORDER BY c.name;
```

The dates are part of the `ON`, and there is no `WHERE` at all. That's on purpose. `IFNULL` turns "nothing" into 0.
