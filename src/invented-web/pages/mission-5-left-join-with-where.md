---
format: 1
address: heapunderflow.example/questions/18340
kind: question
title: LEFT JOIN acts like a normal JOIN as soon as I add a WHERE
author: kettle_black
date: 2011-01-12
votes: 204
tags: [sql, left-join, where]
usefulness: helpful
foundBy:
  - left join where not working
  - left join still missing rows
  - sql left join with date condition
---
I run a tea shop. I want every member of our tea club, and what they bought in December. If they bought nothing, I want to see that too.

```sql
SELECT members.name, SUM(purchases.amount) AS spent
FROM members
LEFT JOIN purchases ON purchases.member_id = members.id
WHERE purchases.bought_on >= '2010-12-01' AND purchases.bought_on < '2011-01-01'
GROUP BY members.id, members.name;
```

I did write `LEFT JOIN`. The quiet members are still missing. Is my database broken?

--- answer
author: ingrid_v
date: 2011-01-12
votes: 267
accepted: true
leadsTo:
  - mission: mission-5
    answer: fix
    edit: "use the bank's tables, keep the question marks, and turn an empty sum into 0"
comments:
  - author: kettle_black
    text: So I moved one word, and it's a different question.
  - author: ingrid_v
    text: It is. ON asks "which purchases belong to this member?" WHERE asks "who may stay?"
---
It isn't. Think of it as two people at a door.

The first one is `LEFT JOIN`. She lets in every member. If a member has no purchases, she writes `NULL` in all the purchase columns and waves them through.

The second one is `WHERE`. He asks everybody for the date of their purchase. The quiet members show him a `NULL`. `NULL` is never later than anything, so he sends them home.

Give the dates to the first one:

```sql
SELECT members.name, SUM(purchases.amount) AS spent
FROM members
LEFT JOIN purchases ON purchases.member_id = members.id
    AND purchases.bought_on >= '2010-12-01' AND purchases.bought_on < '2011-01-01'
GROUP BY members.id, members.name;
```

--- answer
author: ship_it_shelby
date: 2011-01-13
votes: 96
leadsTo:
  - mission: mission-5
    answer: or-is-null
comments:
  - author: kettle_black
    text: This worked in the first month. Now it's losing people again.
  - author: ingrid_v
    text: "It loses everybody who bought something, but not in that month. They have dates. Just the wrong ones."
  - author: ship_it_shelby
    text: Only regulars, then.
---
You can keep the `WHERE` and just let the empty ones through:

```sql
WHERE (purchases.bought_on >= '2010-12-01' AND purchases.bought_on < '2011-01-01')
   OR purchases.bought_on IS NULL
```
