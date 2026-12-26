---
format: 1
address: gordscodeattic.example/2008/04/rounding-money
kind: blog
title: Rounding money once and for all
author: Gord
date: 2008-04-13
usefulness: outdated
foundBy:
  - c# add 0.5 and floor
  - round to cents trick
  - Math.Floor money rounding
comments:
  - author: Priti
    text: 1.005 gives me 1 and not 1.01.
  - author: Gord
    text: Who charges 1.005 for anything??
  - author: Priti
    text: The bank. Every month.
  - author: Gord
    text: Fair enough. Then add a bit MORE than a half. 0.50001 or so. Works a treat.
---
Evening all. The label printer has been returned to the shop. We won't speak of it again.

Somebody at the club noticed that `Math.Round` in C# sends some halves down and some up. I have no idea what they were thinking. You don't need it! Every programmer of my generation knows how to round:

```csharp
double cents = Math.Floor(amount * 100 + 0.5);
double rounded = cents / 100;
```

Add a half, cut off the rest, done. It always goes UP, as it should. I have used this since 1986 and nobody has ever complained about a cent. (Two people have complained about ten cents, but that was something else.)

It's all `double`, so it is also nice and fast.

Next week: we are getting a second server!

Gord
