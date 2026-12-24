---
format: 1
address: rowsandregrets.example/what-do-the-broken-ones-have-in-common
kind: blog
title: What do the broken ones have in common?
author: Ingrid Vance
date: 2015-03-30
tags: [sql, detective work]
usefulness: helpful
foundBy:
  - find out which rows crash the page
  - program works for some rows and not for others
  - what do the crashing customers have in common
comments:
  - author: Priya N.
    text: Did you ever find the person with the birthday on February 30?
  - author: Ingrid Vance
    text: She is lovely. She sends a card every year, on various days.
---
A developer stood at my desk. "The page crashes for some people."

"Which people?"

"Some."

This is how all my stories begin. Since I get asked about it more often than about anything else, here is my entire method. It needs a pencil.

**One.** Write down three that crash and three that do not. Not one. One is an anecdote.

**Two.** Put them next to each other, with everything that the page would have read about them:

```sql
SELECT patients.id, patients.name, visits.arrived_at, visits.left_at
FROM patients
JOIN visits ON visits.patient_id = patients.id
WHERE patients.id IN (4, 9, 15, 16, 23, 42)
ORDER BY patients.id;
```

**Three.** Read it by *column*, not by row. You are looking for a column where the bad ones agree with each other and disagree with the good ones. Here is the first half of ours:

```table
id | name | arrived_at | left_at
4 | A. Moreau | 2015-03-02 09:10:00 | 2015-03-02 10:00:00
9 | B. Farrow | 2015-03-27 14:30:00 | 
15 | L. Okafor | 2015-03-05 11:00:00 | 2015-03-05 11:45:00
```

Number 9 crashes. Number 9 has not left yet. The page wanted to know when she left.

**Four.** Count. If your idea is right, this finds *exactly* the ones that crash, and nobody else:

```sql
SELECT COUNT(*) FROM visits WHERE left_at IS NULL;
```

Then go back to whoever wrote the page. Do not say "your code is wrong". Say "what should it show for somebody who is still here?" They will go quiet, and then they will fix it themselves.
