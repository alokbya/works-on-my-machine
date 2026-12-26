---
format: 1
address: gordscodeattic.example/2006/11/percentages
kind: blog
title: Percentages WITHOUT fancy types
author: Gord
date: 2006-11-18
usefulness: outdated
foundBy:
  - c# percentage without decimal
  - multiply by 100 first
  - integer percentage trick
leadsTo:
  - mission: mission-4
    answer: whole-numbers
    edit: change the names
comments:
  - author: Priti
    text: My three numbers add up to 99.
  - author: Gord
    text: Nobody adds them up!
  - author: Priti
    text: I did, just now.
---
Evening all. The gutters are done, so back to programming.

A lot of beginners get a zero when they calculate a percentage. The "experts" will tell you to use `decimal` or `double` or what have you. Don't! Those are slow, and our server is from 1999. There is a much simpler trick. Multiply FIRST and divide AFTER:

```csharp
int percent = answered * 100 / asked;
```

No fancy types, no brackets. In our club, 52 of 89 members answered the letter about the parking lot, so that's 58 percent.

(My wife says that on her calculator it's 58.4 and that the next one is 66.7 and not 66. That's what I mean by fancy.)

It may be up to one percent too low, but it is never too high, and for most things that's fine. If somebody complains, tell them that it's the computer.

Next week: the label printer. FINALLY.

Gord
