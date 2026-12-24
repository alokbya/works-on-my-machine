---
format: 1
address: heapunderflow.example/questions/22790
kind: question
title: Date range leaves out the last day of the month
author: monthly_marge
date: 2012-04-03
votes: 143
tags: [c#, linq, datetime]
usefulness: wrong
foundBy:
  - date range missing last day
  - c# filter dates last day of the month missing
  - transactions on the last day are missing
comments:
  - author: monthly_marge
    text: Yes, I checked that there are visits on the 31st. I was one of them.
---
I make the monthly statements for a dental practice, with all the visits of each patient. `first` is March 1 and `last` is March 31. Everything from the 31st is missing, every month, and nobody noticed until a patient argued about a bill.

```csharp
var inMonth = visits.Where(v => v.StartedAt >= first && v.StartedAt <= last);
```

I always thought that `<=` means "up to and including". What am I missing, apart from the 31st?

--- answer
author: prefect_of_queries
date: 2012-04-03
votes: 198
accepted: true
leadsTo:
  - mission: mission-2
    answer: last-minute
    edit: change the names
comments:
  - author: monthly_marge
    text: The 31st is back!
  - author: clock_watcher
    text: What about something that happens at 11:59:30 pm?
  - author: prefect_of_queries
    text: Nobody goes to the dentist at 11:59:30 pm.
  - author: clock_watcher
    text: Not everybody who reads this is a dentist.
---
`last` is midnight at the *start* of the 31st, so the day is over before it begins. Move it to the end of the day:

```csharp
var inMonth = visits.Where(v => v.StartedAt >= first
    && v.StartedAt <= last.AddHours(23).AddMinutes(59));
```

--- answer
author: mr_semicolon
date: 2013-11-08
votes: 17
leadsTo:
  - mission: mission-2
    answer: fix
    edit: change the names
comments:
  - author: monthly_marge
    text: You could have said that nicely.
  - author: mr_semicolon
    text: I could have.
  - author: old_mainframe
    text: Flagged for tone. Also, it is correct.
---
The accepted answer is wrong, and 198 people should be embarrassed. It throws away the last minute of every month. Before somebody helpfully adds 59 seconds: that throws away the last second. There is always a bit left over.

A day does not end at a time. It ends when the next one starts. So write that:

```csharp
var inMonth = visits.Where(v => v.StartedAt >= first && v.StartedAt < last.AddDays(1));
```

Less than. **Not** less than or equal. With `<=` you also collect whatever happens at midnight on the 1st, and then you will be back here next month with a new question.

--- answer
author: spreadsheet_dan
date: 2014-01-15
votes: 0
---
I export everything and delete the wrong rows by hand. Takes about an hour. Hope this helps.
