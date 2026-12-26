---
format: 1
address: heapunderflow.example/questions/51230
kind: question
title: How do I show what share of the votes each answer of a poll got?
author: show_of_hands
date: 2015-02-19
votes: 23
tags: [c#, percentage, poll]
usefulness: helpful
foundBy:
  - c# calculate share of total
  - c# percent of all
  - c# how many percent of the total
---
We asked the whole building what to do with the ping-pong table. I have the number of votes for each answer, and the number of all votes. Both are whole numbers. How do I get the share?

I found four answers to this question on this site. Two of them give 0.

--- answer
author: wick_and_tired
date: 2015-02-19
votes: 31
accepted: true
leadsTo:
  - mission: mission-4
    answer: pasted-fraction
  - mission: mission-4
    answer: fix
    edit: multiply by 100 before the rounding, and change the names
comments:
  - author: show_of_hands
    text: "Works! \"Sell it\" has 0.42 and \"Keep it\" has 0.58."
  - author: paste_and_pray
    text: Mine says 0%, although I copied it exactly.
  - author: wick_and_tired
    text: "@paste_and_pray 0.42 of something is 42 percent of it. My page draws bars, and a bar wants a number from 0 to 1. If you want to print it with a % behind it, you have to multiply by 100 first."
  - author: paste_and_pray
    text: Where is "first"?
  - author: wick_and_tired
    text: Before you round it. Otherwise there is nothing left to multiply.
---
Straight from our own poll page:

```csharp
decimal share = decimal.Round((decimal)votes / allVotes, 2);
```

The `(decimal)` has to stand in front of the first number and not around both. That's what the two zeros are about.

--- answer
author: ship_it_shelby
date: 2015-02-20
votes: 5
---
Whatever the numbers say, the table stays. Nobody has ever sold a ping-pong table.
