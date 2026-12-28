---
format: 1
address: rungs.example/docs/2
kind: documentation
title: "Rungs 2: the manual"
author: Odile Marchetti
date: 2015-10-06
usefulness: helpful
foundBy:
  - rungs From Above Until
  - rungs 2 manual
  - Ladder TryFind
leadsTo:
  - mission: mission-7
    answer: fix
    edit: use your own limits and values, and decide for each limit which side it belongs to
---
A ladder is a list of rungs. Each rung says where it begins, and it goes on until the next one begins.

```csharp
var postage = new Ladder<decimal>()
    .From(0m, 4.50m)
    .From(2m, 7m)
    .From(10m, 12m);

Console.WriteLine(postage.Find(1.8m));   // 4.50
Console.WriteLine(postage.Find(2m));     // 7
Console.WriteLine(postage.Find(400m));   // 12
```

```table
Name | What it does
`From(start, value)` | Adds a rung. It begins at this number, and the number belongs to it.
`Above(limit, value)` | Adds a rung. It begins right after this number, and the number still belongs to the rung below.
`Until(end)` | Ends the ladder. This number is the first one that has no rung.
`Find(number)` | The value for a number. Throws an `OffTheLadderException` if there is no rung.
`TryFind(number, out value)` | The same, but it returns `false` and throws nothing.
```

## Both kinds of limits

"From 65 on, you pay less" and "above 20 kilos, you pay more" are different sentences, and both are common. Use the word that your price list uses. You can mix them in one ladder:

```csharp
var luggage = new Ladder<string>()
    .From(0m, "free")
    .Above(20m, "ten dollars")
    .Until(32m);

Console.WriteLine(luggage.Find(20m));      // free
Console.WriteLine(luggage.Find(20.1m));    // ten dollars
```

## Where it ends

Without `Until`, the last rung goes on forever. With it, there is a first number that isn't on the ladder, and you have to say what happens then:

```csharp
string price;
if (!luggage.TryFind(32m, out price))
{
    price = "Please talk to us";
}

Console.WriteLine(price);   // Please talk to us
```

Look at what `TryFind` returns. If it is `false`, the value is empty, and an empty number is a 0. That looks a lot like a price.

## If you come from version 1

`UpTo` and `Otherwise` are still there, and your compiler will tell you that they are outdated. It can't tell you that a limit has moved. A test can, if it asks for a number that is exactly on a limit. If you have no such test, write one *before* you update, while the old answer is still easy to get.
