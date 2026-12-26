---
format: 1
address: heapunderflow.example/questions/20655
kind: question
title: "CS0019: Operator '*' cannot be applied to operands of type 'decimal' and 'double'"
author: first_week
date: 2011-06-07
votes: 129
tags: [c#, compiler-errors, decimal]
usefulness: helpful
foundBy:
  - CS0019
  - "error CS0019: Operator '*' cannot be applied to operands of type 'decimal' and 'double'"
  - multiply decimal and double c#
---
```csharp
decimal price = 40m;
double discount = 0.15;
decimal saved = price * discount;
```

Both are numbers. I can multiply them on paper. Why can't C#?

--- answer
author: hollis_k
date: 2011-06-07
votes: 166
accepted: true
leadsTo:
  - mission: mission-6
    answer: only-decimal
    edit: use the names from your own code
comments:
  - author: first_week
    text: And if I convert the price to a double instead?
  - author: hollis_k
    text: Then it compiles, and one day somebody from accounting comes to your desk.
---
One of them is exact and the other one isn't. C# won't decide for you which of the two the result should be. For money, it should be the exact one:

```csharp
decimal saved = price * (decimal)discount;
```

The cast is safe for a number that somebody typed, such as `0.15`. It drops the tiny error at the far end, and you get `0.15` exactly.

--- answer
author: two_line_tess
date: 2011-06-08
votes: 48
---
Better: make `discount` a `decimal` where it's born, and you never see this message again. If it comes out of a database, look for a method such as `GetDecimal` next to the `GetDouble`.

```csharp
decimal discount = 0.15m;
```

After that, the compiler will complain in all the places that still have a `double`. Let it. It's a to-do list.
