---
format: 1
address: nullterminated.example/log/not-there
kind: blog
title: the number is not there
author: vk
date: 2012-08-02
usefulness: helpful
foundBy:
  - double cannot store 0.1
  - floating point 0.30000000000000004
  - why is double not exact
leadsTo:
  - mission: mission-6
    answer: only-decimal
    edit: use the names from your own code
comments:
  - author: anon
    text: so every price on the internet is wrong
  - author: vk
    text: a little
---
somebody asked me why his sum of prices is wrong. he had checked the code four times. the code is fine. the numbers are not there.

a `double` is a floating point number. it counts in halves, quarters, eighths and so on. 0.5 is there. 0.75 is there. 0.1 is not. it takes the nearest neighbor and says nothing about it.

you can ask it:

```csharp
Console.WriteLine((0.1).ToString("F20"));     // 0.10000000000000000555
Console.WriteLine((4.275).ToString("F20"));   // 4.27500000000000035527
Console.WriteLine((8.925).ToString("F20"));   // 8.92500000000000071054
```

some are too big, some are too small. you cannot see which from outside. and after a few calculations it is somewhere else again:

```csharp
Console.WriteLine(0.1 + 0.2);               // 0.30000000000000004
Console.WriteLine(5700 * 0.9 / 100 / 12);   // 4.2749999999999995
```

on paper the second one is 4.275.

for my uptime table this does not matter. for money it does. there is a type that counts in tenths, like people. it is called `decimal`:

```csharp
Console.WriteLine(5700 * 0.9m / 100 / 12);   // 4.275
```

*"is it slower"* yes. you are adding up prices. it is fine
