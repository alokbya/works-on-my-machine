---
format: 1
address: semicolonsandsourdough.example/zero-percent-water
kind: blog
title: A dough with 0% water
author: Paulette
date: 2015-10-18
usefulness: helpful
foundBy:
  - c# fraction becomes 0
  - my calculation returns zero c#
  - c# int / int 0
leadsTo:
  - mission: mission-4
    answer: fix
    edit: use the names from your own code
comments:
  - author: Dov
    text: Seven weeks! You are getting faster.
  - author: Paulette
    text: I had a deadline. It was rising.
---
Bakers count everything against the flour. A dough with 1000 grams of flour and 720 grams of water has "72% water". It's the only number that anybody asks me about, so I wrote a small page for it. And the page told the whole bakery that my bread is **0% water**.

The bakers were interested. They asked how I had done it.

Here is how I had done it:

```csharp
int water = 720;
int flour = 1000;
decimal hydration = water / flour * 100;
```

I looked at the last line for a long time, because that is where I have a `decimal`. That was the wrong end. C# starts on the left, with two whole numbers, and `720 / 1000` for whole numbers is 0. Then it takes 0 times 100. Then it puts a 0 into my lovely `decimal`.

It's like cutting the loaf before you bake it. You can't put it back together in the oven.

So I let the 100 go first, and gave it an `m`, which makes it a `decimal`:

```csharp
decimal hydration = 100m * water / flour;
```

72. The bakers were a little disappointed.

How I found it, for the next time, because there will be a next time: I printed `water / flour` alone. When your calculation returns zero, print the first half of it. If the fraction is gone there already, the rest of the line is innocent.
