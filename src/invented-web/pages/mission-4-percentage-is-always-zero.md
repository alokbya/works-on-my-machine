---
format: 1
address: heapunderflow.example/questions/4471
kind: question
title: Percentage is always 0
author: second_string
date: 2009-10-05
votes: 187
tags: [c#, math, division]
usefulness: wrong
foundBy:
  - c# percentage is always 0
  - percentage shows 0%
  - c# division returns 0
comments:
  - author: old_mainframe
    text: How good is the team? It could be correct.
  - author: second_string
    text: We are not good. We are not zero either.
  - author: green_bar_gary
    text: "I have a test for something like this. Expected: \"42%\"  But was: \"0%\". Every night."
---
I keep the statistics for a softball team. We won 7 of 19 games this season. The website says that we won 0% of them. The players are taking it personally.

```csharp
int won = 7;
int played = 19;
decimal percent = won / played * 100;
```

`percent` is a `decimal`, so it can hold a fraction. Why doesn't it?

--- answer
author: prefect_of_queries
date: 2009-10-05
votes: 164
accepted: true
leadsTo:
  - mission: mission-4
    answer: cast-too-late
    edit: change the names
comments:
  - author: second_string
    text: That makes sense, thank you! Accepted. I'll try it tonight.
  - author: second_string
    text: It's tonight. It still says 0.
  - author: prefect_of_queries
    text: Strange. It compiles here.
---
`won` and `played` are both `int`, so you get an `int`. You have to cast the result to `decimal`:

```csharp
decimal percent = (decimal)(won / played) * 100;
```

--- answer
author: mr_semicolon
date: 2010-03-19
votes: 71
leadsTo:
  - mission: mission-4
    answer: fix
    edit: change the names
comments:
  - author: second_string
    text: 37%. I'm printing this out and hanging it in the dugout.
  - author: mr_semicolon
    text: The code, or the 37%?
---
The accepted answer converts the zero *after* it has become a zero. It is now a zero with excellent precision. 164 people read the line, nodded, and did not run it.

An `int` divided by an `int` is an `int`, and what does not fit is thrown away on the spot. So one of the two has to stop being an `int` **before** the `/`:

```csharp
decimal percent = (decimal)won / played * 100;
```

Look at the brackets. `(decimal)` belongs to `won` here, and the division then has a `decimal` on its left side. It is one pair of brackets less, and that is the whole difference.

--- answer
author: spreadsheet_dan
date: 2014-06-30
votes: -2
---
In a spreadsheet, this works.
