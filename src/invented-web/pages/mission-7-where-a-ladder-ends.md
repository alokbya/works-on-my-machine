---
format: 1
address: heapunderflow.example/questions/40266
kind: question
title: How do I say where a price list ends?
author: parcel_paul
date: 2013-08-19
votes: 27
tags: [c#, rungs]
usefulness: outdated
foundBy:
  - price list ends at a limit c#
  - no price above a limit
  - rungs last rung without a value
---
We send parcels up to 30 kilos. From 30 on, we don't. My price list is a `Ladder<decimal>` with three rungs, and it's happy to sell me a stamp for a horse. How do I tell it that it's over?

--- answer
author: mr_semicolon
date: 2013-08-19
votes: 33
accepted: true
leadsTo:
  - mission: mission-7
    answer: otherwise-as-the-end
    edit: use your own limits and values
comments:
  - author: parcel_paul
    text: Works, thanks. The horse can walk.
  - author: careful_carla
    text: "This was right in 2013. Since version 2, a parcel of exactly 2 kilos pays for 10."
---
You can't end it, but the last rung can have nothing in it. Make the value nullable, and give that to `Otherwise`:

```csharp
var postage = new Ladder<decimal?>()
    .UpTo(2m, 4.50m)
    .UpTo(10m, 7m)
    .UpTo(30m, 12m)
    .Otherwise(null);
```

--- answer
author: nightshift_nora
date: 2015-10-20
votes: 6
leadsTo:
  - mission: mission-7
    answer: pasted-postage
  - mission: mission-7
    answer: fix
    edit: use your own limits, values and names
comments:
  - author: parcel_paul
    text: After two years! I had started to think about the horse again.
  - author: nightshift_nora
    text: "Look at the 30. Until(30m) means that a parcel of exactly 30 kilos has no price. If yours has one, write that down differently."
---
In version 2, a ladder can end. This is ours, and we also stop at 30:

```csharp
static readonly Ladder<decimal> Postage = new Ladder<decimal>()
    .From(0m, 4.50m)
    .Above(2m, 7m)
    .Above(10m, 12m)
    .Until(30m);

static decimal? PriceFor(decimal weight)
{
    decimal price;
    return Postage.TryFind(weight, out price) ? price : (decimal?)null;
}
```

If the answer is `null`, the page says "please come to the counter".
