---
format: 1
address: heapunderflow.example/questions/33512
kind: question
title: Why is the SUM of nothing NULL and not 0?
author: rowan_t
date: 2013-03-05
votes: 77
tags: [sql, "null", c#]
usefulness: helpful
foundBy:
  - sql sum returns null instead of 0
  - "InvalidOperationException: Column 'total_cents' is NULL in this row."
  - sum of no rows is null
---
I finally have the members without payments in my result. Now my program crashes on exactly those:

```text
Column 'paid' is NULL in this row.
```

They paid nothing. Nothing is 0. Who decided this?

--- answer
author: hollis_k
date: 2013-03-05
votes: 93
accepted: true
leadsTo:
  - mission: mission-5
    answer: fix
    edit: use the name of your own column
comments:
  - author: rowan_t
    text: That worked. I'm still angry.
  - author: hollis_k
    text: Most people stay a little angry about this one.
---
A committee. The idea is that `SUM` had no numbers to add, so it doesn't know. 0 would be a claim.

If you want to make that claim, make it in the query:

```sql
SELECT COALESCE(SUM(amount), 0) AS paid
FROM payments
WHERE member_id = 2;
```

`COALESCE` takes the first of its values that isn't `NULL`. Mind the brackets: it's `COALESCE(SUM(amount), 0)`. The other way round, `SUM(COALESCE(amount, 0))` only helps if there is a row at all. After a `LEFT JOIN` there is one, so there it works too.

--- answer
author: mr_semicolon
date: 2013-03-06
votes: 21
---
You can also leave the query alone and ask in your program before you read the column. Most database libraries have something like `IsNull`:

```csharp
decimal paid = row.IsNull("paid") ? 0m : row.GetMoney("paid");
```

It is correct. It is also one more thing that the next person has to remember, and the next person is you.
