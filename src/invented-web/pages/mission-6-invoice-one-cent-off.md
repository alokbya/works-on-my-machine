---
format: 1
address: heapunderflow.example/questions/44617
kind: question
title: Some of our invoices are one cent too low
author: basket_case
date: 2014-10-09
votes: 37
tags: [c#, decimal, rounding, money]
usefulness: helpful
foundBy:
  - c# one cent off
  - c# amount one cent too low
  - c# calculate percent of money rounding
comments:
  - author: old_mainframe
    text: How much is it all together?
  - author: basket_case
    text: Eleven cents since spring. The tax office has sent a letter. The stamp was 49 cents.
---
We sell candles, and we have to add a tax. On most invoices it's right. On some it's one cent too low, and it's never too high. Can somebody just give me the lines?

--- answer
author: wick_and_tired
date: 2014-10-09
votes: 52
accepted: true
leadsTo:
  - mission: mission-6
    answer: pasted-without-cast
  - mission: mission-6
    answer: fix
    edit: change the names, turn a rate that is a double into a decimal, and divide by 12
comments:
  - author: basket_case
    text: "All eleven cents are back. I'm sending them to the tax office in an envelope."
  - author: paste_and_pray
    text: "CS0019: Operator '*' cannot be applied to operands of type 'decimal' and 'double'."
  - author: wick_and_tired
    text: "@paste_and_pray Then your rate is a double. Mine is a decimal. Write (decimal) in front of it."
  - author: careful_carla
    text: "Also: multiply first and divide last. 1 / 12 never ends, not even in a decimal, and if you round what's left of it, you're a cent off again."
---
Our shops really must be related. This is ours:

```csharp
decimal tax = invoice.Amount * invoice.Rate / 100;
return Math.Round(tax, 2, MidpointRounding.AwayFromZero);
```

Two things matter. Everything in it is a `decimal`. And `AwayFromZero` gives the half cent to the bigger side, which the tax office likes, because it's their side.
