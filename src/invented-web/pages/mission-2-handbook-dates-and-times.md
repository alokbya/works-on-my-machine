---
format: 1
address: csharp-handbook.example/dates-and-times
kind: documentation
title: "Dates and times: DateTime, midnight and AddDays"
author: Handbook editors
date: 2015-04-07
usefulness: helpful
foundBy:
  - c# add one day to a date
  - c# datetime midnight
  - c# compare dates
  - c# end of day
leadsTo:
  - mission: mission-2
    answer: fix
    edit: use the names from your own code
---
A `DateTime` is a moment: a day **and** a time. You can leave the time out, but the date does not stay without one. It becomes midnight, at the very start of that day.

```csharp
var lastDay = new DateTime(2015, 2, 28);
Console.WriteLine(lastDay);              // 2/28/2015 12:00:00 AM
Console.WriteLine(lastDay.AddDays(1));   // 3/1/2015 12:00:00 AM
```

`AddDays` does not change `lastDay`. It gives you a new date. `AddHours`, `AddMinutes` and `AddMonths` work in the same way.

## Comparing

`<`, `<=`, `>` and `>=` compare moments, not days:

```csharp
var returned = new DateTime(2015, 2, 28, 17, 45, 0);   // a book comes back at 5:45 pm
Console.WriteLine(returned <= lastDay);                // False
```

The book did come back on the 28th. But 5:45 pm is later than midnight, so the comparison says no.

## Everything in a range of days

There is no value for "the end of the day", and you do not need one. Start with the first day. Stop just **before** the day after the last one:

```csharp
returned >= firstDay && returned < lastDay.AddDays(1)
```

This is right for every time of day, however late. Two popular alternatives are not:

- `<= lastDay.AddHours(23).AddMinutes(59)` loses whatever happens in the last minute.
- `<= lastDay.AddDays(1)` also takes what happens at exactly midnight on the next day.

## Only the day

`.Date` cuts the time off, so two moments on one day become equal:

```csharp
Console.WriteLine(returned.Date == lastDay);   // True
```
