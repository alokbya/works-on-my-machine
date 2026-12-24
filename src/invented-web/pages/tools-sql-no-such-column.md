---
format: 1
address: heapunderflow.example/questions/15240
kind: question
title: "\"no such column\", but the column is right there"
author: tab_hoarder
date: 2011-05-26
votes: 58
tags: [sql, quotes]
usefulness: helpful
foundBy:
  - "no such column: posted_on"
  - "no such column: \"Checking\" - should this be a string literal in single-quotes?"
  - "near \"FORM\": syntax error"
  - "no such table: customer"
---
I want all the accounts that are called Checking.

```sql
SELECT * FROM accounts WHERE nickname = Checking;
```

The database says `no such column: Checking`. I am not asking for a column called Checking. I am asking for the opposite.

--- answer
author: ingrid_v
date: 2011-05-26
votes: 83
accepted: true
comments:
  - author: tab_hoarder
    text: I have been putting it in double quotes all morning.
  - author: ingrid_v
    text: That is the same mistake in a nicer coat.
---
Without quotes, `Checking` is a name, and the only names in that place are columns. Text goes between **single** quotes:

```sql
SELECT * FROM accounts WHERE nickname = 'Checking';
```

Double quotes are for names too, so they do not help.

The other things that it says to me before my first coffee:

- `no such column: posted_on`: that column has a different name. Look at the table, do not guess.
- `no such table: customer`: it is `customers`. It is always the other one.
- `near "FORM": syntax error`: read the word in quotes, then the word before it. Somewhere there it stopped making sense. Here it is `FROM`.
- `incomplete input`: it was waiting for the rest of your sentence.

--- answer
author: mr_semicolon
date: 2011-05-27
votes: 4
---
It printed the name of the column that does not exist. This is the most helpful error message in our entire industry and you came here with it.
