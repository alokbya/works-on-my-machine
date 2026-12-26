---
format: 1
address: heapunderflow.example/questions/29018
kind: question
title: My percentages add up to 99
author: pie_chart_pia
date: 2012-09-11
votes: 58
tags: [c#, percentage, rounding]
usefulness: helpful
foundBy:
  - percentages add up to 99
  - percentage one too low c#
  - "Expected: \"42%\"  But was: \"41%\""
comments:
  - author: old_mainframe
    text: Out of how many?
  - author: pie_chart_pia
    text: Out of a hundred. That's the idea of a percentage.
  - author: green_bar_gary
    text: "Same here. My test says Expected: \"42%\"  But was: \"41%\"."
---
A school asked its parents about a new lunch menu. 25 said yes, 20 said no and 15 have a list of conditions. My report says 41, 33 and 25. That's 99. A father has written to me about the missing percent.

```csharp
int percent = answers * 100 / parents;
```

--- answer
author: nightshift_nora
date: 2012-09-11
votes: 88
accepted: true
leadsTo:
  - mission: mission-4
    answer: whole-numbers
  - mission: mission-4
    answer: fix
    edit: change the names, and leave the rounding to the text
comments:
  - author: pie_chart_pia
    text: 42, 33, 25. The father has thanked me and added two conditions.
---
All three are whole numbers, so the division throws away what is left over. It doesn't round. 25 of 60 is 41.67, and you get the 41. Multiplying first saved you from the famous 0, but not from this.

Calculate with a `decimal`, and round at the end:

```csharp
decimal percent = Math.Round(answers * 100m / parents);
```

The `m` behind the 100 makes it a `decimal`. From there on, nothing is thrown away until you say so.

--- answer
author: the_long_answer
date: 2012-09-12
votes: 34
comments:
  - author: pie_chart_pia
    text: So somebody writes to me either way.
  - author: the_long_answer
    text: Yes.
---
Since somebody will ask: even with correct rounding, the sum isn't *always* 100. Three equal parts are 33, 33 and 33. That isn't a mistake in your code. If the sum has to be right, print one more digit or a footnote.
