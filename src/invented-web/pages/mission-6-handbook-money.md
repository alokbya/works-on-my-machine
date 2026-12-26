---
format: 1
address: csharp-handbook.example/money
kind: documentation
title: "Numbers for money: decimal"
author: Handbook editors
date: 2015-05-18
usefulness: helpful
foundBy:
  - c# double or decimal for money
  - c# decimal m suffix
  - c# convert double to decimal
leadsTo:
  - mission: mission-6
    answer: only-decimal
    edit: use the names from your own code
---
Use a `decimal` for money. A `double` is made for things that are measured, such as a weight or a temperature. It holds most fractions only *nearly*:

```csharp
Console.WriteLine(0.1 + 0.2 == 0.3);      // False
Console.WriteLine(0.1m + 0.2m == 0.3m);   // True
```

## Writing one

A number with a point in it is a `double`, unless there is an `m` behind it:

```csharp
decimal fee = 12.5m;
```

Without the `m`, you get **CS0664**, *Literal of type double cannot be implicitly converted to type 'decimal'*.

## The two don't mix

The compiler refuses to calculate with both of them in one step. The message is **CS0019**, *Operator '\*' cannot be applied to operands of type 'decimal' and 'double'*. That's a favor. Decide for one, and convert the other:

```csharp
double rate = 1.35;
decimal price = 860m;

decimal discount = price * (decimal)rate / 100;   // 11.61
```

It's better if there is no `double` to begin with. Follow the number back to the place where your program gets it, change the type there, and let the compiler show you every other place.

## Whole cents

A `decimal` is exact, but it doesn't know that there is nothing smaller than a cent. `price / 7` has 26 digits behind the point. When and how to round is a question of its own: see [Rounding](csharp-handbook.example/rounding).
