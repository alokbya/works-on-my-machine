---
format: 1
address: csharp-handbook.example/dividing-numbers
kind: documentation
title: Dividing whole numbers, and getting the rest back
author: Handbook editors
date: 2015-07-06
usefulness: helpful
foundBy:
  - c# integer division
  - c# int divided by int
  - c# divide two int get decimal
leadsTo:
  - mission: mission-4
    answer: fix
    edit: use the names from your own code
---
In C#, the kind of the result depends on the kind of the two numbers, and not on where you put the result.

```table
You write | You get | Because
`7 / 2` | `3` | Both are an `int`. The rest is thrown away, and not rounded
`7 % 2` | `1` | This is the rest
`7m / 2` | `3.5` | One of them is a `decimal`
`7.0 / 2` | `3.5` | One of them is a `double`
`1 / 2` | `0` | See the first line
```

The last line causes more trouble than all the others together. It looks like a half.

## Two variables

You cannot write an `m` behind a variable. Put the type that you want in front of it, in round brackets. This is called a *cast*:

```csharp
int late = 3;
int books = 8;

decimal wrong = late / books;              // 0
decimal alsoWrong = (decimal)(late / books); // 0, because the brackets are done first
decimal right = (decimal)late / books;     // 0.375
```

One of the two is enough. The other one follows.

## In a longer calculation

C# works through `*` and `/` from left to right. As soon as one `decimal` has joined, everything after it is a `decimal` too:

```csharp
decimal percent = 100m * late / books;     // 37.5
```

Here, `100m * late` comes first, and the division never sees two whole numbers.

How to write the result as `38%` is explained in [Numbers as text](csharp-handbook.example/numbers-as-text).
