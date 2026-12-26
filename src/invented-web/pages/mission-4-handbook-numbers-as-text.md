---
format: 1
address: csharp-handbook.example/numbers-as-text
kind: documentation
title: Numbers as text
author: Handbook editors
date: 2015-04-13
usefulness: helpful
foundBy:
  - c# number to string without decimals
  - c# ToString("0")
  - c# format number as percent
  - c# ToString("C")
---
`ToString()` writes a number as it is. With a pattern between the brackets, it writes the number as you want it:

```csharp
decimal fine = 1234.565m;
Console.WriteLine(fine.ToString("0"));      // 1235
Console.WriteLine(fine.ToString("0.00"));   // 1234.57
Console.WriteLine(fine.ToString("#,##0"));  // 1,235
Console.WriteLine(fine.ToString("C"));      // $1,234.57
```

A `0` in the pattern is a digit that is always there. A `#` is a digit that is only there if it is needed.

## The text is rounded, the number is not

`fine` is still `1234.565` afterwards. A pattern changes what people see, and nothing else.

This also means that a pattern cannot rescue a number. If a share is `0.42` and the pattern is `"0"`, then the text is `0`. And if a calculation has already thrown the fraction away, no pattern brings it back. See [Dividing whole numbers](csharp-handbook.example/dividing-numbers).

## Percent

The easiest way is to calculate from 0 to 100, and to put the sign behind it yourself:

```csharp
decimal percent = 37.5m;
Console.WriteLine(percent.ToString("0") + "%");   // 38%
```

There is also a pattern `"P0"`, which multiplies by 100 for you. Use one or the other. If you use both, a library that is 38% full becomes 3,750% full, and the fire department has questions.
