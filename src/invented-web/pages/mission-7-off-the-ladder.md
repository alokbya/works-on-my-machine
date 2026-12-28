---
format: 1
address: heapunderflow.example/questions/61811
kind: question
title: "OffTheLadderException: There is no rung for 80"
author: hollis_k
date: 2015-10-29
votes: 12
tags: [c#, rungs, exceptions]
usefulness: wrong
foundBy:
  - "OffTheLadderException: There is no rung for 50000."
  - OffTheLadderException
  - TryFind returns 0
---
Our gym has a price for every age, and it ends at 80, because from then on it's free. Now the page crashes for the one member who is 80:

```text
OffTheLadderException: There is no rung for 80.
```

He was very nice about it. What do I do?

--- answer
author: paste_and_pray
date: 2015-10-29
votes: 14
accepted: true
leadsTo:
  - mission: mission-7
    answer: ignored-the-answer
    edit: use your own names
comments:
  - author: hollis_k
    text: Perfect. No crash, and he pays 0, as he should.
  - author: careful_carla
    text: You were lucky that yours is really free. Everybody else who does this gives something away.
---
Use `TryFind`. It never throws:

```csharp
int price;
prices.TryFind(age, out price);
return price;
```

--- answer
author: careful_carla
date: 2015-10-30
votes: 8
leadsTo:
  - mission: mission-7
    answer: fix
    edit: use your own names, and say what your price list says after its end
---
`TryFind` returns a `bool`, and the code above throws it away. After the end, `price` is 0, because an `int` has to be something. "Free" and "no price" are now the same number. Ask first:

```csharp
int price;
return prices.TryFind(age, out price) ? price + " dollars" : "free";
```

The exception wasn't wrong, by the way. Somebody ended that ladder on purpose, and it told you that nobody had thought about what comes after.
