---
format: 1
address: heapunderflow.example/questions/47106
kind: question
title: Orders from the last day of our sale are not in the total
author: basket_case
date: 2014-12-02
votes: 19
tags: [c#, linq, webshop]
usefulness: helpful
foundBy:
  - orders between two dates c#
  - total is wrong last day not included
  - "orders.Where OrderDate"
---
We sell candles. The sale ran up to and including November 30. The report says that nobody bought anything on the 30th, and I packed those boxes myself, so I have doubts.

I need all orders between two dates. `start` is November 14 and `end` is November 30. Can somebody just give me the line?

--- answer
author: wick_and_tired
date: 2014-12-02
votes: 26
accepted: true
leadsTo:
  - mission: mission-2
    answer: pasted-unrenamed
  - mission: mission-2
    answer: fix
    edit: change the names to transactions, PostedAt, monthStart and monthEnd
comments:
  - author: basket_case
    text: "€312 of candles just appeared. You are a hero."
  - author: paste_and_pray
    text: "I get error CS0103: The name 'orders' does not exist in the current context."
  - author: wick_and_tired
    text: "@paste_and_pray Do you have a list called orders?"
  - author: paste_and_pray
    text: No.
  - author: wick_and_tired
    text: Well then.
---
Here is the line. We must be using the same shop template, because these are my names too:

```csharp
orders.Where(o => o.OrderDate >= start && o.OrderDate < end.AddDays(1))
```

`end` is the very first moment of the 30th, not the last one. So go one day further and stop just *before* it.

Put `.Sum(o => o.Total)` behind it if you want the money.
