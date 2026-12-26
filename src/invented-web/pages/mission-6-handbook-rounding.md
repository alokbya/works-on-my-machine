---
format: 1
address: csharp-handbook.example/rounding
kind: documentation
title: "Rounding: up, down and to the even one"
author: Handbook editors
date: 2015-06-22
usefulness: helpful
foundBy:
  - c# MidpointRounding
  - c# round to two decimals
  - c# round half a cent
leadsTo:
  - mission: mission-6
    answer: fix
    edit: use the names from your own code, and make sure that the number is a decimal
---
`Math.Round(number, 2)` rounds to two digits behind the point. For most numbers there is only one answer. The interesting ones lie exactly in the middle, such as half a cent:

```table
Number | `Math.Round(number, 2)` | `Math.Round(number, 2, MidpointRounding.AwayFromZero)`
`0.114m` | 0.11 | 0.11
`0.115m` | 0.12 | 0.12
`0.116m` | 0.12 | 0.12
`0.125m` | 0.12 | 0.13
`0.135m` | 0.14 | 0.14
`0.145m` | 0.14 | 0.15
```

Without the third value, a middle goes to the *even* neighbor. Every second one goes down, and in a long column that is fairer. With `AwayFromZero`, every middle goes to the bigger one, as in school. Neither is wrong. Which one you need is written down somewhere, in a contract or a law, and not in this handbook.

## The middle has to be the middle

A `double` often holds a number that's a tiny bit smaller than what you typed. It's then no longer in the middle, and no rule about middles is used:

```csharp
double nearly = 1.005;
decimal exactly = 1.005m;

Console.WriteLine(Math.Round(nearly, 2, MidpointRounding.AwayFromZero));    // 1
Console.WriteLine(Math.Round(exactly, 2, MidpointRounding.AwayFromZero));   // 1.01
```

So the kind of number comes first, and the rule second. See [Numbers for money](csharp-handbook.example/money).

## Round once, and late

Do the whole calculation, and round the result. If you round in the middle of it, the error takes part in everything that follows. The same is true for a division that never ends, so multiply before you divide.
