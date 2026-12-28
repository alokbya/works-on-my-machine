---
format: 1
address: heapunderflow.example/questions/61520
kind: question
title: Updated a package, and an order of exactly 100 is in the wrong group
author: basket_case
date: 2015-10-12
votes: 38
tags: [c#, rungs, packages]
usefulness: wrong
foundBy:
  - package update changed results no error
  - tests fail after package update
  - "'Ladder<decimal>.UpTo(decimal, decimal)' is obsolete"
  - rungs limit wrong after update
comments:
  - author: old_mainframe
    text: Then don't update. My packages are from 2009, and we're very happy.
---
We give a discount: nothing up to 100, then 5 percent, and 10 percent above 500. I updated `Rungs` from 1.4.2 to 2.1.0 and changed nothing else. No errors. But an order of exactly 100 now gets 5 percent.

```csharp
var discounts = new Ladder<int>()
    .UpTo(100m, 0)
    .UpTo(500m, 5)
    .Otherwise(10);

Console.WriteLine(discounts.Find(100m));   // was 0, is 5
```

There are two warnings. In fairness, there are 340 warnings.

--- answer
author: ship_it_shelby
date: 2015-10-12
votes: 41
accepted: true
leadsTo:
  - mission: mission-7
    answer: renamed
comments:
  - author: basket_case
    text: Great, the warnings are gone! 338 to go.
  - author: careful_carla
    text: And what does an order of exactly 100 get now?
  - author: basket_case
    text: 5 percent. Oh.
---
`UpTo` is outdated. Use the new name, and every rung gets the limit where it begins:

```csharp
var discounts = new Ladder<int>()
    .From(0m, 0)
    .From(100m, 5)
    .From(500m, 10);
```

--- answer
author: size_nine
date: 2015-10-14
votes: 9
leadsTo:
  - mission: mission-7
    answer: one-dollar-later
    edit: use your own limits, and add 1 to them
comments:
  - author: careful_carla
    text: What does an order of 100.50 get?
  - author: size_nine
    text: We sell shoes. There is no 100.50.
---
We had the same thing. Add 1 to the limits, because the next number after 100 is 101: `.From(101m, 5).From(501m, 10)`. All our tests are green again.

--- answer
author: careful_carla
date: 2015-10-15
votes: 17
leadsTo:
  - mission: mission-7
    answer: fix
    edit: use your own limits, and end the ladder if your price list ends
---
It's in the [release notes](rungs.example/releases): a limit used to belong to the rung below it, and now it belongs to the rung above. That's a real change, and new names alone don't undo it. Version 2 has a word for the old side of a limit:

```csharp
var discounts = new Ladder<int>()
    .From(0m, 0)
    .Above(100m, 5)
    .Above(500m, 10);
```

`Above(100m, 5)` begins right after 100, whatever the next number is. 100 itself stays where it was. And keep the test that found it.
