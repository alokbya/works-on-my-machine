---
format: 1
address: csharp-handbook.example/filtering-lists
kind: documentation
title: "Lists: Where, Sum, Select and the arrow"
author: Handbook editors
date: 2015-03-24
usefulness: helpful
foundBy:
  - c# arrow =>
  - c# lambda
  - c# where sum list
  - "error CS1061: does not contain a definition for 'Where'"
---
Most work on lists is picking some items and doing something with them. C# has a method for each step:

```csharp
var overdue = loans.Where(loan => loan.DaysLate > 0);
decimal fines = overdue.Sum(loan => loan.Fine);
```

## The arrow

`loan => loan.DaysLate > 0` is a small function without a name, a *lambda*. On the left of the arrow is its input, and on the right its result. `Where` calls it once for each item and keeps the items for which it says `true`.

`loan` is a name that *you* choose, right there. `x => x.DaysLate > 0` does exactly the same. The names after the dot are different: they belong to the items in the list, and you have to use the ones that exist.

Join two conditions with `&&` (and) or `||` (or).

If you come from a language without this, here is the same thing as a loop:

```csharp
decimal fines = 0;
foreach (var loan in loans)
{
    if (loan.DaysLate > 0)
    {
        fines += loan.Fine;
    }
}
```

## The usual methods

```table
Method | Gives you
`Where(…)` | The items for which the condition is true
`Select(…)` | One new thing for each item, such as `loans.Select(loan => loan.Title)`
`Sum(…)` | The total
`OrderBy(…)` | The items, sorted
`Single()` | The only item. Stops the program if there are none or several
`ToList()` | A real list, made now
```

They live in `System.Linq`. Without `using System.Linq;` at the top of the file, the compiler claims that your list `does not contain a definition for 'Where'` (CS1061).

## Numbers with an m

Money is a `decimal`, and a decimal number in C# code ends in `m`: `12.50m`. Without the `m` it is a different kind of number, and you get CS0664.
