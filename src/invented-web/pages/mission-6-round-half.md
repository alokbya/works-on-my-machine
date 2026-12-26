---
format: 1
address: heapunderflow.example/questions/7703
kind: question
title: Math.Round(2.5) gives 2. Is my computer okay?
author: green_bar_gary
date: 2010-01-14
votes: 402
tags: [c#, math, rounding]
usefulness: wrong
foundBy:
  - c# Math.Round 2.5 gives 2
  - c# round half up
  - Math.Round rounds down
---
I learned in school that you round up from .5. Does C# know about this?

```csharp
Console.WriteLine(Math.Round(2.5));   // 2
Console.WriteLine(Math.Round(3.5));   // 4
```

--- answer
author: prefect_of_queries
date: 2010-01-14
votes: 455
accepted: true
leadsTo:
  - mission: mission-6
    answer: only-away-from-zero
    edit: add it to your own call
comments:
  - author: green_bar_gary
    text: Who thought that this was a good idea?
  - author: prefect_of_queries
    text: Bankers.
  - author: exhibit_a
    text: I work at a bank. We'd like to know who told you that.
---
It's called rounding to even. An exact half goes to the neighbor that is an even number, so that the ups and downs cancel out over time. If you want the version from school, say so:

```csharp
Console.WriteLine(Math.Round(2.5, MidpointRounding.AwayFromZero));   // 3
```

It also works with decimals: `Math.Round(price, 2, MidpointRounding.AwayFromZero)`.

--- answer
author: string_theory
date: 2012-05-30
votes: 62
leadsTo:
  - mission: mission-6
    answer: fix
    edit: use the names from your own code
comments:
  - author: green_bar_gary
    text: So the half has to be a real half.
  - author: string_theory
    text: Yes. And a double is full of nearly halves.
---
This is right, and for prices it still isn't enough. Try it with an amount in a `double`:

```csharp
double tax = 4.35 * 0.5;
Console.WriteLine(Math.Round(tax, 2, MidpointRounding.AwayFromZero));   // 2.17, and not 2.18
```

On paper that's 2.175. But a `double` can't hold 4.35, it holds something a tiny bit smaller. So the result isn't a half, and it goes down, whatever you tell `Math.Round`. With `decimal` there is a real half to round:

```csharp
decimal tax = 4.35m * 0.5m;
Console.WriteLine(Math.Round(tax, 2, MidpointRounding.AwayFromZero));   // 2.18
```

You need both: the right kind of number, *and* the right kind of rounding.
