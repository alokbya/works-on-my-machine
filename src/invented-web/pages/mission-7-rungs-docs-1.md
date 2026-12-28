---
format: 1
address: rungs.example/docs/1
kind: documentation
title: "Rungs 1: the manual"
author: Odile Marchetti
date: 2013-03-11
usefulness: outdated
foundBy:
  - rungs UpTo Otherwise
  - rungs version 1 manual
  - Ladder UpTo Otherwise Find
---
A ladder is a list of limits, and each limit has a value. You ask for a number, and you get the value of the rung that it's on.

```csharp
var postage = new Ladder<decimal>()
    .UpTo(2m, 4.50m)
    .UpTo(10m, 7m)
    .Otherwise(12m);

Console.WriteLine(postage.Find(1.8m));   // 4.50
Console.WriteLine(postage.Find(2m));     // 4.50
Console.WriteLine(postage.Find(2.1m));   // 7
Console.WriteLine(postage.Find(400m));   // 12
```

```table
Name | What it does
`UpTo(limit, value)` | Adds a rung. The limit itself belongs to it.
`Otherwise(value)` | Adds the last rung, for everything above the highest limit.
`Find(number)` | The value for a number.
`Count` | How many rungs there are. Somebody asked for it.
```

The limits have to go up. If they don't, the ladder says so when you build it, and not at three in the morning when you use it.

If there is no `Otherwise`, then `Find` throws an `InvalidOperationException` for a number above the highest limit. Most people want an `Otherwise`.
